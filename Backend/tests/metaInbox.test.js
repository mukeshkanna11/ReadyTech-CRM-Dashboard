// Unified inbox + per-workspace Meta routing (DB-free, mocked models).
// Run: node --test tests/*.test.js
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";

process.env.META_APP_ID = "test-app";
process.env.META_APP_SECRET = "test-secret-test-secret-test-secret";
process.env.META_REDIRECT_URI = "http://localhost/cb";
process.env.JWT_SECRET = "test-jwt";
process.env.WHATSAPP_PHONE_NUMBER_ID = "SIVA_PN";
process.env.WHATSAPP_ACCESS_TOKEN = "SIVA_TOKEN";
process.env.WHATSAPP_VERIFY_TOKEN = "verify";

await import("../utils/workspaceScope.js");
const ctx = await import("../utils/workspaceContext.js");
const { default: MetaConnection } = await import("../models/MetaConnection.js");
const { default: Conv } = await import("../models/WhatsAppConversation.js");
const { default: Msg } = await import("../models/WhatsAppMessage.js");
const { default: Lead } = await import("../models/Lead.js");
const { default: User } = await import("../models/User.js");
const { encryptToken } = await import("../services/meta/tokenVault.js");
const wa = await import("../services/meta/whatsapp.service.js");
const ig = await import("../services/meta/instagram.service.js");
const inbox = await import("../services/meta/inbox.service.js");
const { SOCIAL_AUTO_REPLY } = await import("../services/meta/autoReply.js");
const ctl = await import("../controllers/whatsapp.controller.js");
const meta = await import("../services/meta/meta.service.js");

const SIVA = "64b000000000000000000001";
const SARA = "64b000000000000000000002";
ctx.setDefaultWorkspaceId(SIVA);

const chain = (v) => ({
  select() { return this; }, sort() { return this; }, populate() { return this; },
  lean: async () => v, then: (ok, fail) => Promise.resolve(v).then(ok, fail),
});
const orig = [];
const stub = (o, n, fn) => { orig.push([o, n, o[n]]); o[n] = fn; };
const realFetch = globalThis.fetch;
beforeEach(() => {
  while (orig.length) { const [o, n, f] = orig.pop(); o[n] = f; }
  globalThis.fetch = realFetch;
});
const res = () => {
  const r = { statusCode: 200 };
  r.status = (c) => ((r.statusCode = c), r);
  r.json = (b) => ((r.body = b), r);
  r.set = () => r; r.send = (b) => ((r.body = b), r);
  return r;
};
const fakeConv = (over = {}) => {
  const c = new Conv({ phoneNumber: "+919800000001", lastInboundAt: new Date(), ...over });
  c.save = async () => c;
  return c;
};
const graphMock = (calls, reply = () => ({})) => (globalThis.fetch = async (url, opts = {}) => {
  calls.push({ url: String(url), opts });
  return { ok: true, status: 200, json: async () => reply(String(url), opts), arrayBuffer: async () => new ArrayBuffer(3), headers: new Map() };
});

/* -------- WhatsApp webhook routing -------- */
const waPayload = (pn, from = "919800000001") => ({
  object: "whatsapp_business_account",
  entry: [{ changes: [{ field: "messages", value: {
    metadata: { phone_number_id: pn, display_phone_number: "1" },
    contacts: [{ profile: { name: "Cust" } }],
    messages: [{ id: `wamid.${pn}`, from, type: "image", timestamp: String(Math.floor(Date.now() / 1000)), image: { id: "MEDIA1", mime_type: "image/jpeg", caption: "pic" } }],
  } }] }],
});

test("WA webhook routes each number to its own workspace; unknown numbers dropped", async () => {
  stub(MetaConnection, "findOne", (f) => chain(f["whatsapp.phoneNumberId"] === "SARA_PN" ? { key: SARA } : null));
  stub(MetaConnection, "getSingleton", async () => ({
    key: SARA,
    whatsapp: { phoneNumberId: "SARA_PN", encryptedToken: encryptToken("SARA_TOKEN") },
  }));
  stub(MetaConnection, "updateOne", async () => ({}));
  stub(Msg, "exists", async () => null);
  stub(Conv, "findById", async () => fakeConv());
  const seen = [];
  stub(Conv, "findOne", async () => (seen.push(["conv", ctx.getWorkspaceId()]), fakeConv()));
  stub(Msg, "create", async (d) => {
    if (d.direction === "inbound") seen.push(["msg", ctx.getWorkspaceId(), d.meta]);
    return { ...d, save: async () => {} };
  });
  stub(Lead, "updateOne", async () => ({}));
  const calls = [];
  graphMock(calls, () => ({ messages: [{ id: "wamid.reply" }] }));

  assert.equal(await wa.workspaceForPhoneNumberId("SIVA_PN"), SIVA);
  let r = await wa.processWebhookPayload(waPayload("SARA_PN"));
  assert.equal(r.messages, 1);
  assert.deepEqual(seen.map((s) => s[1]), [SARA, SARA], "written in Sara's workspace only");
  assert.equal(seen[1][2].mediaId, "MEDIA1", "media id kept for preview");
  assert.equal(JSON.parse(calls[0].opts.body).text.body, SOCIAL_AUTO_REPLY);

  seen.length = 0;
  r = await wa.processWebhookPayload(waPayload("UNKNOWN_PN"));
  assert.equal(r.messages, 0);
  assert.equal(seen.length, 0, "never falls into Siva's workspace");
});

test("WhatsApp auto-replies once to identified inbound messages, never system or business-originated events", async () => {
  const conversation = fakeConv();
  const messageIds = new Set();
  stub(MetaConnection, "findOne", () => chain({ key: "default", whatsapp: {} }));
  stub(MetaConnection, "getSingleton", async () => ({ key: "default", whatsapp: {} }));
  stub(MetaConnection, "updateOne", async () => ({}));
  stub(Conv, "findOne", async () => conversation);
  stub(Conv, "findById", async () => conversation);
  stub(Msg, "exists", async ({ messageId }) => messageIds.has(messageId));
  stub(Msg, "create", async (data) => {
    if (data.direction === "inbound" && data.messageId) messageIds.add(data.messageId);
    return { ...data, save: async () => {} };
  });
  stub(Lead, "updateOne", async () => ({}));
  const calls = [];
  graphMock(calls, () => ({ messages: [{ id: "wamid.reply" }] }));

  const payload = waPayload("SIVA_PN");
  await wa.processWebhookPayload(payload);
  await wa.processWebhookPayload(payload);
  assert.equal(calls.length, 1, "duplicate message ID does not send a second reply");
  assert.equal(JSON.parse(calls[0].opts.body).text.body, SOCIAL_AUTO_REPLY);

  const system = waPayload("SIVA_PN");
  system.entry[0].changes[0].value.messages[0].type = "system";
  await wa.processWebhookPayload(system);

  const business = waPayload("SIVA_PN", "1");
  await wa.processWebhookPayload(business);
  assert.equal(calls.length, 1, "system and business-originated messages are not replied to");
});

