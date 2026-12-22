// controllers/meta.controller.js
import MetaConnection from "../models/MetaConnection.js";
import {
  getMetaConfig,
  createOAuthState,
  verifyOAuthState,
  buildOAuthUrl,
  completeConnection,
  refreshConnection,
  disconnectConnection,
  subscribePageWebhook,
  enableInstagramFromPage,
} from "../services/meta/meta.service.js";
import { verifyWebhookSignature } from "../services/meta/whatsapp.service.js";
import {
  getInstagramConfig,
  buildInstagramAuthUrl,
  completeInstagramConnection,
  refreshInstagramConnection,
  subscribeInstagramWebhook,
  disconnectInstagramConnection,
  IG_SCOPES,
} from "../services/meta/instagramLogin.service.js";
import { usesPlatformCredentials } from "../utils/workspaceContext.js";
import { processWebhookPayload as processInstagramWebhook } from "../services/meta/instagram.service.js";
import {
  sanitizeDiagnosticMessage,
  logInstagramDiagnostic,
} from "../services/meta/inbox.service.js";
import { wantsAppReturn, stateWantsApp, appRedirect } from "../utils/appReturn.js";

/* =========================================================
   Frontend page that shows the connection result
========================================================= */
const clientRedirect = (params, page = "meta") => {
  const base = (process.env.CLIENT_URL || "http://localhost:5173").replace(
    /\/+$/,
    ""
  );

  const query = new URLSearchParams(params).toString();

  return `${base}/integrations/${page}?${query}`;
};

/* Flow started from the mobile app (flag inside the signed state) → app link */
const callbackRedirect = (state, params, page) =>
  stateWantsApp(state, process.env.JWT_SECRET, "meta_oauth") ? appRedirect(page, params) : clientRedirect(params, page);

/* =========================================================
   SETUP CHECKLIST — derived only from stored state (no Graph calls).
   "ok" is reported only for things Meta actually confirmed.
========================================================= */
const buildSetup = (safe, { configured, missing, redirectUri }, platformWhatsApp) => {
  let origin = null;
  try {
    origin = redirectUri ? new URL(redirectUri).origin : null;
  } catch {
    origin = null;
  }
  const url = (path) => (origin ? `${origin}${path}` : path);
  const granted = safe.scopes || [];
  const scopesKnown = granted.length > 0;
  const scope = (p) => (scopesKnown ? granted.includes(p) : null);
  const seen = (d) => (d ? `Last event ${new Date(d).toISOString()}` : "No webhook event received yet");
  const item = (key, label, state, detail) => ({ key, label, state, detail });

  const wa = safe.whatsapp;
  const page = safe.facebookPage;
  const ig = safe.instagram;
  const metaOn = safe.connected;

  return [
    item("meta_app", "Meta app configuration", configured ? "ok" : "missing",
      configured ? "App ID, secret and redirect URI set" : `Server missing: ${missing.join(", ")}`),

    item("whatsapp_number", "WhatsApp number", wa.connected ? "ok" : "missing",
      wa.connected
        ? `${wa.displayPhoneNumber || wa.phoneNumberId} (${platformWhatsApp ? "platform .env" : "workspace credentials"})`
        : wa.lastError || (platformWhatsApp ? "Press Sync to verify the platform number" : "Connect this workspace's own number")),

    item("whatsapp_webhook", "WhatsApp webhook", wa.lastInboundAt ? "ok" : wa.webhookSubscribed ? "warning" : "missing",
      wa.lastInboundAt
        ? seen(wa.lastInboundAt)
        : `${wa.webhookSubscribed ? "WABA subscribed, " : "WABA not subscribed (add WABA ID). "}${seen(null)}. Callback ${url("/api/whatsapp/webhook")}, field "messages".`),

    item("facebook_page", "Facebook Page (Meta login)", metaOn && page.connected ? "ok" : "missing",
      metaOn && page.connected ? page.name : "Connect with Meta to link a Page"),

    item("instagram_dm", "Instagram DMs", !ig.connected ? "missing" : scope("instagram_manage_messages") === false ? "missing" : ig.lastInboundAt ? "ok" : "warning",
      !ig.connected
        ? "No Instagram Business account linked to the Page"
        : scope("instagram_manage_messages") === false
          ? "Permission instagram_manage_messages not granted — replies will fail"
          : `${seen(ig.lastInboundAt)}. Callback ${url("/api/meta/webhook")}, Instagram object, field "messages".`),

    item("messenger", "Messenger replies", !page.connected ? "missing" : scope("pages_messaging") ? "ok" : "missing",
      !page.connected
        ? "Connect a Facebook Page first"
        : scope("pages_messaging") === null
          ? "Permissions not verified — press Refresh"
          : scope("pages_messaging")
            ? "pages_messaging granted"
            : "pages_messaging not granted — needs App Review and META_EXTRA_SCOPES"),

    item("page_webhook", "Page webhook (Messenger / IG)", page.lastInboundAt ? "ok" : page.webhookSubscribed ? "warning" : "missing",
      page.lastInboundAt
        ? seen(page.lastInboundAt)
        : page.webhookSubscribed
          ? `Page subscribed. ${seen(null)}. Callback ${url("/api/meta/webhook")}, Page object, field "messages".`
          : scope("pages_manage_metadata") === false
            ? "pages_manage_metadata not granted — cannot subscribe the Page"
            : "Page not subscribed — press Subscribe Page"),
  ];
};

