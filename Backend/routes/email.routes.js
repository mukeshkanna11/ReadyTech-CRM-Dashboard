// routes/email.routes.js — Mail Integration (per-workspace Gmail, Microsoft 365,
// Zoho Mail and custom-domain SMTP; several accounts, one default sender)
import express from "express";
import rateLimit from "express-rate-limit";
import auth from "../middlewares/auth.js";
import role from "../middlewares/role.js";
import mongoose from "mongoose";
import User from "../models/User.js";
import Client from "../models/Client.js";
import { sendLeadEmail } from "../services/email.service.js";
import mailboxRoutes from "./mailbox.routes.js";
import { wantsAppReturn, stateWantsApp, appRedirect } from "../utils/appReturn.js";
import { inboxSyncEnabled, READ_SCOPES, startInitialSync } from "../services/mail/gmailSync.service.js";
import {
  PROVIDERS, missingConfig, buildAuthUrl, verifyState, completeConnection,
  verifyConnection, disconnect, sendViaConnectedAccount, detectProvider,
  listAccounts, setDefaultAccount, saveSmtpAccount, markTested, detectMailSettings,
} from "../services/emailOAuth.service.js";

const router = express.Router();

/* Mail workspace (compose, drafts, conversations, record links) */
router.use("/mailbox", mailboxRoutes);

const CLIENT_URL = () => (process.env.CLIENT_URL || "http://localhost:5173").replace(/\/+$/, "");
// The CRM is served from more than one host and the login token is stored per
// origin, so the admin must land back on the host they started from — never an
// arbitrary one (allow-list only, carried inside the signed state).
const APP_ORIGINS = ["https://readytechcrm.netlify.app", "https://readytech-crm-site.netlify.app"];
const appOrigin = (o) => {
  const v = String(o || "").replace(/\/+$/, "");
  return v && (v === CLIENT_URL() || APP_ORIGINS.includes(v)) ? v : undefined;
};
const stateOrigin = (state, provider) => {
  try {
    return appOrigin(verifyState(state, provider).ret);
  } catch {
    return undefined;
  }
};
const clientRedirect = (params, origin) => `${appOrigin(origin) || CLIENT_URL()}/integrations/email?${new URLSearchParams(params)}`;

/* Client-safe provider list — env var names / setup steps stay server-side */
const providerList = (isAdmin) =>
  Object.entries(PROVIDERS).map(([id, p]) => {
    const available = missingConfig(id).length === 0;
    return {
      id, kind: p.kind, name: p.name, available, limitations: p.limitations, revokeUrl: p.revokeUrl,
      ...(isAdmin && { setupStatus: available ? "Ready" : "Awaiting one-time ReadyTech setup" }),
    };
  });

const NOT_AVAILABLE = (name) => `${name} connection isn't available yet. ReadyTech is finishing a one-time setup — please try again later or contact support.`;

/* Friendly callback errors (details are logged server-side) */
const friendlyError = (err) => {
  if (err.name === "TokenExpiredError" || err.name === "JsonWebTokenError" || err.message === "Invalid OAuth state") return "The connection link expired — please click Connect again.";
  if (/refresh token|Not allowed|no email address|Permission to send/.test(err.message) || err.status === 409) return err.message;
  if (/admin|consent|AADSTS65001|AADSTS90094/i.test(err.message)) return "Your organisation requires an administrator to approve this app. Ask your IT admin to grant consent, then connect again.";
  // Microsoft Entra setup errors: redirect URI (50011), app not in tenant (700016),
  // single-tenant app used by another organisation (50194), bad / expired secret (7000215 / 7000222)
  if (/redirect_uri_mismatch|invalid_client|unauthorized_client|OAuth client was not found|AADSTS(50011|700016|50194|7000215|7000222)\b/i.test(`${err.message} ${err.providerCode || ""}`)) return "The email sign-in isn't set up correctly on ReadyTech's side (OAuth client / redirect URI). Please contact ReadyTech support.";
  // Personal account blocked by a work-only app registration, or vice versa
  if (/AADSTS(50020|500200|9002331)\b/i.test(err.message)) return "This Microsoft account type can't be used here. Sign in with your company Outlook / Microsoft 365 account.";
  if (err.invalidGrant) return "The sign-in code expired or was already used — please click Connect again.";
  return "We couldn't finish connecting your email account. Please try again.";
};