test("Tenant WhatsApp uses its own DB token/number, never Siva's env", async () => {
  const doc = { key: SARA, whatsapp: { phoneNumberId: "SARA_PN", encryptedToken: encryptToken("SARA_TOKEN") } };
  stub(MetaConnection, "findOne", async () => doc);
  await ctx.runWithWorkspace(SARA, async () => {
    const acc = await wa.resolveWhatsAppAccount();
    assert.equal(acc.phoneNumberId, "SARA_PN");
    assert.equal(acc.accessToken, "SARA_TOKEN");
    assert.equal(acc.source, "workspace");
  });
  stub(MetaConnection, "findOne", async () => ({ key: SARA, whatsapp: {} }));
  await ctx.runWithWorkspace(SARA, async () => {
    const acc = await wa.resolveWhatsAppAccount();
    assert.equal(acc.accessToken, null);
    assert.equal(acc.phoneNumberId, null);
  });
  await ctx.runWithWorkspace(SIVA, async () => {
    const acc = await wa.resolveWhatsAppAccount();
    assert.equal(acc.accessToken, "SIVA_TOKEN");
    assert.equal(acc.source, "platform");
  });
});

test("Tenant cannot claim Siva's env number; valid connect stores encrypted token", async () => {
  stub(MetaConnection, "findOne", () => chain(null));
  // Number already owned by another workspace's doc → 409, nothing stored
  stub(MetaConnection, "findOne", (f) => chain(f["whatsapp.phoneNumberId"] ? { _id: "other" } : null));
  await ctx.runWithWorkspace(SARA, async () => {
    await assert.rejects(wa.connectWhatsAppAccount({ phoneNumberId: "123", accessToken: "x" }), { status: 409 });
  });

  const calls = [];
  graphMock(calls, (u) => (u.includes("subscribed_apps") ? { success: true } : { id: "555", display_phone_number: "+1 555", verified_name: "Sara Co" }));
  const doc = { key: SARA, whatsapp: {}, save: async () => doc, toSafeJSON() { return { whatsapp: this.whatsapp }; } };
  stub(MetaConnection, "findOne", (f) => (f.key === SARA ? Promise.resolve(doc) : chain(null)));
  await ctx.runWithWorkspace(SARA, async () => {
    await wa.connectWhatsAppAccount({ phoneNumberId: "555", wabaId: "777", accessToken: "SARA_TOKEN" });
  });
  assert.equal(doc.whatsapp.phoneNumberId, "555");
  assert.notEqual(doc.whatsapp.encryptedToken, "SARA_TOKEN", "stored encrypted");
  assert.equal(doc.whatsapp.webhookSubscribed, true);
  assert.ok(calls.every((c) => c.opts.headers.Authorization === "Bearer SARA_TOKEN"));
});

test("WA reply + media send go to the workspace's number with its token", async () => {
  const conv = fakeConv();
  stub(Conv, "findById", async () => conv);
  stub(MetaConnection, "findOne", async () => ({ key: "default", whatsapp: {} }));
  stub(Msg, "create", async (d) => ({ ...d, save: async () => {} }));
  stub(Lead, "updateOne", async () => ({}));
  const calls = [];
  graphMock(calls, (u) => (u.endsWith("/media") ? { id: "UP1" } : { messages: [{ id: "wamid.out" }] }));

  await ctx.runWithWorkspace(SIVA, async () => {
    const m = await wa.sendTextMessage({ conversationId: "x", text: "hello" });
    assert.equal(m.status, "sent");
    const md = await wa.sendTextMessage({ conversationId: "x", text: "cap", media: { data: Buffer.from("abc").toString("base64"), mimeType: "image/png", filename: "a.png" } });
    assert.equal(md.meta.mediaId, "UP1");
  });
  assert.ok(calls[0].url.endsWith("/SIVA_PN/messages"));
  assert.ok(calls[1].url.endsWith("/SIVA_PN/media"));
  const sent = JSON.parse(calls[2].opts.body);
  assert.deepEqual(sent.image, { id: "UP1", caption: "cap" });
});

test("Expired 24h window blocks replies on every channel", async () => {
  const old = new Date(Date.now() - 25 * 3600e3);
  stub(Conv, "findById", async () => fakeConv({ lastInboundAt: old }));
  await assert.rejects(wa.sendTextMessage({ conversationId: "x", text: "hi" }), { code: "WINDOW_EXPIRED" });
  await assert.rejects(inbox.sendSocialMessage({ conversation: fakeConv({ channel: "messenger", phoneNumber: "fb:1", lastInboundAt: old }), text: "hi" }), { code: "WINDOW_EXPIRED" });
});

/* -------- Instagram / Messenger -------- */
const sign = (body) => "sha256=" + crypto.createHmac("sha256", process.env.META_APP_SECRET).update(body).digest("hex");

test("Signed Messenger webhook lands in the Page owner's workspace", async () => {
  stub(MetaConnection, "findOne", (f) => chain(JSON.stringify(f).includes("SARA_PAGE") ? { key: SARA } : null));
  stub(MetaConnection, "getSingleton", async () => ({
    key: SARA,
    facebookPage: { id: "SARA_PAGE", encryptedToken: encryptToken("SARA_PAGE_TOKEN") },
  }));
  const health = [];
  stub(MetaConnection, "updateOne", async (f, u) => (health.push([f.key, Object.keys(u.$set)[0]]), {}));
  const messageIds = new Set();
  stub(Msg, "exists", async ({ messageId }) => messageIds.has(messageId));
  const seen = [];
  stub(Conv, "findOne", async () => null);
  stub(Conv, "create", async (d) => (seen.push(ctx.getWorkspaceId()), fakeConv(d)));
  stub(Msg, "create", async (d) => {
    if (d.direction === "inbound") {
      if (d.messageId) messageIds.add(d.messageId);
      seen.push(d.meta);
    }
    return { ...d, save: async () => {} };
  });
  const calls = [];
  graphMock(calls, () => ({ message_id: "mid.reply" }));
  const payload = { object: "page", entry: [{ id: "SARA_PAGE", messaging: [{ sender: { id: "PSID9" }, timestamp: Date.now(), message: { mid: "m.1", attachments: [{ type: "image", payload: { url: "https://cdn/x.jpg" } }] } }] }] };

  assert.equal(wa.verifyWebhookSignature(Buffer.from(JSON.stringify(payload)), sign(JSON.stringify(payload))), true);
  let r = await ig.processWebhookPayload(payload, { trusted: false });
  assert.equal(r.messages, 0, "unsigned Messenger payload ignored");
  r = await ig.processWebhookPayload(payload, { trusted: true });
  assert.equal(r.messages, 1);
  await ig.processWebhookPayload(payload, { trusted: true });
  assert.equal(seen[0], SARA);
  assert.equal(seen[1].attachments[0].url, "https://cdn/x.jpg");
  assert.deepEqual(health, [[SARA, "facebookPage.lastInboundAt"]], "webhook health on Sara's doc only");
  assert.equal(calls.length, 1, "duplicate Messenger event does not send another reply");
  assert.equal(JSON.parse(calls[0].opts.body).message.text, SOCIAL_AUTO_REPLY);

  const echoAndRead = {
    object: "page",
    entry: [{ id: "SARA_PAGE", messaging: [
      { sender: { id: "SARA_PAGE" }, message: { mid: "m.echo", text: "outgoing" } },
      { sender: { id: "PSID9" }, read: { watermark: Date.now() } },
    ] }],
  };
  await ig.processWebhookPayload(echoAndRead, { trusted: true });
  assert.equal(calls.length, 1, "echo and read events do not send replies");
});