/* Instagram Inbox status — stored state only; "connected" requires a
   profile verified by Meta (POST /instagram/refresh) */
const buildInstagramStatus = (safe) => {
  const il = safe.instagramLogin;
  const { configured, missing, redirectUri } = getInstagramConfig();
  const platform = usesPlatformCredentials() && !!process.env.INSTAGRAM_ACCESS_TOKEN && !safe.instagramDisabled;
  const loginSource = il.tokenPresent ? "workspace" : platform ? "platform" : null;
  const loginExpired = (!!il.expiresAt && new Date(il.expiresAt) <= new Date()) || il.tokenInvalid;
  const loginConnected = !!loginSource && !!il.id && !loginExpired;

  // Facebook-Login path: Page token + linked IG + instagram_manage_messages
  const scopes = safe.scopes || [];
  const viaPage =
    safe.connected &&
    safe.instagram.connected &&
    safe.facebookPage.tokenPresent &&
    (!scopes.length || scopes.includes("instagram_manage_messages"));
  const method = viaPage ? "facebook_page" : loginConnected ? "instagram_login" : null;

  return {
    ...il,
    method,
    source: viaPage ? "facebook_page" : loginSource,
    username: viaPage ? safe.instagram.username : il.username,
    id: viaPage ? safe.instagram.id : il.id,
    profilePictureUrl: viaPage ? safe.instagram.profilePictureUrl : il.profilePictureUrl,
    // Page webhook state cannot be read without pages_manage_metadata
    webhookSubscribed: viaPage ? safe.facebookPage.webhookSubscribed : il.webhookSubscribed,
    webhookVerifiable: viaPage ? scopes.includes("pages_manage_metadata") : true,
    loginTokenError: il.lastError,
    oauthConfigured: configured,
    missingEnv: missing,
    redirectUri,
    requiredScopes: IG_SCOPES,
    // Facebook-Page login can also deliver/reply to Instagram DMs
    viaFacebookPage: viaPage,
    // Instagram-only disconnect on a live Page: Connect restores the Page-linked IG
    pageReconnectable: !method && !!safe.instagramDisabled && safe.connected && safe.facebookPage.tokenPresent,
    connected: !!method,
    // "expired" only when nothing usable remains
    expired: !method && !!loginSource && loginExpired,
    lastError: method ? null : il.lastError,
    lastInboundAt: safe.instagram.lastInboundAt,
    webhookUrl: redirectUri ? `${new URL(redirectUri).origin}/api/meta/webhook` : "/api/meta/webhook",
  };
};

/* ================= INSTAGRAM INBOX — OAUTH / MANAGEMENT ================= */
export const getInstagramOAuthUrl = async (req, res) => {
  const { configured, missing } = getInstagramConfig();
  if (!configured) {
    return res.status(400).json({
      success: false,
      message: `Instagram Login is not configured on the server. Missing: ${missing.join(", ")}`,
    });
  }
  res.json({ success: true, data: { url: buildInstagramAuthUrl(createOAuthState(req.user._id, { app: wantsAppReturn(req) })) } });
};

