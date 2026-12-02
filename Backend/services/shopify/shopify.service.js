// services/shopify/shopify.service.js — per-workspace Shopify connection:
// OAuth (authorization code grant), HMAC verification, GraphQL Admin API
// client, token refresh, webhook registration and lifecycle webhooks.
// Uses fetch only (no SDK). Tokens never leave this module unencrypted.
import crypto from "node:crypto";
import jwt from "jsonwebtoken";
import ShopifyConnection from "../../models/ShopifyConnection.js";
import ShopifyOAuthState from "../../models/ShopifyOAuthState.js";
import ShopifyInstallState from "../../models/ShopifyInstallState.js";
import ShopifyInstallation from "../../models/ShopifyInstallation.js";
import AuditLog from "../../models/AuditLog.js";
import { runWithWorkspace } from "../../utils/workspaceContext.js";
import { stateWantsApp } from "../../utils/appReturn.js";
import { encrypt, decrypt } from "./crypto.js";
import {
  INBOX_TOPICS, toSubscriptionTopic, recordEvent, redactCustomer, countCustomerEvents, deleteShopEvents,
  deleteShopLinks, deleteCustomerLinks, linkedClientIds,
} from "./inbox.service.js";

/* ---------------- Configuration ---------------- */
const env = (k) => process.env[k]?.trim();

export const REQUIRED_ENV = [
  "SHOPIFY_API_KEY",
  "SHOPIFY_API_SECRET",
  "SHOPIFY_SCOPES",
  "SHOPIFY_API_VERSION",
  "SHOPIFY_OAUTH_REDIRECT_URI",
  "SHOPIFY_WEBHOOK_URL",
  "SHOPIFY_TOKEN_ENCRYPTION_KEY",
];
export const missingConfig = () => REQUIRED_ENV.filter((k) => !env(k));

/* Topics this app subscribes every connected store to */
export const WEBHOOK_TOPICS = ["APP_UNINSTALLED", ...INBOX_TOPICS.map(toSubscriptionTopic)];

const TIMEOUT = 15_000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const httpError = (status, message) => Object.assign(new Error(message), { status });

/* ---------------- Shop domain ---------------- */
const SHOP_RE = /^[a-z0-9][a-z0-9-]*\.myshopify\.com$/;

/* "my-store", "my-store.myshopify.com" or its admin URL → canonical domain, else null */
export const normalizeShop = (input) => {
  let s = String(input || "").trim().toLowerCase().replace(/^https?:\/\//, "").replace(/[/?#].*$/, "");
  if (s && !s.includes(".")) s = `${s}.myshopify.com`;
  return SHOP_RE.test(s) ? s : null;
};

/* ---------------- HMAC ---------------- */
const safeEqual = (a, b) => {
  const x = Buffer.from(String(a));
  const y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};

/* OAuth redirect: hex HMAC over the sorted query string without hmac/signature */
export const verifyCallbackHmac = (searchParams) => {
  const hmac = searchParams.get("hmac");
  const secret = env("SHOPIFY_API_SECRET");
  if (!hmac || !secret) return false;
  const message = [...searchParams.entries()]
    .filter(([k]) => k !== "hmac" && k !== "signature")
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([k, v]) => `${k}=${v}`)
    .join("&");
  return safeEqual(crypto.createHmac("sha256", secret).update(message).digest("hex"), hmac);
};

/* Webhooks: base64 HMAC over the raw request body */
export const verifyWebhookHmac = (rawBody, header) => {
  const secret = env("SHOPIFY_API_SECRET");
  if (!rawBody || !header || !secret) return false;
  return safeEqual(crypto.createHmac("sha256", secret).update(rawBody).digest("base64"), header);
};

/* ---------------- OAuth state (CSRF + workspace + shop binding) ---------------- */
const STATE_PURPOSE = "shopify-oauth";
const STATE_TTL_MS = 10 * 60_000;
const COMPLETE_TTL_MS = 5 * 60_000;

/* Dedicated signing key for OAuth state — never the login JWT secret */
const stateSecret = () => {
  const s = env("SHOPIFY_STATE_SECRET");
  return s && s.length >= 32 && s !== process.env.JWT_SECRET?.trim() ? s : null;
};

/* Connecting a store additionally needs the state secret. Kept out of
   REQUIRED_ENV so existing connections, webhooks and the worker keep running
   while it is being configured. */