test("Instagram inbound webhook uses its existing Instagram send integration for the exact auto-reply", async () => {
  const connection = {
    key: SARA,
    instagramLogin: { encryptedToken: encryptToken("SARA_IG_TOKEN") },
  };
  const messageIds = new Set();
  stub(MetaConnection, "findOne", (f) => chain(JSON.stringify(f).includes("IGL_SARA") ? { key: SARA } : null));
  stub(MetaConnection, "getSingleton", async () => connection);
  stub(MetaConnection, "updateOne", async () => ({}));
  stub(Conv, "findOne", async () => null);
  stub(Conv, "create", async (data) => fakeConv(data));
  stub(Msg, "exists", async ({ messageId }) => messageIds.has(messageId));
  stub(Msg, "create", async (data) => {
    if (data.direction === "inbound" && data.messageId) messageIds.add(data.messageId);
    return { ...data, save: async () => {} };
  });
  const calls = [];
  graphMock(calls, () => ({ message_id: "ig.reply" }));

  const payload = {
    object: "instagram",
    entry: [{ id: "IGL_SARA", messaging: [{
      sender: { id: "IGSID9" },
      timestamp: Date.now(),
      message: { mid: "ig.inbound", attachments: [{ type: "image", payload: { url: "https://cdn/image.jpg" } }] },
    }] }],
  };
  await ig.processWebhookPayload(payload, { trusted: true });
  await ig.processWebhookPayload(payload, { trusted: true });

  const sends = calls.filter((call) => call.url.endsWith("/me/messages"));
  assert.equal(sends.length, 1, "duplicate Instagram message ID does not send a second reply");
  assert.match(sends[0].url, /^https:\/\/graph\.instagram\.com\/v[\d.]+\/me\/messages$/);
  assert.equal(JSON.parse(sends[0].opts.body).message.text, SOCIAL_AUTO_REPLY);
});

test("Page-linked Instagram text DM replies after storage even if webhook health update fails", async () => {
  const connection = {
    key: SARA,
    status: "connected",
    scopes: ["instagram_manage_messages"],
    facebookPage: { id: "SARA_PAGE", encryptedToken: encryptToken("SARA_PAGE_TOKEN") },
    instagram: { id: "SARA_IG" },
    instagramLogin: {},
  };
  const existingLead = {
    _id: "lead-id",
    name: "Instagram user 1234",
    email: "",
    phone: "",
    requirement: "",
    message: "",
    save: async () => {},
  };
  const messageIds = new Set();
  const records = [];
  const logs = [];
  const errors = [];
  let failSend = false;
  const customerText = "Hi Ready Tech, I’m interested in your CRM software. Please share the pricing and features.";
  const originalInfo = console.info;
  const originalError = console.error;
  const originalDiagnostics = process.env.META_WEBHOOK_DIAGNOSTICS;
  process.env.META_WEBHOOK_DIAGNOSTICS = "true";

  stub(MetaConnection, "findOne", () => chain({ key: SARA }));
  stub(MetaConnection, "getSingleton", async () => connection);
  stub(MetaConnection, "updateOne", async () => {
    throw new Error("health write failed for 123456789012");
  });
  stub(Lead, "findOne", async () => existingLead);
  stub(Conv, "findOne", async () => null);
  stub(Conv, "create", async (data) => fakeConv(data));
  stub(Msg, "exists", async ({ messageId }) => messageIds.has(messageId));
  stub(Msg, "create", async (data) => {
    if (data.direction === "inbound" && data.messageId) messageIds.add(data.messageId);
    const record = { ...data, save: async () => {} };
    records.push(record);
    return record;
  });
  console.info = (...args) => logs.push(args.join(" "));
  console.error = (...args) => errors.push(args.join(" "));

  const calls = [];
  globalThis.fetch = async (url, opts = {}) => {
    if (opts.method !== "POST") {
      return { ok: true, status: 200, json: async () => ({ name: "Customer" }) };
    }

    calls.push({ url: String(url), opts });
    if (failSend) {
      return {
        ok: false,
        status: 403,
        json: async () => ({
          error: {
            code: 10,
            message: `Denied recipient CUSTOMER_IGSID content "${customerText}" token EAAABCDEFGHIJKLMNOPQRSTU`,
          },
        }),
      };
    }
    return { ok: true, status: 200, json: async () => ({ message_id: "ig.reply" }) };
  };

  try {
    const payload = {
      object: "instagram",
      entry: [{
        id: "SARA_IG",
        messaging: [{
          sender: { id: "CUSTOMER_IGSID" },
          recipient: { id: "SARA_IG" },
          timestamp: Date.now(),
          message: { mid: "ig.text.inbound", text: customerText },
        }],
      }],
    };

    await ig.processWebhookPayload(payload, { trusted: true });
    await ig.processWebhookPayload(payload, { trusted: true });
    assert.equal(calls.length, 1, "duplicate webhook delivery does not send a second reply");
    assert.match(calls[0].url, /graph\.facebook\.com\/v[\d.]+\/SARA_PAGE\/messages$/);
    const request = JSON.parse(calls[0].opts.body);
    assert.deepEqual(request.recipient, { id: "CUSTOMER_IGSID" });
    assert.deepEqual(request.message, { text: SOCIAL_AUTO_REPLY });
    assert.equal(records.find((record) => record.direction === "outbound").status, "sent");

    failSend = true;
    payload.entry[0].messaging[0].message.mid = "ig.text.failure";
    await ig.processWebhookPayload(payload, { trusted: true });
    const failed = records.filter((record) => record.direction === "outbound")[1];
    assert.equal(failed.status, "failed");
    assert.equal(failed.error.code, "10");

    delete payload.entry[0].messaging[0].message.mid;
    await ig.processWebhookPayload(payload, { trusted: true });
    assert.equal(calls.length, 2, "message without a provider ID is not auto-replied");

    payload.entry[0].messaging = [{
      sender: { id: "SARA_IG" },
      timestamp: Date.now(),
      message: { mid: "ig.outbound", text: "outgoing echo", is_echo: true },
    }];
    await ig.processWebhookPayload(payload, { trusted: true });
    assert.equal(calls.length, 2, "outgoing Instagram echoes are not auto-replied");

    const diagnostics = [...logs, ...errors].join("\n");
    assert.match(diagnostics, /"httpStatus":403/);
    assert.match(diagnostics, /"metaErrorCode":10/);
    assert.match(diagnostics, /"selectedPath":"facebook_page"/);
    assert.match(diagnostics, /"pageMessagingPermission":"granted"/);
    assert.match(diagnostics, /"messageIdPresent":true/);
    assert.match(diagnostics, /"skipReason":"missing_message_id"/);
    assert.match(diagnostics, /"direction":"outbound"/);
    for (const secret of ["SARA_PAGE", "SARA_IG", "CUSTOMER_IGSID", "EAAABCDEFGHIJKLMNOPQRSTU", customerText, "123456789012"]) {
      assert.equal(diagnostics.includes(secret), false, `diagnostics must redact ${secret}`);
    }
  } finally {
    console.info = originalInfo;
    console.error = originalError;
    if (originalDiagnostics === undefined) delete process.env.META_WEBHOOK_DIAGNOSTICS;
    else process.env.META_WEBHOOK_DIAGNOSTICS = originalDiagnostics;
  }
});