export const handleInstagramOAuthCallback = async (req, res) => {
  const { code, state, error_description: desc, error } = req.query;
  if (error || !code) {
    return res.redirect(callbackRedirect(state, { connected: "0", message: desc || error || "Instagram authorization was cancelled" }, "instagram"));
  }
  try {
    const { uid } = verifyOAuthState(state);
    await completeInstagramConnection({ code, userId: uid });
    return res.redirect(callbackRedirect(state, { connected: "1" }, "instagram"));
  } catch (err) {
    console.error("Instagram OAuth callback error:", err.message);
    return res.redirect(callbackRedirect(state, { connected: "0", message: err.message || "Instagram connection failed" }, "instagram"));
  }
};

const igAction = (fn, okMessage) => async (req, res) => {
  try {
    const connection = await fn();
    const safe = connection.toSafeJSON();
    res.json({ success: true, message: okMessage, data: buildInstagramStatus(safe) });
  } catch (error) {
    console.error(`Instagram ${okMessage} error:`, error.message);
    res.status(error.status || 500).json({ success: false, code: error.code || null, message: error.message });
  }
};

export const refreshInstagram = igAction(refreshInstagramConnection, "Instagram status verified");
export const subscribeInstagram = igAction(subscribeInstagramWebhook, "Instagram webhook subscribed");
export const disconnectInstagram = igAction(disconnectInstagramConnection, "Instagram disconnected");
export const reconnectInstagramPage = igAction(enableInstagramFromPage, "Instagram reconnected");

/* ================= GET CONNECTION STATUS ================= */
export const getMetaStatus = async (req, res) => {
  try {
    const { configured, missing, portfolioId, apiVersion, redirectUri } =
      getMetaConfig();
    const connection = await MetaConnection.getSingleton();
    const safe = connection.toSafeJSON();
    // Only the default workspace may use the platform (.env) number
    const platformWhatsApp =
      usesPlatformCredentials() &&
      !!process.env.WHATSAPP_PHONE_NUMBER_ID &&
      !connection.whatsapp?.platformDisabled;

    res.json({
      success: true,
      data: {
        ...safe,
        instagramInbox: buildInstagramStatus(safe),
        platformWhatsApp,
        setup: buildSetup(safe, { configured, missing, redirectUri }, platformWhatsApp),
        config: {
          configured,
          missingEnv: missing,
          apiVersion,
          businessPortfolioId: portfolioId || null,
          // Public callback URL only — must match the Meta app's
          // "Valid OAuth Redirect URIs". Not a secret.
          redirectUri: redirectUri || null,
        },
      },
    });
  } catch (error) {
    console.error("Meta status error:", error);
    res.status(500).json({
      success: false,
      message: error.message || "Failed to load Meta connection status",
    });
  }
};

/* ================= START OAUTH ================= */
export const getMetaOAuthUrl = async (req, res) => {
  try {
    const { configured, missing } = getMetaConfig();

    if (!configured) {
      return res.status(500).json({
        success: false,
        message: `Meta is not configured. Missing: ${missing.join(", ")}`,
      });
    }

    // ?for=instagram: Instagram Inbox → Connect (Page-linked Instagram)
    const state = createOAuthState(req.user._id, { ig: req.query?.for === "instagram", app: wantsAppReturn(req) });

    res.json({
      success: true,
      data: { url: buildOAuthUrl(state) },
    });
  } catch (error) {
    console.error("Meta OAuth URL error:", error);
    res.status(500).json({
      success: false,
      message: error.message || "Failed to build Meta OAuth URL",
    });
  }
};

/* ================= OAUTH CALLBACK =================
   Called by Meta (public). Protected by the signed state
   token, then redirects back to the frontend.
=================================================== */
export const handleMetaOAuthCallback = async (req, res) => {
  const { code, state, error_description: errorDescription, error } = req.query;

  // Return to the page that started the flow (Instagram Inbox or Meta)
  let ig = false;
  try {
    ig = !!verifyOAuthState(state)?.ig;
  } catch {
    ig = false;
  }
  const page = ig ? "instagram" : "meta";

  if (error || !code) {
    return res.redirect(
      callbackRedirect(state, {
        connected: "0",
        message: ig && error === "access_denied"
          ? "Instagram connection was cancelled. Press Connect Instagram to try again."
          : errorDescription || error || "Meta authorization was cancelled",
      }, page)
    );
  }

  try {
    const { uid } = verifyOAuthState(state);

    await completeConnection({ code, userId: uid, enableInstagram: ig });

    return res.redirect(callbackRedirect(state, { connected: "1" }, page));
  } catch (err) {
    console.error("Meta OAuth callback error:", err.message);

    return res.redirect(
      callbackRedirect(state, {
        connected: "0",
        message: err.message || "Meta connection failed",
      }, page)
    );
  }
};