export const missingOAuthConfig = () => [...missingConfig(), ...(stateSecret() ? [] : ["SHOPIFY_STATE_SECRET"])];

/* Shopify-hosted install link (Dev Dashboard → Distribution). Shopify signs the
   merchant in, lets them pick a store, then opens the App URL with ?shop=… —
   from there the normal authenticated OAuth below runs. Only Shopify hosts are
   accepted, so a misconfiguration can't turn Connect into an open redirect. */
const INSTALL_HOSTS = new Set(["admin.shopify.com", "apps.shopify.com"]);
export const installUrl = () => {
  try {
    const u = new URL(env("SHOPIFY_INSTALL_URL"));
    if (u.protocol !== "https:" || !INSTALL_HOSTS.has(u.hostname)) return null;
    // A client_id that isn't this app's (e.g. a copied placeholder) would send merchants to a broken install
    const clientId = u.searchParams.get("client_id");
    if (clientId !== null && clientId !== env("SHOPIFY_API_KEY")) return null;
    return u.toString();
  } catch {
    return null;
  }
};

const sha256 = (v) => crypto.createHash("sha256").update(String(v)).digest("hex");

export const buildAuthUrl = ({ shop, userId, workspaceId, nonce, app = false }) => {
  const secret = stateSecret();
  if (!secret) throw new Error("SHOPIFY_STATE_SECRET is not configured");
  const state = jwt.sign(
    { purpose: STATE_PURPOSE, shop, uid: String(userId), ws: String(workspaceId), nonce, ...(app && { app: true }) },
    secret,
    { expiresIn: Math.floor(STATE_TTL_MS / 1000) }
  );
  return authorizeUrl(shop, state);
};

const authorizeUrl = (shop, state) => {
  const url = new URL(`https://${shop}/admin/oauth/authorize`);
  url.searchParams.set("client_id", env("SHOPIFY_API_KEY"));
  url.searchParams.set("scope", env("SHOPIFY_SCOPES"));
  url.searchParams.set("redirect_uri", env("SHOPIFY_OAUTH_REDIRECT_URI"));
  url.searchParams.set("state", state);
  return url.toString();
};

export const verifyState = (state, shop) => {
  const secret = stateSecret();
  if (!secret) throw new Error("SHOPIFY_STATE_SECRET is not configured");
  const d = jwt.verify(String(state || ""), secret);
  if (d?.purpose !== STATE_PURPOSE || d.shop !== shop || !d.nonce) throw new Error("Invalid OAuth state");
  return d;
};

/* GET /oauth/url: records a single-use attempt for this admin + workspace + shop */
export const startOAuth = async ({ shop, userId, workspaceId, app = false }) => {
  const nonce = crypto.randomBytes(24).toString("hex");
  await ShopifyOAuthState.create({
    workspace: workspaceId,
    user: userId,
    shop,
    nonceHash: sha256(nonce),
    expiresAt: new Date(Date.now() + STATE_TTL_MS),
  });
  return buildAuthUrl({ shop, userId, workspaceId, nonce, app });
};

/* Callback routing only (signed by the state secret; expiry ignored) */
export const stateRequestsApp = (state) => stateWantsApp(state, stateSecret(), STATE_PURPOSE);

/* OAuth callback (HMAC + signed state already verified): consumes the state
   once and parks the code. Returns a one-time completion id that only the
   initiating admin's signed-in session can redeem. */
export const claimCallback = async (s, shop, code) => {
  const now = new Date();
  const completeId = crypto.randomBytes(24).toString("hex");
  const claimed = await ShopifyOAuthState.findOneAndUpdate(
    { nonceHash: sha256(s.nonce), workspace: s.ws, user: s.uid, shop, status: "pending", expiresAt: { $gt: now } },
    { $set: { status: "callback", code: encrypt(code), completeHash: sha256(completeId), expiresAt: new Date(now.getTime() + COMPLETE_TTL_MS) } },
    { returnDocument: "after" }
  );
  if (!claimed) throw new Error("Invalid OAuth state"); // unknown, expired or already used
  return completeId;
};

