import MetaConnection, { metaKeyFor } from "../../models/MetaConnection.js";
import WhatsAppConversation from "../../models/WhatsAppConversation.js";
import WhatsAppMessage from "../../models/WhatsAppMessage.js";
import Lead from "../../models/Lead.js";
import User from "../../models/User.js";
import {
  activeUserScope,
  getDefaultWorkspaceId,
} from "../../utils/workspaceContext.js";
import { getMetaConfig, explainMetaError } from "./meta.service.js";
import { phoneMatcher } from "./whatsapp.service.js";
import {
  resolveInstagramLogin,
  resolveInstagramPage,
  sendInstagramLoginMessage,
  fetchInstagramProfile,
  fbGet,
} from "./instagramLogin.service.js";
import { decryptToken } from "./tokenVault.js";
import { SOCIAL_AUTO_REPLY } from "./autoReply.js";

/* =========================================================
   UNIFIED INBOX — Instagram DM + Facebook Messenger threads
   Stored in the existing WhatsAppConversation / WhatsAppMessage
   collections (channel field) so one inbox lists every channel.
   Sending uses the workspace's own Page token (Graph Send API).
========================================================= */

const THREAD_PREFIX = { instagram: "ig", messenger: "fb" };

export const logInstagramDiagnostic = (event, details) => {
  if (process.env.META_WEBHOOK_DIAGNOSTICS !== "true") return;
  console.info("[IG-AUTO-REPLY]", JSON.stringify({ event, ...details }));
};

export const sanitizeDiagnosticMessage = (message, redact = []) => {
  let safe = String(message || "Send failed");
  for (const value of redact) {
    if (value) safe = safe.split(String(value)).join("[redacted]");
  }
  return safe
    .replace(/\bBearer\s+\S+/gi, "Bearer [redacted]")
    .replace(/\b(?:EA|IG)[A-Za-z0-9._-]{16,}\b/gi, "[redacted]")
    .replace(/\b\d{10,}\b/g, "[id]")
    .replace(/[\w.+-]+@[\w-]+\.[\w.-]{2,}/g, "[email]")
    .slice(0, 240);
};

/* Workspace that connected this Instagram account / Facebook Page.
   `legacyDefault`: unknown ids fall back to the default workspace
   (pre-existing Instagram behaviour for Siva). */
export const workspaceForMetaAsset = async (field, assetId, { legacyDefault = false } = {}) => {
  const id = assetId ? String(assetId) : null;
  if (!id) return null;

  const fields = [].concat(field);
  const doc = await MetaConnection.findOne({ $or: fields.map((f) => ({ [f]: id })) })
    .select("key")
    .lean();

  if (!doc) {
    if (!legacyDefault) return null;
    // A tenant's disconnected account must never fall into Siva's workspace,
    // and nothing falls back once Siva has disconnected Instagram
    // Legacy fallback only while Siva has no stored IG id (env-token setup);
    // once Siva's own account is known, an unknown id is another client's
    const released = await MetaConnection.findOne({
      $or: [
        { key: { $ne: "default" }, releasedAssetIds: id },
        { key: "default", instagramDisabled: true },
        { key: "default", "instagram.id": { $nin: [null, ""] } },
        { key: "default", "instagramLogin.id": { $nin: [null, ""] } },
      ],
    }).select("_id").lean();
    return released ? null : getDefaultWorkspaceId();
  }
  return doc.key === "default" ? getDefaultWorkspaceId() : doc.key;
};

const attachmentPreview = (attachments = []) =>
  attachments.length ? `[${attachments[0].type || "attachment"}]` : "";

/* Records one inbound IG / Messenger message (runs inside the
   owning workspace context). Duplicate-safe on Meta's message id. */