test("Tenant's released IG account never falls back to Siva's workspace", async () => {
  stub(MetaConnection, "findOne", (f) =>
    chain(f.$or?.some((c) => c.releasedAssetIds === "OLD_IG") ? { _id: "x" } : null));
  assert.equal(await inbox.workspaceForMetaAsset("instagram.id", "OLD_IG", { legacyDefault: true }), null);
  assert.equal(await inbox.workspaceForMetaAsset("instagram.id", "LEGACY_IG", { legacyDefault: true }), SIVA);
});

test("Connecting a Page/IG already owned by another workspace is rejected", async () => {
  globalThis.fetch = async () => ({ ok: true, status: 200, json: async () => ({
    access_token: "t", expires_in: 1, data: [{ id: "SIVA_PAGE", name: "P", access_token: "pt" }] }) });
  stub(User, "findById", () => chain({ _id: SARA, role: "admin" }));
  let saved = false;
  stub(MetaConnection, "findOne", (f) => typeof f.key === "string"
    ? Promise.resolve({ key: f.key, save: async () => (saved = true) })
    : chain({ _id: "siva-doc" }));
  await assert.rejects(meta.completeConnection({ code: "c", userId: SARA }), { status: 409 });
  assert.equal(saved, false);
});

test("Graph permission / token errors are explained, not hidden", () => {
  assert.match(meta.explainMetaError({ code: 10, message: "x" }), /permission/i);
  assert.match(meta.explainMetaError({ code: 230, message: "x" }), /App Review/);
  assert.match(meta.explainMetaError({ code: 190, message: "x" }), /expired or revoked/);
});

test("Convert to Lead links an existing lead with the same phone instead of duplicating", async () => {
  stub(Lead, "findOne", (f) => (assert.ok(f.phone instanceof RegExp), chain({ _id: "64b0000000000000000000bb" })));
  let created = 0;
  stub(Lead, "create", async () => (created++, {}));
  const conv = fakeConv();
  const r = await inbox.convertConversationToLead({ conversation: conv, user: { _id: SIVA } });
  assert.equal(r.created, false);
  assert.equal(created, 0);
  assert.equal(String(conv.lead), "64b0000000000000000000bb");
});

test("Messenger reply uses the workspace's own Page token", async () => {
  stub(MetaConnection, "findOne", async () => ({ key: SARA, facebookPage: { id: "SARA_PAGE", encryptedToken: encryptToken("SARA_PAGE_TOKEN") } }));
  stub(Msg, "create", async (d) => ({ ...d, save: async () => {} }));
  const calls = [];
  graphMock(calls, () => ({ message_id: "mid.out" }));
  await ctx.runWithWorkspace(SARA, async () => {
    const m = await inbox.sendSocialMessage({ conversation: fakeConv({ channel: "messenger", phoneNumber: "fb:PSID9", externalId: "PSID9" }), text: "hey" });
    assert.equal(m.messageId, "mid.out");
  });
  assert.ok(calls[0].url.endsWith("/SARA_PAGE/messages"));
  assert.equal(calls[0].opts.headers.Authorization, "Bearer SARA_PAGE_TOKEN");
  assert.equal(JSON.parse(calls[0].opts.body).recipient.id, "PSID9");
});

/* -------- Inbox actions -------- */
test("Convert to Lead creates once with channel source, then is idempotent", async () => {
  stub(User, "findOne", () => chain({ _id: SARA, name: "Sara" }));
  stub(Lead, "findOne", () => chain(null));
  let created = 0;
  stub(Lead, "create", async (d) => (created++, assert.equal(d.source, "Facebook"), { _id: "64b0000000000000000000aa", ...d }));
  const conv = fakeConv({ channel: "messenger", phoneNumber: "fb:1", externalId: "1", profileName: "Ann" });
  await ctx.runWithWorkspace(SARA, async () => {
    assert.equal((await inbox.convertConversationToLead({ conversation: conv, user: { _id: SARA } })).created, true);
    assert.equal((await inbox.convertConversationToLead({ conversation: conv, user: { _id: SARA } })).created, false);
  });
  assert.equal(created, 1);
  assert.equal(String(conv.lead), "64b0000000000000000000aa");
});

test("Assignment rejects users from another workspace", async () => {
  stub(Conv, "findById", async () => fakeConv());
  const filters = [];
  stub(User, "findOne", (f) => (filters.push(f), chain(null)));
  const r = await ctl.updateConversation({ params: { id: "c" }, body: { assignedTo: SIVA }, workspace: SARA }, res());
  assert.equal(r.statusCode, 400);
  assert.deepEqual(filters[0].$or, [{ _id: SARA }, { workspace: SARA }]);
});

test("toInboxJSON hides synthetic thread keys and exposes notes", () => {
  const j = fakeConv({ channel: "instagram", phoneNumber: "ig:5", notes: [{ body: "vip", authorName: "Sara" }] }).toInboxJSON();
  assert.equal(j.phoneNumber, null);
  assert.equal(j.channel, "instagram");
  assert.equal(j.notes[0].body, "vip");
});

test("Unsupported or oversized WhatsApp attachments are rejected before upload", async () => {
  await assert.rejects(wa.sendTextMessage({ conversationId: "x", media: { data: "AAAA", mimeType: "application/zip" } }), { code: "UNSUPPORTED_MEDIA" });
  const big = "A".repeat(Math.ceil((6 * 1024 * 1024 * 4) / 3));
  await assert.rejects(wa.sendTextMessage({ conversationId: "x", media: { data: big, mimeType: "image/png" } }), { code: "MEDIA_TOO_LARGE" });
});

/* -------- Instagram Inbox (Instagram Login) -------- */
const igl = await import("../services/meta/instagramLogin.service.js");

test("IG env token is offered to Siva only; tenants get only their own encrypted token", async () => {
  process.env.INSTAGRAM_ACCESS_TOKEN = "SIVA_IG_TOKEN";
  stub(MetaConnection, "findOne", async () => ({ key: SARA, instagramLogin: {} }));
  await ctx.runWithWorkspace(SARA, async () => assert.equal((await igl.resolveInstagramLogin()).token, null));
  stub(MetaConnection, "findOne", async () => ({ key: SARA, instagramLogin: { encryptedToken: encryptToken("SARA_IG") } }));
  await ctx.runWithWorkspace(SARA, async () => assert.equal((await igl.resolveInstagramLogin()).token, "SARA_IG"));
  stub(MetaConnection, "findOne", async () => ({ key: "default", instagramLogin: {} }));
  await ctx.runWithWorkspace(SIVA, async () => {
    const r = await igl.resolveInstagramLogin();
    assert.equal(r.token, "SIVA_IG_TOKEN");
    assert.equal(r.source, "platform");
  });
});