/* POST /oauth/complete: only the admin who started it, in the same workspace */
export const finishOAuth = async ({ completeId, workspaceId, userId }) => {
  if (!/^[a-f0-9]{48}$/.test(String(completeId || ""))) throw httpError(422, "This connection link is invalid. Please click Connect again.");
  const st = await ShopifyOAuthState.findOneAndUpdate(
    { completeHash: sha256(completeId), workspace: workspaceId, user: userId, status: "callback", expiresAt: { $gt: new Date() } },
    { $set: { status: "used", code: null } },
    { returnDocument: "before" }
  ).select("+code");
  if (!st?.code) {
    // Still waiting, but started by another admin or workspace (nothing is revealed or consumed)
    const other = await ShopifyOAuthState.findOne(
      { completeHash: sha256(completeId), workspace: { $ne: null }, status: "callback", expiresAt: { $gt: new Date() } },
      "_id",
      { lean: true }
    );
    if (other) throw httpError(403, "This Shopify approval was started by a different ReadyTech admin or workspace. Sign in as the admin who clicked Connect, or start again here.");
    throw httpError(410, "The connection link expired or was already used — please click Connect again.");
  }
  return completeConnection({ shop: st.shop, code: decrypt(st.code), workspaceId, userId });
};

/* ---------------- Shopify-started install (App URL → OAuth → link) ----------------
   Shopify opens GET /api/shopify/install (signed with the app secret). OAuth
   starts immediately — no ReadyTech login first (App Store requirement) — but
   no workspace gets the store until an authenticated ReadyTech admin links it. */
const INSTALL_PURPOSE = "shopify-install";
const INSTALL_TTL_MS = 10 * 60_000;
const LINK_TTL_MS = 10 * 60_000;
export const INSTALL_COOKIE = "shopify_install";
export const TIMESTAMP_TOLERANCE_S = 300;

/* Shopify's `timestamp` (seconds) must be recent: a captured signed URL can't be replayed later */
export const freshTimestamp = (ts, now = Date.now()) => {
  const t = Number(ts);
  return Number.isFinite(t) && t > 0 && Math.abs(now / 1000 - t) <= TIMESTAMP_TOLERANCE_S;
};

/* Routing only (unverified decode); completeInstall verifies the signature */
export const isInstallState = (state) => {
  try {
    return jwt.decode(String(state || ""))?.purpose === INSTALL_PURPOSE;
  } catch {
    return false;
  }
};

/* → { url, binder }: binder goes in the HttpOnly cookie; only its hash is stored */
export const startInstall = async (shop) => {
  const secret = stateSecret();
  if (!secret) throw new Error("SHOPIFY_STATE_SECRET is not configured");
  const nonce = crypto.randomBytes(24).toString("hex");
  const binder = crypto.randomBytes(32).toString("base64url");
  await ShopifyInstallState.updateOne(
    { nonceHash: sha256(nonce), workspace: null },
    { $setOnInsert: { shop, bindingHash: sha256(binder), status: "pending", expiresAt: new Date(Date.now() + INSTALL_TTL_MS) } },
    { upsert: true }
  );
  const state = jwt.sign({ purpose: INSTALL_PURPOSE, shop, nonce }, secret, { expiresIn: Math.floor(INSTALL_TTL_MS / 1000) });
  return { url: authorizeUrl(shop, state), binder };
};

/* OAuth callback for an install state (HMAC already verified by the route).
   Consumes the state once, in the same browser, and exchanges the code.
   - Store already actively connected to a workspace (reinstall / reopen before
     Shopify's async app/uninstalled arrives): refresh THAT connection's tokens —
     the workspace binding never changes here. → { linked: true }
   - Otherwise: park the encrypted tokens in an UNBOUND installation → { linkCode } */
