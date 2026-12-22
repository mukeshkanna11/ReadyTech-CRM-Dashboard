import { motion as Motion, useReducedMotion } from "framer-motion";
import {
  Activity,
  Check,
  CheckCheck,
  Cloud,
  Inbox,
  LockKeyhole,
  Mail,
  MessageCircle,
  Package,
  Send,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
} from "lucide-react";
import {
  FaFacebookF,
  FaInstagram,
  FaShopify,
  FaWhatsapp,
} from "react-icons/fa";
import "./IntegrationExperience.css";

const EXPERIENCES = {
  meta: {
    eyebrow: "READYTECH · META BUSINESS",
    title: "Bring your Meta channels together.",
    description:
      "Connect your Meta business assets once, then review Page, Instagram and messaging setup from one workspace.",
    highlights: ["Facebook Page status", "Business messaging setup", "DM webhook readiness"],
    capabilities: [
      ["Connected assets", "Review the Facebook Page and Instagram account reported by Meta."],
      ["Messaging channels", "Configure WhatsApp Business and supported Messenger or Instagram DM webhooks."],
      ["Verified setup", "Use the server-reported checklist to see which setup steps need attention."],
    ],
    steps: [
      "Authorize ReadyTech with your Meta account.",
      "Review the linked Page and channel permissions.",
      "Check the server-verified setup status below.",
    ],
    security:
      "Meta access tokens stay encrypted on the server and are never exposed in the browser.",
  },
  whatsapp: {
    eyebrow: "READYTECH · WHATSAPP BUSINESS",
    title: "Keep business conversations moving.",
    description:
      "Connect a WhatsApp Business number and work with its conversations in the ReadyTech unified inbox.",
    highlights: ["Business number connection", "Unified inbox conversations", "Message delivery indicators"],
    capabilities: [
      ["Number management", "Connect, verify, change or reconnect a WhatsApp Business number."],
      ["Conversation workflow", "Read and reply to WhatsApp conversations from the existing inbox."],
      ["Message status", "View sent, delivered, read and failed indicators when provided."],
    ],
    steps: [
      "Connect or select a business number using the available signup flow.",
      "Use Test Connection when a number is configured.",
      "Open conversations in the WhatsApp Inbox below.",
    ],
    security:
      "Embedded Signup exchanges a short-lived authorization code; long-lived credentials remain server-side.",
  },
  instagram: {
    eyebrow: "READYTECH · INSTAGRAM",
    title: "Bring Instagram DMs into your workflow.",
    description:
      "Connect the supported Instagram account flow and manage confirmed Direct conversations from the inbox.",
    highlights: ["Instagram Business connection", "Direct message inbox", "Webhook status visibility"],
    capabilities: [
      ["Supported account paths", "Connect through a linked Facebook Page or the available Instagram login flow."],
      ["DM management", "Review and reply to Instagram conversations in the shared inbox."],
      ["Webhook readiness", "See subscription status only when the connection can verify it."],
    ],
    steps: [
      "Connect or reconnect using the account flow shown below.",
      "Check the server-confirmed account and webhook status.",
      "Open Instagram DMs in the inbox when connected.",
    ],
    security:
      "Connection and webhook states shown here are read from the workspace integration status.",
  },
  email: {
    eyebrow: "READYTECH · EMAIL",
    title: "Your work email, connected to CRM.",
    description:
      "Connect supported mailboxes to send, manage drafts and link conversations with CRM and ERP records.",
    highlights: ["Gmail · Microsoft 365 · Zoho", "Custom SMTP / IMAP", "Permission-based inbox sync"],
    capabilities: [
      ["Provider choice", "Use Gmail, Outlook / Microsoft 365, Zoho Mail or a custom-domain mailbox."],
      ["Send and organize", "Compose, save drafts and manage sent mail and conversations from ReadyTech."],
      ["Inbox synchronization", "Enable supported read access or configure IMAP to bring eligible mail into the inbox."],
    ],
    steps: [
      "Enter an email address to detect a provider, or choose one directly.",
      "Authorize the mailbox or configure its SMTP settings.",
      "Review inbox access and synchronization status above.",
    ],
    security:
      "Mailbox credentials are verified and encrypted on the server; they are not shown in the browser.",
  },
  shopify: {
    eyebrow: "READYTECH · SHOPIFY",
    title: "Connect your store to your operations.",
    description:
      "Link a Shopify store to bring its orders and products into ReadyTech CRM + ERP and keep stock aligned.",
    highlights: ["Secure Shopify approval", "Orders imported as drafts", "Inventory synchronization"],
    capabilities: [
      ["Store connection", "Authorize ReadyTech through Shopify or connect with your myshopify.com domain."],
      ["Order visibility", "Review imported orders and their ERP sales-order status."],
      ["Stock alignment", "Use the existing inventory integration to keep Shopify stock in step with your warehouse."],
    ],
    steps: [
      "Install the ReadyTech app or enter your Shopify store domain.",
      "Approve access in Shopify and confirm the workspace link if prompted.",
      "Review inventory and imported order details below.",
    ],
    security:
      "Shopify approval does not share your Shopify password; access keys are stored encrypted.",
  },
};