test("Instagram reply uses graph.instagram.com with the workspace token", async () => {
  stub(MetaConnection, "findOne", async () => ({ key: SARA, instagramLogin: { encryptedToken: encryptToken("SARA_IG") } }));
  stub(Msg, "create", async (d) => ({ ...d, save: async () => {} }));
  const calls = [];
  graphMock(calls, () => ({ message_id: "ig.mid" }));
  await ctx.runWithWorkspace(SARA, async () => {
    const m = await inbox.sendSocialMessage({ conversation: fakeConv({ channel: "instagram", phoneNumber: "ig:7", externalId: "7" }), text: "hi" });
    assert.equal(m.messageId, "ig.mid");
  });
  assert.match(calls[0].url, /^https:\/\/graph\.instagram\.com\/v[\d.]+\/me\/messages$/);
  assert.equal(calls[0].opts.headers.Authorization, "Bearer SARA_IG");
  assert.deepEqual(JSON.parse(calls[0].opts.body).recipient, { id: "7" });
});

test("Expired IG token on refresh is flagged, not reported as connected", async () => {
  const doc = { key: SARA, instagramLogin: { encryptedToken: encryptToken("bad"), connectedAt: new Date() }, save: async () => doc };
  stub(MetaConnection, "findOne", async () => doc);
  globalThis.fetch = async () => ({ ok: false, status: 400, json: async () => ({ error: { code: 190, message: "Session invalidated" } }) });
  await ctx.runWithWorkspace(SARA, async () => {
    await assert.rejects(igl.refreshInstagramConnection(), /expired or revoked/);
  });
  assert.equal(doc.instagramLogin.tokenInvalid, true);
});

test("IG OAuth: rejects an account owned by another workspace, never saves", async () => {
  process.env.INSTAGRAM_APP_ID = "ia"; process.env.INSTAGRAM_APP_SECRET = "is";
  globalThis.fetch = async (u) => ({ ok: true, status: 200, json: async () =>
    String(u).includes("api.instagram.com") ? { access_token: "s", user_id: "IG9", permissions: "instagram_business_basic" }
    : String(u).includes("/access_token") ? { access_token: "L", expires_in: 5184000 }
    : { user_id: "IG9", username: "sara" } });
  stub(User, "findById", () => chain({ _id: SARA, role: "admin" }));
  let saved = false;
  stub(MetaConnection, "findOne", (f) => typeof f.key === "string"
    ? Promise.resolve({ key: f.key, save: async () => (saved = true) })
    : chain({ _id: "siva" }));
  await assert.rejects(igl.completeInstagramConnection({ code: "c#_", userId: SARA }), { status: 409 });
  assert.equal(saved, false);
});

test("Instagram-Login webhook entry routes by instagramLogin.id", async () => {
  const q = [];
  stub(MetaConnection, "findOne", (f) => (q.push(f), chain(JSON.stringify(f).includes("IGL_SARA") ? { key: SARA } : null)));
  assert.equal(await inbox.workspaceForMetaAsset(["instagram.id", "instagramLogin.id"], "IGL_SARA"), SARA);
  assert.deepEqual(q[0].$or, [{ "instagram.id": "IGL_SARA" }, { "instagramLogin.id": "IGL_SARA" }]);
});

test("Siva: working Facebook-Page IG link wins over a revoked Instagram-Login token", async () => {
  const doc = {
    key: "default", status: "connected", scopes: ["instagram_manage_messages"],
    facebookPage: { id: "PAGE1", encryptedToken: encryptToken("PAGE_TOKEN") },
    instagram: { id: "IG1" },
    instagramLogin: { tokenInvalid: true },
  };
  process.env.INSTAGRAM_ACCESS_TOKEN = "DEAD_ENV_TOKEN";
  stub(MetaConnection, "findOne", async () => doc);
  stub(Msg, "create", async (d) => ({ ...d, save: async () => {} }));
  const calls = [];
  graphMock(calls, () => ({ message_id: "m" }));
  await ctx.runWithWorkspace(SIVA, async () => {
    await inbox.sendSocialMessage({ conversation: fakeConv({ channel: "instagram", phoneNumber: "ig:5", externalId: "5" }), text: "hi" });
  });
  assert.match(calls[0].url, /graph\.facebook\.com\/v[\d.]+\/PAGE1\/messages$/);
  assert.equal(calls[0].opts.headers.Authorization, "Bearer PAGE_TOKEN");
});

test("Status: Page path reports connected; tenant without anything reports disconnected", async () => {
  const metaCtl = await import("../controllers/meta.controller.js");
  const { default: MC } = await import("../models/MetaConnection.js");
  const siva = new MC({ key: "default", status: "connected", scopes: ["instagram_manage_messages"],
    facebookPage: { id: "P", name: "RT", encryptedToken: "x" }, instagram: { id: "IG1", username: "readytechsolutions" },
    instagramLogin: { tokenInvalid: true, lastError: "revoked" } });
  stub(MetaConnection, "findOne", async () => siva);
  let r = res();
  await ctx.runWithWorkspace(SIVA, () => metaCtl.getMetaStatus({}, r));
  assert.equal(r.body.data.instagramInbox.connected, true);
  assert.equal(r.body.data.instagramInbox.method, "facebook_page");
  assert.equal(r.body.data.instagramInbox.username, "readytechsolutions");
  assert.equal(r.body.data.instagramInbox.expired, false);

  stub(MetaConnection, "findOne", async () => new MC({ key: SARA }));
  r = res();
  await ctx.runWithWorkspace(SARA, () => metaCtl.getMetaStatus({}, r));
  assert.equal(r.body.data.instagramInbox.connected, false);
  assert.equal(r.body.data.instagramInbox.source, null, "never Siva's env token");
});

/* -------- Instagram disconnect / reconnect -------- */
const pageLinkedDoc = (key) => {
  const doc = new MetaConnection({
    key, status: "connected", scopes: ["instagram_manage_messages"],
    facebookPage: { id: `${key}_PAGE`, name: "P", encryptedToken: encryptToken("PAGE_TOKEN"), webhookSubscribed: true },
    instagram: { id: `${key}_IG`, username: "acct" },
    instagramLogin: { id: `${key}_IGL`, encryptedToken: encryptToken("IGL_TOKEN") },
    whatsapp: { connected: true, phoneNumberId: `${key}_PN`, encryptedToken: encryptToken("WA_TOKEN") },
  });
  doc.save = async () => doc;
  return doc;
};

test("Disconnect Instagram clears only this workspace's IG; Page and WhatsApp stay", async () => {
  const doc = pageLinkedDoc(SARA);
  const queried = [];
  stub(MetaConnection, "findOne", async (f) => (queried.push(f.key), doc));
  await ctx.runWithWorkspace(SARA, () => igl.disconnectInstagramConnection());
  assert.deepEqual(queried, [SARA], "only the active workspace's doc");
  assert.equal(doc.instagram.id, null);
  assert.equal(!!doc.instagramLogin?.encryptedToken, false, "IG Login token removed");
  assert.equal(doc.instagramDisabled, true);
  assert.deepEqual([...doc.releasedAssetIds].sort(), [`${SARA}_IG`, `${SARA}_IGL`]);
  assert.equal(doc.facebookPage.id, `${SARA}_PAGE`, "Messenger Page kept");
  assert.equal(doc.facebookPage.encryptedToken !== null, true);
  assert.equal(doc.whatsapp.phoneNumberId, `${SARA}_PN`, "WhatsApp untouched");
  assert.equal(doc.whatsapp.connected, true);
});