export const completeInstall = async ({ state, shop, code, timestamp, binder }) => {
  const secret = stateSecret();
  if (!secret) throw new Error("SHOPIFY_STATE_SECRET is not configured");
  const d = jwt.verify(String(state || ""), secret);
  if (d?.purpose !== INSTALL_PURPOSE || d.shop !== shop || !d.nonce) throw new Error("Invalid OAuth state");
  if (!freshTimestamp(timestamp)) throw new Error("Invalid OAuth state");
  if (!binder) throw new Error("INSTALL_BROWSER");

  const claimed = await ShopifyInstallState.findOneAndUpdate(
    { nonceHash: sha256(d.nonce), workspace: null, shop, status: "pending", bindingHash: sha256(binder), expiresAt: { $gt: new Date() } },
    { $set: { status: "used" } },
    { returnDocument: "after" }
  );
  if (!claimed) throw new Error("Invalid OAuth state"); // unknown, expired, reused, or another browser

  const t = await tokenRequest(shop, { code, ...(wantsExpiringTokens() && { expiring: 1 }) });
  const scopes = assertScopes(t.scope);
  const info = (await graphql(shop, t.access_token, SHOP_QUERY))?.shop;
  if (String(info?.myshopifyDomain || "").toLowerCase() !== shop) throw new Error("Shopify returned a different store");

  const active = await ShopifyConnection.findOne({ shopDomain: shop, workspace: { $ne: null }, status: "active" }, "workspace connectedBy", { lean: true });
  if (active) {
    await runWithWorkspace(active.workspace, () =>
      attachStore({
        shop,
        accessToken: t.access_token,
        accessTokenExpiresAt: inSeconds(t.expires_in),
        refreshToken: t.refresh_token || null,
        refreshTokenExpiresAt: inSeconds(t.refresh_token_expires_in),
        scopes,
        info,
        workspaceId: active.workspace,
        userId: active.connectedBy,
      })
    );
    return { linked: true };
  }

  const linkCode = crypto.randomBytes(24).toString("hex");
  await ShopifyInstallation.findOneAndUpdate(
    { shopDomain: shop, workspace: null },
    {
      $set: {
        accessToken: encrypt(t.access_token),
        accessTokenExpiresAt: inSeconds(t.expires_in),
        refreshToken: t.refresh_token ? encrypt(t.refresh_token) : null,
        refreshTokenExpiresAt: inSeconds(t.refresh_token_expires_in),
        scopes,
        shop: { id: info.id, name: info.name, email: info.email, currencyCode: info.currencyCode },
        linkCodeHash: sha256(linkCode),
        expiresAt: new Date(Date.now() + LINK_TTL_MS),
      },
    },
    { upsert: true, setDefaultsOnInsert: true }
  );
  return { linkCode };
};

/* POST /oauth/link: an authenticated admin explicitly links the installed store
   to THEIR workspace. The code is consumed atomically (a concurrent second
   request finds nothing); the installation is deleted whatever the outcome,
   so its tokens never outlive the link attempt. */
export const linkInstallation = async ({ code, workspaceId, userId }) => {
  if (!/^[a-f0-9]{48}$/.test(String(code || ""))) throw httpError(422, "This Shopify link is invalid. Open the app from Shopify again, or use Connect Shopify.");
  const inst = await ShopifyInstallation.findOneAndUpdate(
    { linkCodeHash: sha256(code), workspace: null, expiresAt: { $gt: new Date() } },
    { $set: { linkCodeHash: null } },
    { returnDocument: "before" }
  ).select("+accessToken +refreshToken");
  if (!inst?.accessToken) throw httpError(410, "This Shopify link expired or was already used. Open the app from Shopify again, or use Connect Shopify.");
  try {
    return await attachStore({
      shop: inst.shopDomain,
      accessToken: decrypt(inst.accessToken),
      accessTokenExpiresAt: inst.accessTokenExpiresAt,
      refreshToken: inst.refreshToken ? decrypt(inst.refreshToken) : null,
      refreshTokenExpiresAt: inst.refreshTokenExpiresAt,
      scopes: inst.scopes,
      info: inst.shop || {},
      workspaceId,
      userId,
    });
  } finally {
    await ShopifyInstallation.deleteOne({ _id: inst._id, workspace: null });
  }
};


/* write_x implies read_x, and Shopify omits the implied scope from the grant */
export const missingScopes = (grantedScopes) => {
  const granted = new Set((Array.isArray(grantedScopes) ? grantedScopes : String(grantedScopes || "").split(",")).map((s) => String(s).trim()).filter(Boolean));
  return env("SHOPIFY_SCOPES").split(",").map((s) => s.trim()).filter(Boolean)
    .filter((s) => !granted.has(s) && !(s.startsWith("read_") && granted.has(`write_${s.slice(5)}`)));
};

export const assertScopes = (grantedScope) => {
  const granted = new Set(String(grantedScope || "").split(",").map((s) => s.trim()).filter(Boolean));
  const missing = missingScopes(grantedScope);
  if (missing.length) throw httpError(422, `Shopify did not grant the required permissions: ${missing.join(", ")}`);
  return [...granted];
};