const floatingMotion = (reduceMotion, delay = 0, distance = 8) =>
  reduceMotion
    ? {}
    : {
        animate: { y: [0, -distance, 0], rotate: [0, 1, 0] },
        transition: {
          duration: 6 + delay * 0.35,
          delay,
          repeat: Infinity,
          ease: "easeInOut",
        },
      };

function MetaVisual({ reduceMotion }) {
  return (
    <div className="integration-visual integration-visual--meta" aria-hidden="true">
      <svg className="integration-visual__wires" viewBox="0 0 400 240" fill="none">
        <path d="M75 110 192 55 317 115M75 110l115 83 127-78" />
        <circle cx="192" cy="55" r="3" />
        <circle cx="190" cy="193" r="3" />
      </svg>
      <Motion.div className="integration-visual__brand integration-visual__brand--facebook" {...floatingMotion(reduceMotion, 0.2)}>
        <FaFacebookF />
      </Motion.div>
      <Motion.div className="integration-visual__brand integration-visual__brand--instagram" {...floatingMotion(reduceMotion, 0.8, 6)}>
        <FaInstagram />
      </Motion.div>
      <Motion.div className="integration-visual__brand integration-visual__brand--whatsapp" {...floatingMotion(reduceMotion, 1.1, 7)}>
        <FaWhatsapp />
      </Motion.div>
      <div className="integration-visual__signal">
        <Activity size={15} />
        <span>Meta business channels</span>
      </div>
      <span className="integration-visual__caption">One workspace · channel overview</span>
    </div>
  );
}

function WhatsAppVisual({ reduceMotion }) {
  return (
    <div className="integration-visual integration-visual--whatsapp" aria-hidden="true">
      <div className="integration-visual__chat-glow" />
      <Motion.div className="integration-visual__chat integration-visual__chat--main" {...floatingMotion(reduceMotion, 0.1, 5)}>
        <div className="integration-visual__chat-heading"><FaWhatsapp /> WhatsApp Business</div>
        <div className="integration-visual__bubble integration-visual__bubble--incoming"><span /><span /></div>
        <div className="integration-visual__bubble integration-visual__bubble--outgoing"><span /><span /><CheckCheck size={13} /></div>
        <div className="integration-visual__chat-foot"><span /><span /><span /></div>
      </Motion.div>
      <Motion.div className="integration-visual__delivery" {...floatingMotion(reduceMotion, 0.8, 7)}>
        <CheckCheck size={15} />
        <span>Delivery receipts</span>
      </Motion.div>
      <span className="integration-visual__caption">Illustration · conversations in the unified inbox</span>
    </div>
  );
}

function InstagramVisual({ reduceMotion }) {
  return (
    <div className="integration-visual integration-visual--instagram" aria-hidden="true">
      <div className="integration-visual__insta-orbit" />
      <Motion.div className="integration-visual__insta-card" {...floatingMotion(reduceMotion, 0.2, 5)}>
        <div className="integration-visual__insta-mark"><FaInstagram /></div>
        <div className="integration-visual__insta-lines"><span /><span /><span /></div>
        <div className="integration-visual__insta-message"><MessageCircle size={15} /> Direct conversation</div>
      </Motion.div>
      <Motion.div className="integration-visual__insta-note" {...floatingMotion(reduceMotion, 1, 7)}>
        <Activity size={14} /> Webhook readiness
      </Motion.div>
      <span className="integration-visual__caption">Instagram Direct · ReadyTech inbox</span>
    </div>
  );
}