/* Status — any workspace member (no secrets) */
router.get("/status", auth, async (req, res) => {
  try {
    const connection = await verifyConnection(req.workspace);
    res.json({ success: true, data: { providers: providerList(req.user?.role === "admin"), accounts: await listAccounts(req.workspace), connection } });
  } catch (error) {
    console.error("Email integration status error:", error.message);
    res.status(500).json({ success: false, message: "Failed to load email integration status" });
  }
});

/* Which provider hosts this address (so the UI can go straight to its sign-in) */
router.get("/detect", auth, role("admin"), async (req, res) => {
  const provider = await detectProvider(req.query.email);
  // Custom domains: SMTP + IMAP suggestion (Hostinger, Titan, GoDaddy, cPanel)
  const settings = provider === "smtp" || provider === null ? await detectMailSettings(req.query.email) : null;
  res.json({ success: true, data: { provider, available: provider ? missingConfig(provider).length === 0 : null, ...(settings && { settings }) } });
});

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/* Start OAuth — admin only; state binds user + workspace */
router.get("/oauth/:provider/url", auth, role("admin"), (req, res) => {
  const { provider } = req.params;
  if (PROVIDERS[provider]?.kind !== "oauth") return res.status(404).json({ success: false, message: "Unknown provider" });

  const missing = missingConfig(provider);
  if (missing.length) {
    console.warn(`Email OAuth (${provider}) not configured — ReadyTech admin: set ${missing.join(", ")}. ${PROVIDERS[provider].setup}`);
    return res.status(400).json({ success: false, code: "EMAIL_PROVIDER_NOT_CONFIGURED", message: NOT_AVAILABLE(PROVIDERS[provider].name) });
  }
  // "Enable inbox sync": adds the provider's read-only scope, only while the feature flag is on
  const wantsInbox = req.query.inbox === "1";
  if (wantsInbox && (!READ_SCOPES[provider] || !inboxSyncEnabled())) {
    return res.status(400).json({ success: false, code: "INBOX_SYNC_UNAVAILABLE", message: "Inbox sync isn't available for this mailbox yet." });
  }
  res.json({ success: true, data: { url: buildAuthUrl({
    provider, userId: req.user._id, workspaceId: req.workspace, returnOrigin: appOrigin(req.get("origin")), app: wantsAppReturn(req),
    ...(wantsInbox && { extraScopes: READ_SCOPES[provider] }),
    loginHint: EMAIL_RE.test(String(req.query.email || "")) ? String(req.query.email).trim() : undefined,
  }) } });
});