/* ---------------- Tokens ---------------- */
const tokenRequest = async (shop, params) => {
  const res = await fetch(`https://${shop}/admin/oauth/access_token`, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify({ client_id: env("SHOPIFY_API_KEY"), client_secret: env("SHOPIFY_API_SECRET"), ...params }),
    signal: AbortSignal.timeout(TIMEOUT),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || !body.access_token) {
    const detail = body.error_description || body.error || body.errors || res.statusText;
    const err = new Error(`Shopify token request failed (${res.status}): ${String(detail).slice(0, 200)}`);
    err.invalidGrant = res.status === 400 || res.status === 401;
    throw err;
  }
  return body;
};

const inSeconds = (s) => (s ? new Date(Date.now() + Number(s) * 1000) : null);

/* Expiring offline tokens (with refresh) unless explicitly disabled; both shapes handled */
const wantsExpiringTokens = () => env("SHOPIFY_EXPIRING_OFFLINE_TOKENS") !== "false";

const markError = (conn, message) =>
  ShopifyConnection.updateOne(
    { _id: conn._id, workspace: conn.workspace, status: "active" },
    { $set: { status: "error", lastError: String(message).slice(0, 300) } }
  ).catch((err) => console.error("Shopify markError failed:", err.message));

/* `conn` must be loaded with +accessToken +refreshToken */
export const getAccessToken = async (conn) => {
  const exp = conn.accessTokenExpiresAt ? new Date(conn.accessTokenExpiresAt).getTime() : null;
  if (conn.accessToken && (exp === null || exp - 5 * 60_000 > Date.now())) return decrypt(conn.accessToken);

  if (conn.refreshToken) {
    try {
      const t = await tokenRequest(conn.shopDomain, { grant_type: "refresh_token", refresh_token: decrypt(conn.refreshToken) });
      const set = { accessToken: encrypt(t.access_token), accessTokenExpiresAt: inSeconds(t.expires_in) };
      if (t.refresh_token) Object.assign(set, { refreshToken: encrypt(t.refresh_token), refreshTokenExpiresAt: inSeconds(t.refresh_token_expires_in) });
      // Compare-and-set on the old token: a concurrent refresh may already have rotated it
      const r = await ShopifyConnection.updateOne({ _id: conn._id, workspace: conn.workspace, accessToken: conn.accessToken }, { $set: set });
      if (r.modifiedCount) return t.access_token;
    } catch (err) {
      if (!err.invalidGrant) throw err;
    }
    const fresh = await ShopifyConnection.findOne({ _id: conn._id, workspace: conn.workspace }, "accessToken accessTokenExpiresAt", { lean: true });
    if (fresh?.accessToken && fresh.accessToken !== conn.accessToken && new Date(fresh.accessTokenExpiresAt) > Date.now()) {
      return decrypt(fresh.accessToken);
    }
  }

  await markError(conn, "Shopify access expired — reconnect the store");
  throw Object.assign(new Error("Shopify access expired — reconnect the store"), { unauthorized: true });
};

/* ---------------- GraphQL Admin API ---------------- */
const errorText = (errors) =>
  (Array.isArray(errors) ? errors.map((e) => e.message).join("; ") : String(errors)).slice(0, 300);

export const graphql = async (shop, token, query, variables = {}, { attempts = 4 } = {}) => {
  for (let i = 1; ; i++) {
    let res;
    let body;
    try {
      res = await fetch(`https://${shop}/admin/api/${env("SHOPIFY_API_VERSION")}/graphql.json`, {
        method: "POST",
        headers: { "content-type": "application/json", accept: "application/json", "x-shopify-access-token": token },
        body: JSON.stringify({ query, variables }),
        signal: AbortSignal.timeout(TIMEOUT),
      });
      body = await res.json().catch(() => ({}));
    } catch (err) {
      if (i >= attempts) throw err;
      await sleep(500 * 2 ** i);
      continue;
    }

    const throttled = res.status === 429 || (Array.isArray(body.errors) && body.errors.some((e) => e.extensions?.code === "THROTTLED"));
    if ((throttled || res.status >= 500) && i < attempts) {
      await sleep(1000 * 2 ** (i - 1));
      continue;
    }
    if (res.status === 401 || res.status === 403) {
      throw Object.assign(new Error("Shopify rejected the access token"), { unauthorized: true });
    }
    if (!res.ok || body.errors) {
      throw Object.assign(new Error(`Shopify GraphQL error (${res.status}): ${errorText(body.errors || res.statusText)}`), { upstream: true });
    }
    return body.data;
  }
};