export const recordSocialInbound = async ({
  channel,
  senderId,
  mid,
  text,
  attachments = [],
  sentAt,
  leadId = null,
}) => {
  const messageIdPresent = Boolean(mid);
  if (!senderId || (!text && !attachments.length)) {
    if (channel === "instagram") {
      logInstagramDiagnostic("auto_reply_eligibility", {
        direction: "inbound",
        messageIdPresent,
        eligible: false,
        skipReason: "empty_message",
      });
    }
    return { skipped: "empty" };
  }
  if (mid && (await WhatsAppMessage.exists({ messageId: mid }))) {
    if (channel === "instagram") {
      logInstagramDiagnostic("auto_reply_eligibility", {
        direction: "inbound",
        messageIdPresent,
        eligible: false,
        skipReason: "duplicate_message",
      });
    }
    return { skipped: "duplicate" };
  }

  const key = `${THREAD_PREFIX[channel]}:${senderId}`;
  let conversation = await WhatsAppConversation.findOne({ phoneNumber: key });

  if (!conversation) {
    // Real Instagram name/username when the workspace token allows it
    let profileName = `${channel === "instagram" ? "Instagram" : "Messenger"} user ${String(senderId).slice(-4)}`;
    if (channel === "instagram") {
      try {
        const login = await resolveInstagramLogin();
        const page = resolveInstagramPage(login.connection);
        const p = page
          ? await fbGet(senderId, page.token, { fields: "name,username" })
          : login.token && !login.connection.instagramLogin?.tokenInvalid
            ? await fetchInstagramProfile(login.token, senderId)
            : null;
        if (p) profileName = p.name || (p.username ? `@${p.username}` : profileName);
      } catch {
        /* profile is optional — keep the placeholder */
      }
    }

    try {
      conversation = await WhatsAppConversation.create({
        channel,
        phoneNumber: key,
        externalId: String(senderId),
        profileName,
        lead: leadId,
      });
    } catch (error) {
      // Concurrent delivery created it first (IGSID/PSID are app+asset scoped)
      if (error?.code !== 11000) throw error;
      conversation = await WhatsAppConversation.findOne({ phoneNumber: key });
      if (!conversation) throw error;
    }
  }

  if (leadId && !conversation.lead) conversation.lead = leadId;

  const timestamp = sentAt || new Date();
  const preview = text || attachmentPreview(attachments);

  try {
    await WhatsAppMessage.create({
      conversation: conversation._id,
      direction: "inbound",
      messageId: mid || null,
      from: String(senderId),
      type: attachments.length && !text ? attachments[0].type || "attachment" : "text",
      body: preview,
      timestamp,
      status: "delivered",
      meta: attachments.length ? { attachments } : null,
    });
  } catch (error) {
    if (error?.code === 11000) {
      if (channel === "instagram") {
        logInstagramDiagnostic("auto_reply_eligibility", {
          direction: "inbound",
          messageIdPresent,
          eligible: false,
          skipReason: "duplicate_message",
        });
      }
      return { skipped: "duplicate" };
    }
    throw error;
  }

  conversation.lastInboundAt = timestamp;
  conversation.lastMessageAt = timestamp;
  conversation.lastMessagePreview = preview.slice(0, 300);
  conversation.lastMessageDirection = "inbound";
  conversation.unreadCount = (conversation.unreadCount || 0) + 1;
  if (conversation.status === "Closed") conversation.status = "Open";
  await conversation.save();

  // Connection health is auxiliary; its failure must not block a reply after
  // the inbound message has already been persisted.
  try {
    await MetaConnection.updateOne(
      { key: metaKeyFor() },
      { $set: { [`${channel === "instagram" ? "instagram" : "facebookPage"}.lastInboundAt`]: timestamp } }
    );
  } catch (error) {
    if (channel === "instagram") {
      console.error(
        "[IG-WEBHOOK] health update failed:",
        sanitizeDiagnosticMessage(error.message)
      );
    } else {
      throw error;
    }
  }

  const autoReplyEligible = Boolean(mid) && (channel === "instagram" || channel === "messenger");
  if (channel === "instagram") {
    logInstagramDiagnostic("auto_reply_eligibility", {
      direction: "inbound",
      messageIdPresent,
      eligible: autoReplyEligible,
      skipReason: autoReplyEligible ? null : "missing_message_id",
    });
  }

  if (autoReplyEligible) {
    try {
      await sendSocialMessage({
        conversation,
        text: SOCIAL_AUTO_REPLY,
        diagnosticRedactions: channel === "instagram" ? [text] : [],
      });
    } catch (error) {
      if (channel === "instagram") {
        const diagnostics = {
          channel,
          httpStatus: error.providerStatus || null,
          metaErrorCode: error.metaErrorCode || error.code || null,
          metaErrorType: error.metaErrorType || null,
          metaErrorSubcode: error.metaErrorSubcode || null,
          error: sanitizeDiagnosticMessage(error.message, [senderId, text]),
        };
        logInstagramDiagnostic("send_failed", diagnostics);
        console.error("[IG-AUTO-REPLY] send failed", JSON.stringify(diagnostics));
      } else {
        console.error(`${channel} auto-reply failed:`, error.message);
      }
    }
  }

  return { conversationId: conversation._id };
};

/* Outbound IG / Messenger text — POST /{page-id}/messages with the
   workspace's Page token (pages_messaging / instagram_manage_messages).
   Meta's 24-hour standard messaging window is enforced. */