/* OAuth callback — public (called by the provider), protected by signed state */
router.get("/oauth/:provider/callback", async (req, res) => {
  const { provider } = req.params;
  const { code, state, error, error_description: desc } = req.query;
  if (PROVIDERS[provider]?.kind !== "oauth") return res.redirect(clientRedirect({ connected: "0", message: "Unknown provider" }));
  const origin = stateOrigin(state, provider);
  // Started from the mobile app → back to the app, otherwise the website (unchanged)
  const toApp = stateWantsApp(state, process.env.JWT_SECRET, "email-oauth");
  const back = (params, o) => (toApp ? appRedirect("email", params) : clientRedirect(params, o));
  if (error || !code) {
    console.warn(`Email OAuth (${provider}) provider error: ${error || "no authorization code returned"} ${desc || ""}`);
    const message = error === "access_denied" ? "Sign-in was cancelled or permission wasn't granted." : friendlyError(new Error(String(desc || error || "")));
    return res.redirect(back({ connected: "0", message }, origin));
  }

  try {
    const s = verifyState(state, provider);
    // The initiating admin must still belong to (and administer) that workspace
    const user = await User.findById(s.uid).select("role workspace isActive").lean();
    if (!user || user.role !== "admin" || user.isActive === false || String(user.workspace || user._id) !== s.ws) {
      throw new Error("Not allowed to connect an email account for this workspace");
    }
    const email = await completeConnection({
      provider, code: String(code), workspaceId: s.ws, userId: s.uid,
      accountsServer: provider === "zoho" ? String(req.query["accounts-server"] || "") : undefined,
      ...(s.inbox && READ_SCOPES[provider] && { extraScopes: READ_SCOPES[provider] }),
    });
    // Inbox sync requested: report whether read access was granted and start the first sync
    const inbox = s.inbox ? await startInitialSync(s.ws, provider, email).catch(() => ({ granted: false })) : null;
    return res.redirect(back({ connected: "1", email, ...(inbox && { inbox: inbox.granted ? "1" : "0" }) }, origin));
  } catch (err) {
    console.error(`Email OAuth (${provider}) callback failed:`, err.message);
    return res.redirect(back({ connected: "0", message: friendlyError(err).slice(0, 200) }, origin));
  }
});

router.post("/disconnect", auth, role("admin"), async (req, res) => {
  try {
    const removed = await disconnect(req.workspace, req.body?.accountId);
    if (!removed) return res.status(409).json({ success: false, message: "No email account is connected" });
    res.json({ success: true, message: `${removed.email} disconnected`, data: { revokeUrl: PROVIDERS[removed.provider]?.revokeUrl } });
  } catch (error) {
    console.error("Email disconnect error:", error.message);
    res.status(500).json({ success: false, message: "Failed to disconnect email account" });
  }
});

/* Per-workspace limits for actions that reach external mail servers */
const limiter = (limit, message) => rateLimit({
  windowMs: 15 * 60 * 1000, limit, standardHeaders: true, legacyHeaders: false,
  keyGenerator: (req) => `mail:${req.workspace}`,
  message: { success: false, message },
});
const smtpLimiter = limiter(10, "Too many connection attempts. Please wait a few minutes and try again.");
const testLimiter = limiter(10, "Too many test emails. Please wait a few minutes and try again.");

/* Real test send to the admin's own address through a connected mailbox */
const sendTest = async (req, res) => {
  const accountId = req.params?.id || req.body?.accountId;
  try {
    const sent = await sendViaConnectedAccount(req.workspace, {
      to: req.user.email,
      subject: "ReadyTech CRM — email integration test",
      message: "This test email was sent through your connected email account from ReadyTech CRM.",
    }, { accountId });
    if (!sent) return res.status(accountId ? 404 : 409).json({ success: false, message: accountId ? "Email account not found" : "No email account is connected" });
    if (accountId) await markTested(req.workspace, accountId);
    res.json({ success: true, message: `Test email sent from ${sent.from} to ${req.user.email}` });
  } catch (error) {
    console.error("Email test send error:", error.message);
    res.status(error.status ? 409 : 500).json({ success: false, message: error.status ? error.message : "We couldn't send the test email. Please try again." });
  }
};
router.post("/test", auth, role("admin"), testLimiter, sendTest);

/* ---------- Accounts (multi-account management) ---------- */
const badId = (req, res) => {
  if (mongoose.isValidObjectId(req.params.id)) return false;
  res.status(404).json({ success: false, message: "Email account not found" });
  return true;
};

router.get("/accounts", auth, async (req, res) => {
  try {
    res.json({ success: true, data: await listAccounts(req.workspace) });
  } catch (error) {
    console.error("Email accounts error:", error.message);
    res.status(500).json({ success: false, message: "Failed to load email accounts" });
  }
});