/* Runs a query for a stored connection, refreshing the token and flagging revoked access */
export const connectionGraphql = async (conn, query, variables) => {
  try {
    return await graphql(conn.shopDomain, await getAccessToken(conn), query, variables);
  } catch (err) {
    if (err.unauthorized) await markError(conn, err.message);
    throw err;
  }
};

const SHOP_QUERY = `query { shop { id name email myshopifyDomain currencyCode } }`;

const CREATE_WEBHOOK = `mutation($topic: WebhookSubscriptionTopic!, $sub: WebhookSubscriptionInput!) {
  webhookSubscriptionCreate(topic: $topic, webhookSubscription: $sub) {
    webhookSubscription { id }
    userErrors { field message }
  }
}`;

/* Idempotent: an existing subscription for the same address counts as registered */
export const registerWebhooks = async (shop, token) => {
  const registered = [];
  const errors = [];
  for (const topic of WEBHOOK_TOPICS) {
    try {
      const data = await graphql(shop, token, CREATE_WEBHOOK, { topic, sub: { uri: env("SHOPIFY_WEBHOOK_URL") } });
      const userErrors = data?.webhookSubscriptionCreate?.userErrors || [];
      if (userErrors.length && !userErrors.every((e) => /already been taken/i.test(e.message))) {
        throw new Error(userErrors.map((e) => e.message).join("; "));
      }
      registered.push(topic);
    } catch (err) {
      errors.push(`${topic}: ${err.message}`);
    }
  }
  return { registered, lastRegisteredAt: new Date(), lastError: errors.length ? errors.join(" | ").slice(0, 500) : null };
};

/* ---------------- Audit ---------------- */
export const audit = (conn, action, description, meta = {}) => {
  if (!conn?.connectedBy) return Promise.resolve();
  return AuditLog.create({
    user: conn.connectedBy,
    action,
    entity: "ShopifyConnection",
    entityId: conn._id,
    description,
    target: conn.shopDomain,
    meta,
    workspace: conn.workspace,
  }).catch((err) => console.error("Shopify audit log failed:", err.message));
};

/* ---------------- Connect / disconnect ---------------- */

/* OAuth callback: code → token → verify store → claim it for THIS workspace.
   A store already active in another workspace is refused (never reassigned). */
export const completeConnection = async ({ shop, code, workspaceId, userId }) => {
  const t = await tokenRequest(shop, { code, ...(wantsExpiringTokens() && { expiring: 1 }) });
  const scopes = assertScopes(t.scope);

  const info = (await graphql(shop, t.access_token, SHOP_QUERY))?.shop;
  if (String(info?.myshopifyDomain || "").toLowerCase() !== shop) throw new Error("Shopify returned a different store");

  return attachStore({
    shop,
    accessToken: t.access_token,
    accessTokenExpiresAt: inSeconds(t.expires_in),
    refreshToken: t.refresh_token || null,
    refreshTokenExpiresAt: inSeconds(t.refresh_token_expires_in),
    scopes,
    info,
    workspaceId,
    userId,
  });
};

/* Claims a verified store for ONE workspace (shared by the ReadyTech-started
   Connect flow and by linking a Shopify-started installation). Tokens are
   plain here and encrypted before they are stored. */