export const sendSocialMessage = async ({ conversation, text, user, diagnosticRedactions = [] }) => {
  const clean = String(text || "").trim();
  if (!clean) {
    const error = new Error("Message text is required (attachments are WhatsApp-only)");
    error.status = 400;
    throw error;
  }

  if (!conversation.isWindowOpen()) {
    const error = new Error("24-hour messaging window expired. Meta only allows replies within 24h of the customer's last message.");
    error.status = 409;
    error.code = "WINDOW_EXPIRED";
    throw error;
  }

  // Instagram: the Facebook-Page connection (verified, Siva's) goes through
  // the Page Send API below; otherwise use the Instagram-Login token.
  const igLogin = conversation.channel === "instagram" ? await resolveInstagramLogin() : null;
  const mappedPage = igLogin ? resolveInstagramPage(igLogin.connection) : null;
  const usableInstagramLogin = Boolean(
    igLogin?.token && !igLogin.connection.instagramLogin?.tokenInvalid
  );
  if (conversation.channel === "instagram") {
    const scopes = igLogin?.connection?.scopes || [];
    logInstagramDiagnostic("account_mapping", {
      pageAccountMapped: Boolean(mappedPage?.igId),
      pageIdPresent: Boolean(mappedPage?.pageId),
      pageTokenAvailable: Boolean(mappedPage?.token),
      pageMessagingPermission: scopes.length
        ? scopes.includes("instagram_manage_messages") ? "granted" : "missing"
        : "unknown",
      instagramLoginTokenAvailable: usableInstagramLogin,
      selectedPath: usableInstagramLogin && !mappedPage
        ? "instagram_login"
        : mappedPage
          ? "facebook_page"
          : "unavailable",
      recipientIdPresent: Boolean(conversation.externalId),
    });
  }
  if (usableInstagramLogin && !mappedPage) {
    return sendViaInstagramLogin({
      conversation,
      text: clean,
      user,
      token: igLogin.token,
      diagnosticRedactions,
    });
  }

  const connection = await MetaConnection.getSingleton();
  const pageId = connection.facebookPage?.id;
  const pageToken = connection.facebookPage?.encryptedToken
    ? decryptToken(connection.facebookPage.encryptedToken)
    : null;

  // Instagram via the Page only while the Page-linked IG is connected —
  // a Messenger-only Page must not reply to Instagram threads
  const igUnavailable = conversation.channel === "instagram" && !resolveInstagramPage(connection);

  if (!pageId || !pageToken || igUnavailable) {
    const error = new Error(
      conversation.channel === "instagram"
        ? "Connect this workspace's Instagram account (Instagram Inbox → Connect) to reply"
        : "Connect Meta (Facebook Page) for this workspace to reply"
    );
    error.status = 400;
    throw error;
  }

  const record = await WhatsAppMessage.create({
    conversation: conversation._id,
    direction: "outbound",
    to: conversation.externalId,
    type: "text",
    body: clean,
    timestamp: new Date(),
    status: "pending",
    sentBy: user?._id || null,
  });

  let res;
  let data;
  try {
    const { apiVersion } = getMetaConfig();
    res = await fetch(`https://graph.facebook.com/${apiVersion}/${pageId}/messages`, {
      method: "POST",
      headers: { Authorization: `Bearer ${pageToken}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        recipient: { id: conversation.externalId },
        messaging_type: "RESPONSE",
        message: { text: clean },
      }),
    });
    data = await res.json().catch(() => null);

    if (!res.ok || data?.error) {
      const metaError = data?.error || null;
      const error = new Error(explainMetaError(metaError, `Meta Send API failed (${res.status})`));
      error.status = 400;
      error.providerStatus = res.status;
      error.metaErrorCode = metaError?.code || null;
      error.metaErrorType = metaError?.type || null;
      error.metaErrorSubcode = metaError?.error_subcode || null;
      throw error;
    }
  } catch (error) {
    record.status = "failed";
    record.error = {
      code: error.metaErrorCode ? String(error.metaErrorCode) : null,
      title: "Send failed",
      message: error.message,
    };
    await record.save();
    if (conversation.channel === "instagram") {
      logInstagramDiagnostic("send_failed", {
        channel: "instagram",
        path: "facebook_page",
        httpStatus: error.providerStatus || null,
        metaErrorCode: error.metaErrorCode || null,
        metaErrorType: error.metaErrorType || null,
        metaErrorSubcode: error.metaErrorSubcode || null,
        apiVersion: getMetaConfig().apiVersion,
        error: sanitizeDiagnosticMessage(error.message, [
          pageId,
          conversation.externalId,
          clean,
          ...diagnosticRedactions,
        ]),
      });
    }
    throw error;
  }

  record.messageId = data?.message_id || null;
  record.status = "sent";
  await record.save();
  if (conversation.channel === "instagram") {
    logInstagramDiagnostic("send_succeeded", {
      path: "facebook_page",
      apiVersion: getMetaConfig().apiVersion,
      httpStatus: res.status,
      messageIdPresent: Boolean(data?.message_id),
    });
  }

  const now = new Date();
  conversation.lastOutboundAt = now;
  conversation.lastMessageAt = now;
  conversation.lastMessagePreview = clean.slice(0, 300);
  conversation.lastMessageDirection = "outbound";
  await conversation.save();

  return record;
};

const touchOutbound = async (conversation, text) => {
  const now = new Date();
  conversation.lastOutboundAt = now;
  conversation.lastMessageAt = now;
  conversation.lastMessagePreview = text.slice(0, 300);
  conversation.lastMessageDirection = "outbound";
  await conversation.save();
};

const sendViaInstagramLogin = async ({ conversation, text, user, token, diagnosticRedactions = [] }) => {
  const record = await WhatsAppMessage.create({
    conversation: conversation._id,
    direction: "outbound",
    to: conversation.externalId,
    type: "text",
    body: text,
    timestamp: new Date(),
    status: "pending",
    sentBy: user?._id || null,
  });

  try {
    const { data, status: httpStatus } = await sendInstagramLoginMessage(token, conversation.externalId, text);
    record.messageId = data?.message_id || null;
    record.status = "sent";
    await record.save();
    logInstagramDiagnostic("send_succeeded", {
      path: "instagram_login",
      apiVersion: getMetaConfig().apiVersion,
      httpStatus,
      messageIdPresent: Boolean(data?.message_id),
    });
  } catch (error) {
    record.status = "failed";
    record.error = { code: error.code ? String(error.code) : null, title: "Send failed", message: error.message };
    await record.save();
    if (Number(error.code) === 190) {
      await MetaConnection.updateOne(
        { key: metaKeyFor() },
        { $set: { "instagramLogin.tokenInvalid": true, "instagramLogin.lastError": error.message } }
      );
    }
    logInstagramDiagnostic("send_failed", {
      channel: "instagram",
      path: "instagram_login",
      httpStatus: error.providerStatus || null,
      metaErrorCode: error.code || null,
      metaErrorType: error.metaErrorType || null,
      metaErrorSubcode: error.metaErrorSubcode || null,
      apiVersion: getMetaConfig().apiVersion,
      error: sanitizeDiagnosticMessage(error.message, [
        conversation.externalId,
        text,
        ...diagnosticRedactions,
      ]),
    });
    throw error;
  }

  await touchOutbound(conversation, text);
  return record;
};

/* =========================================================
   ONE-CLICK CONVERT TO LEAD (existing Lead model, never duplicates)
========================================================= */
const LEAD_SOURCE = { whatsapp: "WhatsApp", instagram: "Instagram", messenger: "Facebook" };

export const convertConversationToLead = async ({ conversation, user, name }) => {
  if (conversation.lead) {
    return { lead: conversation.lead, created: false };
  }

  const channel = conversation.channel || "whatsapp";

  // Link an existing lead for the same customer instead of duplicating
  const match =
    channel === "instagram" && conversation.externalId
      ? { instagramSenderId: conversation.externalId }
      : channel === "whatsapp" && phoneMatcher(conversation.phoneNumber)
        ? { phone: phoneMatcher(conversation.phoneNumber) }
        : null;
  const existing = match ? await Lead.findOne(match).select("_id").lean() : null;

  if (existing) {
    conversation.lead = existing._id;
    await conversation.save();
    return { lead: existing._id, created: false };
  }

  const owner =
    (user?._id && (await User.findOne({ ...activeUserScope(), _id: user._id }).select("_id name").lean())) ||
    (await User.findOne({ ...activeUserScope(), role: "admin", isActive: { $ne: false } })
      .select("_id name")
      .lean());

  if (!owner) {
    const error = new Error("No lead owner found in this workspace");
    error.status = 400;
    throw error;
  }

  const lead = await Lead.create({
    name: String(name || conversation.profileName || conversation.phoneNumber).slice(0, 120),
    phone: channel === "whatsapp" ? conversation.phoneNumber : "",
    source: LEAD_SOURCE[channel],
    message: conversation.lastMessagePreview || "",
    status: "New",
    statusHistory: [{ status: "New", changedBy: owner._id, changedAt: new Date() }],
    owner: owner._id,
    assignedTo: owner.name || "",
    ...(channel === "instagram" ? { instagramSenderId: conversation.externalId } : {}),
    lastContactedAt: conversation.lastMessageAt || new Date(),
  });

  conversation.lead = lead._id;
  await conversation.save();

  return { lead: lead._id, created: true };
};