/* Custom-domain SMTP: verified with a real login before anything is saved */
const smtpError = (res, error) => {
  if (!error.status) console.error("SMTP account error:", error.message);
  res.status(error.status || 500).json({ success: false, message: error.status ? error.message : "We couldn't save the SMTP account. Please try again." });
};
router.post("/smtp", auth, role("admin"), smtpLimiter, async (req, res) => {
  try {
    const account = await saveSmtpAccount(req.workspace, req.user._id, req.body);
    if (account.imap?.enabled) startInitialSync(String(req.workspace), "smtp", account.email).catch(() => {});
    res.json({ success: true, message: `${account.email} connected`, data: account });
  } catch (error) {
    smtpError(res, error);
  }
});
router.put("/accounts/:id/smtp", auth, role("admin"), smtpLimiter, async (req, res) => {
  if (badId(req, res)) return;
  try {
    const account = await saveSmtpAccount(req.workspace, req.user._id, req.body, req.params.id);
    if (account.imap?.enabled) startInitialSync(String(req.workspace), "smtp", account.email).catch(() => {});
    res.json({ success: true, message: `${account.email} updated`, data: account });
  } catch (error) {
    smtpError(res, error);
  }
});

router.post("/accounts/:id/default", auth, role("admin"), async (req, res) => {
  if (badId(req, res)) return;
  try {
    const account = await setDefaultAccount(req.workspace, req.params.id);
    if (!account) return res.status(404).json({ success: false, message: "Email account not found" });
    res.json({ success: true, message: `${account.email} is now the default sender`, data: account });
  } catch (error) {
    console.error("Email default error:", error.message);
    res.status(500).json({ success: false, message: "Failed to update the default sender" });
  }
});

router.post("/accounts/:id/test", auth, role("admin"), testLimiter, (req, res) => (badId(req, res) ? undefined : sendTest(req, res)));

router.delete("/accounts/:id", auth, role("admin"), async (req, res) => {
  if (badId(req, res)) return;
  try {
    const removed = await disconnect(req.workspace, req.params.id);
    if (!removed) return res.status(404).json({ success: false, message: "Email account not found" });
    res.json({ success: true, message: `${removed.email} disconnected`, data: { revokeUrl: PROVIDERS[removed.provider]?.revokeUrl } });
  } catch (error) {
    console.error("Email disconnect error:", error.message);
    res.status(500).json({ success: false, message: "Failed to disconnect email account" });
  }
});

/* Email an ERP customer (Client) of this workspace: connected mailbox
   first, default ReadyTech sender (Resend) otherwise — same as Leads → Email */
router.post("/customers/:id", auth, role("admin", "employee"), async (req, res) => {
  const subject = String(req.body?.subject || "").trim();
  const message = String(req.body?.message || "").trim();
  if (!subject || !message) return res.status(422).json({ success: false, message: "Subject and message are required" });
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(422).json({ success: false, message: "Customer not found" });

  try {
    const customer = await Client.findOne({ _id: req.params.id, workspace: req.workspace }).select("companyName contactPerson email").lean();
    if (!customer) return res.status(422).json({ success: false, message: "Customer not found" });
    if (!customer.email) return res.status(422).json({ success: false, message: "This customer has no email address" });

    const viaAccount = await sendViaConnectedAccount(req.workspace, { to: customer.email, subject, message });
    const data = viaAccount
      ? { to: customer.email, id: viaAccount.id, from: viaAccount.from, provider: viaAccount.provider }
      : { to: customer.email, ...(await sendLeadEmail({ to: customer.email, subject, message })), provider: "resend" };
    res.json({ success: true, message: `Email sent to ${customer.contactPerson || customer.companyName || customer.email}`, data });
  } catch (error) {
    console.error("Customer email error:", error.message);
    res.status(409).json({ success: false, message: error.status ? error.message : "The email couldn't be sent. Please try again or contact support." });
  }
});

export default router;