export const attachStore = async ({ shop, accessToken, accessTokenExpiresAt, refreshToken, refreshTokenExpiresAt, scopes, info, workspaceId, userId }) => {
  const current = await ShopifyConnection.findOne(
    { workspace: workspaceId, status: "active", shopDomain: { $ne: shop } },
    "shopDomain",
    { lean: true }
  );
  if (current) throw httpError(409, `This workspace is already connected to ${current.shopDomain}. Disconnect it first.`);

  const webhooks = await registerWebhooks(shop, accessToken);
  const now = new Date();

  let conn;
  try {
    // Matches: this shop when not active anywhere, or already this workspace's.
    // Active in another workspace → no match → the upsert hits the unique
    // shopDomain index (E11000). Their token is NOT revoked: that would
    // uninstall the app and break the owning workspace.
    conn = await ShopifyConnection.findOneAndUpdate(
      { shopDomain: shop, workspace: { $exists: true }, $or: [{ status: { $ne: "active" } }, { workspace: workspaceId }] },
      {
        $set: {
          workspace: workspaceId,
          status: "active",
          accessToken: encrypt(accessToken),
          accessTokenExpiresAt: accessTokenExpiresAt || null,
          refreshToken: refreshToken ? encrypt(refreshToken) : null,
          refreshTokenExpiresAt: refreshTokenExpiresAt || null,
          scopes,
          apiVersion: env("SHOPIFY_API_VERSION"),
          shop: { id: info.id, name: info.name, email: info.email, currencyCode: info.currencyCode },
          webhooks,
          connectedBy: userId,
          connectedAt: now,
          disconnectedAt: null,
          uninstalledAt: null,
          lastError: null,
        },
      },
      { upsert: true, returnDocument: "after", setDefaultsOnInsert: true }
    );
  } catch (err) {
    if (err?.code !== 11000) throw err;
    throw httpError(
      409,
      err.keyPattern?.shopDomain
        ? "This Shopify store is already connected to another ReadyTech workspace."
        : "This workspace already has a connected Shopify store. Disconnect it first."
    );
  }

  await audit(conn, "CREATE", `Connected Shopify store ${shop}`, { scopes, webhooks: webhooks.registered });
  return conn;
};

/* Re-subscribes the workspace's active store to WEBHOOK_TOPICS (idempotent) */
export const refreshWebhooks = async (workspaceId) => {
  const conn = await ShopifyConnection.findOne({ workspace: workspaceId, status: "active" }).select("+accessToken +refreshToken");
  if (!conn) return null;
  const webhooks = await registerWebhooks(conn.shopDomain, await getAccessToken(conn));
  await ShopifyConnection.updateOne({ _id: conn._id, workspace: conn.workspace }, { $set: { webhooks } });
  await audit(conn, "UPDATE", `Re-registered Shopify webhooks for ${conn.shopDomain}`, { registered: webhooks.registered });
  return webhooks;
};

export const getStatus = async (workspaceId) => {
  const conn =
    (await ShopifyConnection.findOne({ workspace: workspaceId, status: "active" })) ||
    (await ShopifyConnection.findOne({ workspace: workspaceId }).sort({ updatedAt: -1 }));
  return conn ? conn.toSafeJSON() : null;
};

const CLEARED_TOKENS = { accessToken: null, accessTokenExpiresAt: null, refreshToken: null, refreshTokenExpiresAt: null };

/* Disconnects THIS workspace's integration only: no Shopify call (the app
   stays installed on the store — uninstalling is the merchant's action in
   Shopify admin, reported by app/uninstalled). The tokens are erased locally,
   so ReadyTech can no longer call the store; data webhooks that still arrive
   are ignored because the connection is no longer active. */
export const disconnect = async (workspaceId) => {
  const conn = await ShopifyConnection.findOne({ workspace: workspaceId, status: { $in: ["active", "error"] } }, "_id workspace shopDomain connectedBy");
  if (!conn) return null;

  await ShopifyConnection.updateOne(
    { _id: conn._id, workspace: conn.workspace },
    { $set: { ...CLEARED_TOKENS, status: "disconnected", disconnectedAt: new Date(), "webhooks.registered": [] } }
  );
  await audit(conn, "DELETE", `Disconnected Shopify store ${conn.shopDomain}`);
  return conn;
};

/* ---------------- Webhooks: lifecycle + privacy inline, data topics → inbox ---------------- */

/* Shop identity carried in the body (compliance topics: shop_domain/shop_id;
   app/uninstalled: the shop object). Topics without one (orders, products…)
   pass; a field that is present must match the stored connection. */
export const payloadMatchesShop = (topic, payload, conn) => {
  const p = payload && typeof payload === "object" ? payload : {};
  const domain = p.shop_domain ?? p.myshopify_domain;
  if (domain != null && normalizeShop(domain) !== conn.shopDomain) return false;
  const shopId = topic === "app/uninstalled" ? p.id : p.shop_id;
  const storedId = String(conn.shop?.id || "").split("/").pop();
  if (shopId != null && storedId && String(shopId) !== storedId) return false;
  return true;
};