test("Status after disconnect: not connected, no Check status source, no env token", async () => {
  const metaCtl = await import("../controllers/meta.controller.js");
  process.env.INSTAGRAM_ACCESS_TOKEN = "SIVA_IG_TOKEN";
  const doc = pageLinkedDoc("default");
  stub(MetaConnection, "findOne", async () => doc);
  await ctx.runWithWorkspace(SIVA, () => igl.disconnectInstagramConnection());
  const r = res();
  await ctx.runWithWorkspace(SIVA, () => metaCtl.getMetaStatus({}, r));
  const s = r.body.data.instagramInbox;
  assert.equal(s.connected, false);
  assert.equal(s.method, null);
  assert.equal(s.source, null, "env token not offered after disconnect");
  assert.equal(r.body.data.facebookPage.connected, true);
  assert.equal(r.body.data.whatsapp.connected, true);
  assert.equal(JSON.stringify(r.body).includes("IGL_TOKEN"), false, "no token in payload");
});

test("Disconnected default workspace: env token unused, Check status fails, legacy webhooks dropped", async () => {
  process.env.INSTAGRAM_ACCESS_TOKEN = "SIVA_IG_TOKEN";
  const doc = pageLinkedDoc("default");
  stub(MetaConnection, "findOne", async () => doc);
  await ctx.runWithWorkspace(SIVA, () => igl.disconnectInstagramConnection());
  await ctx.runWithWorkspace(SIVA, async () => {
    assert.equal((await igl.resolveInstagramLogin()).token, null);
    await assert.rejects(igl.refreshInstagramConnection(), /not connected/);
  });

  const q = [];
  stub(MetaConnection, "findOne", (f) => {
    q.push(f);
    const hit = f.$or?.some((c) => c.key === "default" && c.instagramDisabled === true);
    return chain(hit ? { _id: "siva" } : null);
  });
  assert.equal(await inbox.workspaceForMetaAsset(["instagram.id", "instagramLogin.id"], "default_IG", { legacyDefault: true }), null);
});

test("Instagram reply is blocked after disconnect even though the Page is still connected", async () => {
  const doc = pageLinkedDoc(SARA);
  stub(MetaConnection, "findOne", async () => doc);
  const calls = [];
  graphMock(calls, () => ({ message_id: "m" }));
  stub(Msg, "create", async (d) => ({ ...d, save: async () => {} }));
  await ctx.runWithWorkspace(SARA, async () => {
    await igl.disconnectInstagramConnection();
    await assert.rejects(
      inbox.sendSocialMessage({ conversation: fakeConv({ channel: "instagram", phoneNumber: "ig:7", externalId: "7" }), text: "hi" }),
      { status: 400 }
    );
    // Messenger on the same Page still works
    await inbox.sendSocialMessage({ conversation: fakeConv({ channel: "messenger", phoneNumber: "fb:7", externalId: "7" }), text: "hi" });
  });
  assert.equal(calls.length, 1);
  assert.match(calls[0].url, new RegExp(`/${SARA}_PAGE/messages$`));
});

test("Meta refresh and Meta OAuth reconnect keep a disconnected IG off", async () => {
  const doc = pageLinkedDoc(SARA);
  stub(MetaConnection, "findOne", (f) => (typeof f.key === "string" ? Promise.resolve(doc) : chain(null)));
  await ctx.runWithWorkspace(SARA, () => igl.disconnectInstagramConnection());
  doc.userToken = { encrypted: encryptToken("USER_TOKEN"), expiresAt: null };

  globalThis.fetch = async (u) => ({ ok: true, status: 200, json: async () => {
    const url = String(u);
    if (url.includes("/permissions")) return { data: [{ permission: "instagram_manage_messages", status: "granted" }] };
    if (url.includes("oauth/access_token")) return { access_token: "USER_TOKEN", expires_in: 5184000 };
    if (url.includes("/me/accounts")) return { data: [{ id: `${SARA}_PAGE`, name: "P", access_token: "pt",
      instagram_business_account: { id: `${SARA}_IG`, username: "acct" } }] };
    return { data: [] };
  } });

  await ctx.runWithWorkspace(SARA, () => meta.refreshConnection());
  assert.equal(doc.instagram.id, null, "refresh does not re-add Instagram");
  assert.equal(doc.facebookPage.id, `${SARA}_PAGE`);
  assert.ok(doc.releasedAssetIds.includes(`${SARA}_IG`), "IG stays released");

  stub(User, "findById", () => chain({ _id: SARA, workspace: SARA, role: "admin" }));
  await meta.completeConnection({ code: "c", userId: SARA });
  assert.equal(doc.instagramDisabled, true, "Meta connect affects Page/Messenger only");
  assert.equal(doc.instagram.id, null, "Instagram stays off until Instagram Inbox -> Connect");
  assert.equal(doc.facebookPage.id, `${SARA}_PAGE`);
});

test("Instagram Login reconnect saves to the connecting admin's workspace and clears the disabled flag", async () => {
  process.env.INSTAGRAM_APP_ID = "ia"; process.env.INSTAGRAM_APP_SECRET = "is";
  const doc = pageLinkedDoc(SARA);
  doc.instagramDisabled = true;
  doc.instagram = { id: null };
  doc.instagramLogin = {};
  doc.releasedAssetIds = [`${SARA}_IGL`];
  const keys = [];
  stub(MetaConnection, "findOne", (f) => (typeof f.key === "string"
    ? (keys.push(f.key), Promise.resolve(doc))
    : chain(null)));
  globalThis.fetch = async (u) => ({ ok: true, status: 200, json: async () =>
    String(u).includes("api.instagram.com") ? { access_token: "s", user_id: `${SARA}_IGL`, permissions: "instagram_business_basic,instagram_business_manage_messages" }
    : String(u).includes("/access_token") ? { access_token: "LONG", expires_in: 5184000 }
    : String(u).includes("subscribed_apps") ? { success: true }
    : { user_id: `${SARA}_IGL`, username: "sara" } });
  stub(User, "findById", () => chain({ _id: "u1", workspace: SARA, role: "admin" }));

  await igl.completeInstagramConnection({ code: "c#_", userId: "u1" });
  assert.deepEqual(keys, [SARA], "saved on the admin's workspace doc only");
  assert.equal(doc.instagramDisabled, false);
  assert.equal(doc.instagramLogin.id, `${SARA}_IGL`);
  assert.equal(doc.instagramLogin.webhookSubscribed, true);
  assert.equal(doc.releasedAssetIds.includes(`${SARA}_IGL`), false);
  assert.notEqual(doc.instagramLogin.encryptedToken, "LONG", "token stored encrypted");
});

const pageGraph = (igId) => (globalThis.fetch = async (u) => ({ ok: true, status: 200, json: async () =>
  String(u).includes("/me/accounts")
    ? { data: [{ id: `${SARA}_PAGE`, name: "P", access_token: "pt", instagram_business_account: { id: igId, username: "acct" } }] }
    : { data: [] } }));