function EmailVisual({ reduceMotion }) {
  return (
    <div className="integration-visual integration-visual--email" aria-hidden="true">
      <svg className="integration-visual__mail-flow" viewBox="0 0 400 240" fill="none">
        <path d="M45 120h92c18 0 23-38 44-38h65c23 0 23 43 48 43h65" />
        <circle cx="45" cy="120" r="4" />
        <circle cx="359" cy="125" r="4" />
      </svg>
      <Motion.div className="integration-visual__mail-card" {...floatingMotion(reduceMotion, 0.15, 5)}>
        <div className="integration-visual__mail-top"><Inbox size={16} /> Mail workspace <span /></div>
        <div className="integration-visual__envelope"><Mail size={38} /><span /></div>
        <div className="integration-visual__mail-tags"><span>SMTP</span><span>IMAP</span><span>OAuth</span></div>
      </Motion.div>
      <Motion.div className="integration-visual__mail-chip integration-visual__mail-chip--send" {...floatingMotion(reduceMotion, 0.8, 7)}>
        <Send size={14} /> Send
      </Motion.div>
      <Motion.div className="integration-visual__mail-chip integration-visual__mail-chip--sync" {...floatingMotion(reduceMotion, 1.2, 6)}>
        <Activity size={14} /> Inbox sync flow
      </Motion.div>
      <span className="integration-visual__caption">Messages move through your configured mailbox</span>
    </div>
  );
}

function ShopifyVisual({ reduceMotion }) {
  return (
    <div className="integration-visual integration-visual--shopify" aria-hidden="true">
      <div className="integration-visual__shop-grid" />
      <Motion.div className="integration-visual__store-card" {...floatingMotion(reduceMotion, 0.2, 5)}>
        <div className="integration-visual__store-mark"><FaShopify /></div>
        <div><span className="integration-visual__store-title">Store connection</span><span className="integration-visual__store-subtitle">Orders · products · stock</span></div>
        <ShoppingBag size={18} />
      </Motion.div>
      <Motion.div className="integration-visual__package integration-visual__package--one" {...floatingMotion(reduceMotion, 0.7, 7)}>
        <Package size={23} />
      </Motion.div>
      <Motion.div className="integration-visual__package integration-visual__package--two" {...floatingMotion(reduceMotion, 1.1, 6)}>
        <Cloud size={21} />
      </Motion.div>
      <div className="integration-visual__sync-link"><span /><span /><span /></div>
      <span className="integration-visual__caption">Store data connected to CRM + ERP</span>
    </div>
  );
}

const VISUALS = {
  meta: MetaVisual,
  whatsapp: WhatsAppVisual,
  instagram: InstagramVisual,
  email: EmailVisual,
  shopify: ShopifyVisual,
};

export default function IntegrationExperience({
  provider,
  connection,
  statusSlot,
  statusDetail,
  actions,
}) {
  const reduceMotion = useReducedMotion();
  const experience = EXPERIENCES[provider];
  const Visual = VISUALS[provider];

  if (!experience || !Visual) return null;

  return (
    <section className={`integration-experience integration-experience--${provider}`} aria-labelledby={`integration-${provider}-title`}>
      <div className="integration-experience__backdrop" aria-hidden="true" />
      <div className="integration-experience__main">
        <div className="integration-experience__copy">
          <p className="integration-experience__eyebrow"><span />{experience.eyebrow}</p>
          <h1 id={`integration-${provider}-title`}>{experience.title}</h1>
          <p className="integration-experience__description">{experience.description}</p>
          {(connection || statusSlot || statusDetail) && (
            <div className="integration-experience__status-row">
              {connection && (
                <span className="integration-experience__status" data-tone={connection.tone || "neutral"}>
                  <span />
                  {connection.label}
                </span>
              )}
              {statusSlot}
              {statusDetail && <span className="integration-experience__status-detail">{statusDetail}</span>}
            </div>
          )}
          {actions && <div className="integration-experience__actions">{actions}</div>}
          <div className="integration-experience__highlights">
            {experience.highlights.map((highlight) => (
              <span key={highlight}><Check size={13} />{highlight}</span>
            ))}
          </div>
        </div>
        <Visual reduceMotion={reduceMotion} />
      </div>

      <div className="integration-experience__details">
        <div className="integration-experience__detail-group">
          <div className="integration-experience__section-heading">
            <span className="integration-experience__section-icon"><Sparkles size={15} /></span>
            <div><h2>Built for your workflow</h2><p>Capabilities available through this integration</p></div>
          </div>
          <div className="integration-experience__capabilities">
            {experience.capabilities.map(([title, description]) => (
              <article key={title}>
                <Check size={14} />
                <div><h3>{title}</h3><p>{description}</p></div>
              </article>
            ))}
          </div>
        </div>
        <div className="integration-experience__detail-group integration-experience__guide">
          <div className="integration-experience__section-heading">
            <span className="integration-experience__section-icon"><ShieldCheck size={15} /></span>
            <div><h2>Connection guide</h2><p>What to expect during setup</p></div>
          </div>
          <ol>
            {experience.steps.map((step, index) => (
              <li key={step}><span>{index + 1}</span><p>{step}</p></li>
            ))}
          </ol>
          <p className="integration-experience__security"><LockKeyhole size={13} />{experience.security}</p>
        </div>
      </div>
    </section>
  );
}