/* Caller must have verified the HMAC. The tenant comes ONLY from the stored
   connection of the shop; unknown shops are dropped, never defaulted. */
export const handleWebhook = async ({ topic, shop, webhookId, eventId, triggeredAt, apiVersion, payload, rawBody }) => {
  const shopDomain = normalizeShop(shop);
  // Uninstall / shop erasure also drop a not-yet-linked installation (and its tokens)
  if (shopDomain && (topic === "app/uninstalled" || topic === "shop/redact")) {
    const named = payload?.shop_domain ?? payload?.myshopify_domain;
    if (named == null || normalizeShop(named) === shopDomain) await ShopifyInstallation.deleteMany({ shopDomain, workspace: null });
  }
  const conn = shopDomain && (await ShopifyConnection.findByShop(shopDomain));
  if (!conn) return { ignored: "unknown shop" };
  // The HMAC covers the body, not the shop header: when the body names its shop, it must be this one
  if (!payloadMatchesShop(topic, payload, conn)) {
    console.warn(`Shopify webhook ${topic} for ${shopDomain} names a different shop — ignored`);
    return { ignored: "shop mismatch" };
  }

  return runWithWorkspace(conn.workspace, async () => {
    const scoped = { _id: conn._id, workspace: conn.workspace };

    // Data topics → durable inbox (processed by webhookWorker.js)
    if (INBOX_TOPICS.includes(topic)) {
      if (conn.status !== "active") return { ignored: "store not connected" };
      return recordEvent({ conn, topic, webhookId, eventId, triggeredAt, apiVersion, payload, rawBody });
    }

    switch (topic) {
      case "app/uninstalled": {
        // Also after a ReadyTech Disconnect (the app stayed installed until now)
        const r = await ShopifyConnection.updateOne(
          { ...scoped, status: { $in: ["active", "error", "disconnected"] } },
          { $set: { ...CLEARED_TOKENS, status: "uninstalled", uninstalledAt: new Date(), "webhooks.registered": [] } }
        );
        if (r.modifiedCount) await audit(conn, "UPDATE", `Shopify app uninstalled from ${conn.shopDomain}`, { webhookId });
        return { handled: topic };
      }

      // 48h after uninstall. Phase 1 stores no shop data beyond the connection.
      case "shop/redact": {
        if (conn.status === "active") {
          // Reinstalled (here or after moving workspaces): keep the live data,
          // erase what former workspaces still hold for this shop
          const keep = { keepWorkspace: conn.workspace };
          const [events, links] = await Promise.all([deleteShopEvents(conn, keep), deleteShopLinks(conn, keep)]);
          const total = events + links.orders + links.inventory + links.customers;
          if (total) await audit(conn, "DELETE", `Shopify shop/redact: erased ${total} record(s) held by former workspaces for ${conn.shopDomain}`, { webhookId, events, links });
          return { ignored: "store reinstalled" };
        }
        const [events, links] = await Promise.all([deleteShopEvents(conn), deleteShopLinks(conn)]);
        await ShopifyConnection.deleteOne({ ...scoped, status: { $ne: "active" } });
        await audit(conn, "DELETE", `Shopify shop/redact: erased data for ${conn.shopDomain}`, { webhookId, events, links });
        return { handled: topic };
      }

      // Customer data is held only in stored webhook payloads (customer sync is Phase 3)
      case "customers/data_request": {
        const [events, clients] = await Promise.all([countCustomerEvents(conn, payload), linkedClientIds(conn, payload)]);
        await audit(
          conn,
          "EXPORT",
          `Shopify customers/data_request: customer ${payload?.customer?.id ?? "?"} appears in ${events} stored webhook event(s)` +
            (clients.length ? ` and is linked to CRM client(s) ${clients.join(", ")}` : " (no linked CRM client)"),
          { webhookId, events, clients }
        );
        return { handled: topic };
      }

      case "customers/redact": {
        const [events, links] = await Promise.all([redactCustomer(conn, payload), deleteCustomerLinks(conn, payload)]);
        await audit(conn, "DELETE", `Shopify customers/redact: redacted ${events} stored webhook event(s), removed ${links} customer link(s)`, { webhookId, events, links });
        return { handled: topic };
      }

      default:
        return { ignored: "topic not handled yet" };
    }
  });
};