test("Instagram Inbox Connect re-enables the Page-linked IG; Page, WhatsApp and history kept", async () => {
  const metaCtl = await import("../controllers/meta.controller.js");
  const doc = pageLinkedDoc(SARA);
  doc.userToken = { encrypted: encryptToken("USER_TOKEN"), expiresAt: null };
  doc.instagram.lastInboundAt = new Date("2026-01-01");
  stub(MetaConnection, "findOne", (f) => (typeof f.key === "string" ? Promise.resolve(doc) : chain(null)));
  await ctx.runWithWorkspace(SARA, () => igl.disconnectInstagramConnection());

  let r = res();
  await ctx.runWithWorkspace(SARA, () => metaCtl.getMetaStatus({}, r));
  assert.equal(r.body.data.instagramInbox.pageReconnectable, true);

  pageGraph(`${SARA}_IG`);
  r = res();
  await ctx.runWithWorkspace(SARA, () => metaCtl.reconnectInstagramPage({}, r));
  assert.equal(r.statusCode, 200);
  assert.equal(r.body.data.connected, true);
  assert.equal(r.body.data.method, "facebook_page");
  assert.equal(r.body.data.pageReconnectable, false);
  assert.equal(doc.instagramDisabled, false);
  assert.equal(doc.instagram.id, `${SARA}_IG`);
  assert.equal(doc.facebookPage.id, `${SARA}_PAGE`);
  assert.equal(doc.whatsapp.phoneNumberId, `${SARA}_PN`);
  assert.equal(doc.releasedAssetIds.includes(`${SARA}_IG`), false);
});

test("Page-linked IG reconnect is refused when another workspace owns it; nothing saved", async () => {
  const doc = pageLinkedDoc(SARA);
  doc.userToken = { encrypted: encryptToken("USER_TOKEN"), expiresAt: null };
  stub(MetaConnection, "findOne", (f) => (typeof f.key === "string" ? Promise.resolve(doc) : chain({ _id: "siva" })));
  await ctx.runWithWorkspace(SARA, () => igl.disconnectInstagramConnection());
  let saves = 0;
  doc.save = async () => (saves++, doc);
  pageGraph("SIVA_IG");
  await ctx.runWithWorkspace(SARA, async () => {
    await assert.rejects(meta.enableInstagramFromPage(), { status: 409 });
  });
  assert.equal(saves, 0);
  assert.equal(doc.instagramDisabled, true);
  assert.equal(doc.status, "connected", "Page / Messenger state untouched");
});

test("Unknown IG account never falls into Siva's workspace once Siva's own IG is stored", async () => {
  stub(MetaConnection, "findOne", (f) => chain(f.$or?.some((c) => c.key === "default" && c["instagram.id"]) ? { _id: "siva" } : null));
  assert.equal(await inbox.workspaceForMetaAsset(["instagram.id", "instagramLogin.id"], "OTHER_CLIENT_IG", { legacyDefault: true }), null);
});

test("Instagram Login with the Facebook app ID is reported as misconfigured (Invalid platform app)", () => {
  const save = process.env.INSTAGRAM_APP_ID;
  process.env.INSTAGRAM_APP_ID = process.env.META_APP_ID;
  process.env.INSTAGRAM_APP_SECRET = "is";
  const c = igl.getInstagramConfig();
  assert.equal(c.configured, false);
  assert.match(c.missing.join(","), /Instagram app ID, not META_APP_ID/);
  process.env.INSTAGRAM_APP_ID = save;
});

test("Facebook app ID misuse blocks Instagram OAuth but not Page-based Instagram reconnect", async () => {
  const metaCtl = await import("../controllers/meta.controller.js");
  const save = process.env.INSTAGRAM_APP_ID;
  process.env.INSTAGRAM_APP_ID = process.env.META_APP_ID;
  process.env.INSTAGRAM_APP_SECRET = "is";
  try {
    let r = res();
    await metaCtl.getInstagramOAuthUrl({ user: { _id: SARA } }, r);
    assert.equal(r.statusCode, 400, "no OAuth URL with the Facebook app ID");

    const doc = pageLinkedDoc(SARA);
    doc.userToken = { encrypted: encryptToken("USER_TOKEN"), expiresAt: null };
    stub(MetaConnection, "findOne", (f) => (typeof f.key === "string" ? Promise.resolve(doc) : chain(null)));
    await ctx.runWithWorkspace(SARA, () => igl.disconnectInstagramConnection());
    r = res();
    await ctx.runWithWorkspace(SARA, () => metaCtl.getMetaStatus({}, r));
    assert.equal(r.body.data.instagramInbox.oauthConfigured, false);
    assert.equal(r.body.data.instagramInbox.pageReconnectable, true);

    pageGraph(`${SARA}_IG`);
    r = res();
    await ctx.runWithWorkspace(SARA, () => metaCtl.reconnectInstagramPage({}, r));
    assert.equal(r.body.data.connected, true);
  } finally {
    process.env.INSTAGRAM_APP_ID = save;
  }
});

/* -------- Security patch -------- */
test("Siva Meta disconnect turns off the legacy env-token and webhook fallback; IG Login token keeps it on", async () => {
  process.env.INSTAGRAM_ACCESS_TOKEN = "SIVA_IG_TOKEN";
  const doc = pageLinkedDoc("default");
  doc.instagramLogin = {};
  stub(MetaConnection, "findOne", async () => doc);
  await ctx.runWithWorkspace(SIVA, async () => {
    assert.equal((await igl.resolveInstagramLogin()).source, "platform", "legit env setup preserved before disconnect");
    await meta.disconnectConnection();
    assert.equal(doc.instagramDisabled, true);
    assert.equal((await igl.resolveInstagramLogin()).token, null, "env token not reactivated");
  });
  assert.equal(doc.whatsapp.phoneNumberId, "default_PN", "WhatsApp untouched");

  const withLogin = pageLinkedDoc("default");
  stub(MetaConnection, "findOne", async () => withLogin);
  await ctx.runWithWorkspace(SIVA, () => meta.disconnectConnection());
  assert.equal(withLogin.instagramDisabled, false, "separate Instagram-Login connection stays independent");
});

test("Instagram webhook: unsigned/invalid rejected unprocessed; Meta- and Instagram-secret signatures accepted", async () => {
  const metaCtl = await import("../controllers/meta.controller.js");
  process.env.INSTAGRAM_APP_SECRET = "ig-secret";
  let lookups = 0;
  stub(MetaConnection, "findOne", (f) => (lookups++, chain(null)));
  const body = JSON.stringify({ object: "instagram", entry: [{ id: "IG1", messaging: [{ sender: { id: "S" }, message: { mid: "m", text: "hi" } }] }] });
  const call = async (sig) => {
    const r = res();
    await metaCtl.receiveInstagramWebhook({ headers: sig ? { "x-hub-signature-256": sig } : {}, rawBody: Buffer.from(body), body: JSON.parse(body) }, r);
    return r.statusCode;
  };
  const igSign = "sha256=" + crypto.createHmac("sha256", "ig-secret").update(body).digest("hex");

  assert.equal(await call(null), 401);
  assert.equal(await call("sha256=" + "0".repeat(64)), 401);
  assert.equal(lookups, 0, "rejected payloads are never routed or saved");
  assert.equal(await call(sign(body)), 200, "Meta app secret (Facebook Login)");
  assert.equal(await call(igSign), 200, "Instagram app secret (Instagram Login)");
  assert.ok(lookups > 0, "valid events are processed");
});