/* =========================================================
   INSTAGRAM WEBHOOK — VERIFY (public, called once by Meta)
   GET /api/meta/instagram/webhook
========================================================= */
export const verifyInstagramWebhook = (req, res) => {
  const mode = req.query["hub.mode"];
  const token = req.query["hub.verify_token"];
  const challenge = req.query["hub.challenge"];

  const expected = process.env.META_INSTAGRAM_VERIFY_TOKEN;

  if (expected && mode === "subscribe" && token === expected) {
    return res.status(200).send(String(challenge ?? ""));
  }

  console.error("Instagram webhook verification failed");

  return res.status(403).send("Forbidden");
};

/* =========================================================
   INSTAGRAM WEBHOOK — RECEIVE (public)
   POST /api/meta/instagram/webhook
   Acknowledge immediately (Meta retries on slow replies), then
   turn inbound DMs into CRM Leads.
========================================================= */
export const receiveInstagramWebhook = async (req, res) => {
  // Meta signs every event: X-Hub-Signature-256 = HMAC-SHA256(raw body).
  // Facebook-Login webhooks use the Meta app secret, Instagram-Login
  // webhooks the Instagram app secret. Unsigned/invalid → rejected, never
  // processed (no legacy unsigned path).
  const signature = req.headers["x-hub-signature-256"];
  const trusted =
    verifyWebhookSignature(req.rawBody, signature) ||
    (!!process.env.INSTAGRAM_APP_SECRET &&
      verifyWebhookSignature(req.rawBody, signature, process.env.INSTAGRAM_APP_SECRET));

  if (!trusted) {
    console.warn("[IG-WEBHOOK] rejected: missing or invalid signature");
    return res.status(401).json({ success: false, message: "Invalid signature" });
  }

  res.status(200).json({ success: true });

  const payload = req.body;

  // Payload only — no tokens, app secret or env values are logged.
  logInstagramDiagnostic("webhook_received", {
    objectType: typeof payload?.object === "string" ? payload.object : "unknown",
  });

  try {
    const result = await processInstagramWebhook(payload, { trusted: true });

    console.log("[IG-WEBHOOK] processed", JSON.stringify(result));
  } catch (error) {
    const sensitiveValues = (payload?.entry || []).flatMap((entry) => [
      entry?.id,
      ...(entry?.messaging || []).flatMap((event) => [
        event?.sender?.id,
        event?.recipient?.id,
        event?.message?.text,
      ]),
    ]);
    console.error(
      "Instagram webhook processing error:",
      sanitizeDiagnosticMessage(error.message, sensitiveValues)
    );
  }
};

/* ================= SUBSCRIBE PAGE WEBHOOK ================= */
export const subscribeMetaPage = async (req, res) => {
  try {
    const data = await subscribePageWebhook();
    res.json({ success: true, message: "Page subscribed to webhook", data });
  } catch (error) {
    console.error("Meta page subscribe error:", error.message);
    res.status(error.status || 500).json({
      success: false,
      message: error.message || "Failed to subscribe Page",
    });
  }
};

/* ================= REFRESH STATUS ================= */
export const refreshMetaConnection = async (req, res) => {
  try {
    const connection = await refreshConnection();

    res.json({
      success: true,
      message: "Meta connection refreshed",
      data: connection.toSafeJSON(),
    });
  } catch (error) {
    console.error("Meta refresh error:", error);
    res.status(error.status || 500).json({
      success: false,
      message: error.message || "Failed to refresh Meta connection",
    });
  }
};

/* ================= DISCONNECT ================= */
export const disconnectMeta = async (req, res) => {
  try {
    const connection = await disconnectConnection();

    res.json({
      success: true,
      message: "Meta disconnected",
      data: connection.toSafeJSON(),
    });
  } catch (error) {
    console.error("Meta disconnect error:", error);
    res.status(500).json({
      success: false,
      message: error.message || "Failed to disconnect Meta",
    });
  }
};