/* -------- Client Instagram connect via Meta Facebook Login (Page) -------- */
const metaOAuthGraph = (igId) => (globalThis.fetch = async (u) => ({ ok: true, status: 200, json: async () => {
  const url = String(u);
  if (url.includes("oauth/access_token")) return { access_token: "USER_TOKEN", expires_in: 5184000 };
  if (url.includes("/permissions")) return { data: [{ permission: "instagram_manage_messages", status: "granted" }] };
  if (url.includes("/me/accounts")) return { data: [{ id: `${SARA}_PAGE`, name: "P", access_token: "pt",
    ...(igId ? { instagram_business_account: { id: igId, username: "sara_ig" } } : {}) }] };
  return { data: [] };
} }));

test("Instagram Connect uses Meta Page OAuth, saves the client's own Page+IG, re-enables IG, returns to Instagram", async () => {
  const metaCtl = await import("../controllers/meta.controller.js");
  let r = res();
  await metaCtl.getMetaOAuthUrl({ user: { _id: "u1" }, query: { for: "instagram" } }, r);
  const url = new URL(r.body.data.url);
  assert.match(url.origin, /facebook\.com/, "Facebook Login, not instagram.com");
  const state = url.searchParams.get("state");
  assert.equal(meta.verifyOAuthState(state).ig, true);

  const doc = new MetaConnection({ key: SARA, instagramDisabled: true,
    whatsapp: { connected: true, phoneNumberId: "SARA_PN", encryptedToken: encryptToken("WA") } });
  doc.save = async () => doc;
  const keys = [];
  stub(MetaConnection, "findOne", (f) => (typeof f.key === "string" ? (keys.push(f.key), Promise.resolve(doc)) : chain(null)));
  stub(User, "findById", () => chain({ _id: "u1", workspace: SARA, role: "admin" }));
  metaOAuthGraph(`${SARA}_IG`);

  let redirect = null;
  await metaCtl.handleMetaOAuthCallback({ query: { code: "c", state } }, { redirect: (u) => (redirect = u) });
  assert.match(redirect, /\/integrations\/instagram\?connected=1$/);
  assert.deepEqual([...new Set(keys)], [SARA], "client's own workspace doc only");
  assert.equal(doc.instagramDisabled, false);
  assert.equal(doc.instagram.id, `${SARA}_IG`);
  assert.equal(doc.facebookPage.id, `${SARA}_PAGE`);
  assert.equal(doc.whatsapp.phoneNumberId, "SARA_PN", "WhatsApp untouched");

  r = res();
  await ctx.runWithWorkspace(SARA, () => metaCtl.getMetaStatus({}, r));
  assert.equal(r.body.data.instagramInbox.connected, true);
  assert.equal(r.body.data.instagramInbox.method, "facebook_page");
});

test("Instagram Connect with a Page lacking linked IG saves nothing and returns a clear error", async () => {
  const metaCtl = await import("../controllers/meta.controller.js");
  const state = meta.createOAuthState("u1", { ig: true });
  let saved = false;
  stub(MetaConnection, "findOne", (f) => (typeof f.key === "string" ? Promise.resolve({ key: SARA, save: async () => (saved = true) }) : chain(null)));
  stub(User, "findById", () => chain({ _id: "u1", workspace: SARA, role: "admin" }));
  metaOAuthGraph(null);
  let redirect = null;
  await metaCtl.handleMetaOAuthCallback({ query: { code: "c", state } }, { redirect: (u) => (redirect = u) });
  assert.match(redirect, /\/integrations\/instagram\?connected=0&message=.*Instagram\+Business/);
  assert.equal(saved, false);
});

test("Instagram connect never replaces the workspace's Messenger Page; cancel returns to Instagram", async () => {
  const metaCtl = await import("../controllers/meta.controller.js");
  const state = meta.createOAuthState("u1", { ig: true });
  let saved = false;
  stub(MetaConnection, "findOne", (f) => (typeof f.key === "string"
    ? Promise.resolve({ key: SARA, facebookPage: { id: "MESSENGER_PAGE", name: "Shop" }, save: async () => (saved = true) })
    : chain(null)));
  stub(User, "findById", () => chain({ _id: "u1", workspace: SARA, role: "admin" }));
  metaOAuthGraph(`${SARA}_IG`);
  let redirect = null;
  await metaCtl.handleMetaOAuthCallback({ query: { code: "c", state } }, { redirect: (u) => (redirect = u) });
  assert.match(redirect, /\/integrations\/instagram\?connected=0&message=Select\+your\+connected/);
  assert.equal(saved, false, "Messenger Page untouched");

  await metaCtl.handleMetaOAuthCallback({ query: { error: "access_denied", error_description: "Permissions error", state } }, { redirect: (u) => (redirect = u) });
  assert.match(redirect, /\/integrations\/instagram\?connected=0&message=Instagram\+connection\+was\+cancelled/);
});

test("mobile app flows (return=app) come back to the app link; website flows unchanged", async () => {
  const metaCtl = await import("../controllers/meta.controller.js");
  const APP = "mobileapplication://integrations?";
  let redirect = null;
  const go = (query) => metaCtl.handleMetaOAuthCallback({ query }, { redirect: (u) => (redirect = u) });

  // Facebook Login started in the app (Instagram via Page) → cancel lands in the app
  const appState = meta.createOAuthState("u1", { ig: true, app: true });
  await go({ error: "access_denied", state: appState });
  assert.ok(redirect.startsWith(APP), redirect);
  const q = new URL(redirect).searchParams;
  assert.equal(q.get("provider"), "instagram");
  assert.equal(q.get("connected"), "0");

  // Meta (WhatsApp/Messenger) page flow from the app
  await go({ error: "access_denied", state: meta.createOAuthState("u1", { app: true }) });
  assert.equal(new URL(redirect).searchParams.get("provider"), "meta");

  // Website state → website, and a forged app flag (wrong key) → website
  await go({ error: "access_denied", state: meta.createOAuthState("u1", { ig: true }) });
  assert.match(redirect, /\/integrations\/instagram\?connected=0/);
  const jwt = (await import("jsonwebtoken")).default;
  await go({ error: "access_denied", state: jwt.sign({ purpose: "meta_oauth", uid: "u1", app: true }, "other-secret") });
  assert.match(redirect, /^https?:\/\/[^?]+\/integrations\/meta\?connected=0/);

  // Direct Instagram Login callback (cancel) from the app
  await metaCtl.handleInstagramOAuthCallback({ query: { error: "access_denied", state: appState } }, { redirect: (u) => (redirect = u) });
  assert.ok(redirect.startsWith(APP));
  assert.equal(new URL(redirect).searchParams.get("provider"), "instagram");
});
