import API from '@/services/api';

/**
 * RTS Assistant — mobile port of the website's RTS AI
 * (Frontend/src/components/rtsAsk.js + rtsCommands.js).
 *
 *  - Page commands ("go to invoices", "leads ku po", "இன்வாய்ஸ் திற") are parsed
 *    on-device and open the matching app screen.
 *  - Everything else goes to POST /rts/command { text, tzOffset } — the existing
 *    rule-based, read-only endpoint (no Claude). It runs inside this login's
 *    workspace and honours role permissions server-side.
 *  - Mobile NEVER calls /ai/help or any Claude/Anthropic API: an unhandled
 *    command shows the server's "unsupported" reply (or a local one). Nothing
 *    is fabricated — figures only come from the endpoint's cards.
 */

export interface RtsCard {
  type?: string;
  metric?: string;
  period?: string;
  entity?: string;
  query?: string;
  status?: string;
  count?: number;
  summary?: Record<string, unknown>;
  breakdown?: Record<string, Record<string, unknown>>;
  records?: Record<string, unknown>[];
  note?: string;
}

export interface RtsAction {
  type: string;
  path: string; // already mapped to a mobile route
  label: string;
}

export interface RtsMessage {
  role: 'user' | 'assistant';
  text: string;
  cards?: RtsCard[];
  actions?: RtsAction[];
  error?: boolean;
}

export const isTamil = (s?: string) => /[஀-௿]/.test(s || '');

export const unsupportedText = (question: string) =>
  isTamil(question)
    ? 'மன்னிக்கவும், இந்தக் கட்டளையை இப்போது செய்ய முடியாது. "இன்று விற்பனை எவ்வளவு" அல்லது "இன்வாய்ஸ் திற" போல கேளுங்கள்.'
    : 'Sorry, I can\'t handle that command right now. Try "today\'s sales", "how many leads this month", "find invoice INV-001" or "go to invoices".';

const notInAppText = (name: string, question: string) =>
  isTamil(question) ? `${name} இந்த ஆப்பில் இல்லை — இணையதளத்தில் திறக்கவும்.` : `${name} isn't available in the mobile app yet — open it on the website.`;

/* ---------- website path → mobile route (null = not in the app) ---------- */
const WEB_TO_APP: Record<string, string | null> = {
  '/dashboard': '/dashboard',
  '/leads': '/leads',
  '/clients': '/clients',
  '/products': '/products',
  '/users': '/users',
  '/auditlogs': '/administration/audit-logs',
  '/automations': null, // mobile automations are per module (Menu → CRM Automations)
  '/automations/create': null,
  '/automations/templates': null,
  '/invoices': '/invoices',
  '/invoices/create': '/invoice/create',
  '/invoices/analytics': '/invoice/analytics',
  '/salesforce': '/salesforce',
  '/salesforce/dashboard': '/salesforce/dashboard',
  '/salesforce/leads': '/leads',
  '/salesforce/opportunities': '/opportunities',
  '/salesforce/activities': '/salesforce/activities',
  '/stocks/products': '/products',
  '/stocks/warehouses': '/warehouses',
  '/stocks/vendors': '/vendors',
  '/stocks/purchase-orders': '/purchase-orders',
  '/stocks/sales-orders': '/sales-orders',
  '/stocks/inventory': '/inventory',
  '/stocks/stock-adjustment': '/stock-adjustment',
  '/stocks/warehouse-transfer': '/warehouse-transfer',
  '/hr': null,
  '/ai/content-generator': '/ai',
  '/ai/seo-tool': '/ai',
  '/ai/email-generator': '/ai',
  '/ai/customer-communication': '/ai',
  '/ai/sales-recommendations': '/ai',
  '/integrations/meta': '/integrations/meta',
  '/integrations/whatsapp': '/whatsapp',
  '/integrations/instagram': '/integrations/instagram',
  '/integrations/email': '/integrations/email',
  '/integrations/shopify': '/integrations/shopify',
  '/settings': null,
  '/notifications': '/notifications',
  '/profile': '/profile',
  '/contact': '/contact-us',
};

/** Maps a website path from the backend (e.g. "/invoices/<id>?q=…") to an app route, or null. */
export function toAppRoute(webPath: string): string | null {
  const path = String(webPath || '').split('?')[0].replace(/\/+$/, '') || '/';
  const invoice = path.match(/^\/invoices\/([a-f0-9]{24})$/i);
  if (invoice) return `/invoice/${invoice[1]}`;
  return WEB_TO_APP[path] ?? null;
}

/* ---------- on-device page commands (same vocabulary as the website) ---------- */
const PAGES: { path: string; name: string; aliases: string[] }[] = [
  { path: '/dashboard', name: 'Dashboard', aliases: ['dashboard', 'home', 'home page', 'டாஷ்போர்டு', 'முகப்பு'] },
  { path: '/leads', name: 'Leads', aliases: ['lead', 'leads', 'லீட்', 'லீட்ஸ்'] },
  { path: '/clients', name: 'Clients', aliases: ['client', 'clients', 'customer', 'customers', 'கஸ்டமர்', 'கஸ்டமர்ஸ்', 'வாடிக்கையாளர்', 'வாடிக்கையாளர்கள்'] },
  { path: '/products', name: 'Products', aliases: ['crm product', 'crm products', 'products', 'product'] },
  { path: '/users', name: 'Users', aliases: ['user', 'users', 'யூசர்', 'யூசர்ஸ்'] },
  { path: '/auditlogs', name: 'Audit Logs', aliases: ['audit', 'audit log', 'audit logs'] },
  { path: '/automations', name: 'Automations', aliases: ['automation', 'automations'] },
  { path: '/automations/create', name: 'Create Automation', aliases: ['create automation', 'new automation'] },
  { path: '/automations/templates', name: 'Automation Templates', aliases: ['automation template', 'automation templates', 'templates'] },
  { path: '/invoices', name: 'Invoices', aliases: ['invoice', 'invoices', 'bill', 'bills', 'இன்வாய்ஸ்', 'பில்'] },
  { path: '/invoices/create', name: 'Create Invoice', aliases: ['create invoice', 'new invoice', 'add invoice'] },
  { path: '/invoices/analytics', name: 'Invoice Analytics', aliases: ['invoice analytics', 'analytics', 'sales report', 'sales reports', 'revenue report', 'reports', 'report'] },
  { path: '/salesforce', name: 'Salesforce', aliases: ['salesforce', 'sales force'] },
  { path: '/salesforce/dashboard', name: 'Salesforce Dashboard', aliases: ['salesforce dashboard', 'sales dashboard'] },
  { path: '/salesforce/leads', name: 'Salesforce Leads', aliases: ['salesforce leads'] },
  { path: '/salesforce/opportunities', name: 'Opportunities', aliases: ['opportunity', 'opportunities', 'deals', 'pipeline'] },
  { path: '/salesforce/activities', name: 'Activities', aliases: ['activity', 'activities', 'tasks', 'follow up', 'follow ups', 'followups'] },
  { path: '/stocks/products', name: 'Stock Products', aliases: ['stock product', 'stock products', 'erp products', 'items'] },
  { path: '/stocks/warehouses', name: 'Warehouses', aliases: ['warehouse', 'warehouses', 'godown', 'கிடங்கு'] },
  { path: '/stocks/vendors', name: 'Vendors', aliases: ['vendor', 'vendors', 'supplier', 'suppliers'] },
  { path: '/stocks/purchase-orders', name: 'Purchase Orders', aliases: ['purchase order', 'purchase orders', 'purchase', 'purchases'] },
  { path: '/stocks/sales-orders', name: 'Sales Orders', aliases: ['sales order', 'sales orders', 'orders', 'order', 'sales'] },
  { path: '/stocks/inventory', name: 'Inventory', aliases: ['inventory', 'stock', 'stocks', 'ஸ்டாக்', 'இருப்பு'] },
  { path: '/stocks/stock-adjustment', name: 'Stock Adjustment', aliases: ['stock adjustment', 'adjustment', 'adjust stock'] },
  { path: '/stocks/warehouse-transfer', name: 'Warehouse Transfer', aliases: ['warehouse transfer', 'stock transfer', 'transfer'] },
  { path: '/hr', name: 'Human Resources', aliases: ['hr', 'human resource', 'human resources', 'employee', 'employees', 'attendance', 'leave', 'payroll', 'payslip', 'ஊழியர்', 'ஊழியர்கள்'] },
  { path: '/ai/content-generator', name: 'AI Content Generator', aliases: ['content generator', 'ai content'] },
  { path: '/ai/seo-tool', name: 'AI SEO Tool', aliases: ['seo', 'seo tool'] },
  { path: '/ai/email-generator', name: 'AI Email Generator', aliases: ['email generator', 'ai email'] },
  { path: '/ai/customer-communication', name: 'AI Customer Communication', aliases: ['customer communication'] },
  { path: '/ai/sales-recommendations', name: 'AI Sales Recommendations', aliases: ['sales recommendation', 'sales recommendations'] },
  { path: '/integrations/meta', name: 'Meta Integration', aliases: ['meta', 'facebook', 'meta integration'] },
  { path: '/integrations/whatsapp', name: 'WhatsApp Inbox', aliases: ['whatsapp', 'whats app', 'வாட்ஸ்அப்'] },
  { path: '/integrations/instagram', name: 'Instagram Inbox', aliases: ['instagram', 'insta'] },
  { path: '/integrations/email', name: 'Email Integration', aliases: ['email integration', 'email', 'mail', 'mailbox'] },
  { path: '/integrations/shopify', name: 'Shopify Integration', aliases: ['shopify'] },
  { path: '/settings', name: 'Settings', aliases: ['settings', 'setting', 'ai settings', 'செட்டிங்ஸ்'] },
  { path: '/notifications', name: 'Notifications', aliases: ['notification', 'notifications'] },
  { path: '/profile', name: 'Profile', aliases: ['profile', 'my profile', 'account'] },
  { path: '/contact', name: 'Contact', aliases: ['contact', 'contact us'] },
];

const VERBS = [
  'go to', 'goto', 'go', 'open up', 'open', 'navigate to', 'navigate', 'take me to', 'take me', 'switch to',
  'launch', 'bring up', 'show me the', 'show the', 'ku po', 'ku poo', 'ku polam', 'kku po', 'po', 'poo',
  'open pannu', 'open panu', 'open pannunga', 'thira', 'thiravu', 'kaatu', 'kattu',
  'திற', 'திறக்க', 'திறந்து', 'போ', 'போங்க', 'செல்', 'காட்டு',
];
const FILLER = ['the', 'a', 'my', 'page', 'screen', 'module', 'section', 'tab', 'please', 'pls', 'now', 'to', 'me', 'ku', 'kku', 'ah', 'va', 'பக்கம்', 'பக்கத்துக்கு', 'பக்கத்தை', 'பக்கத்து', 'க்கு', 'கு', 'ஐ'];
const QUESTION = /\b(how|why|what|when|which|steps?|explain|evlo|ethana|eppadi|epdi|enna)\b|\?|எப்படி|என்ன|எத்தனை|எவ்வளவு/i;
// Optional "Hey RTS" prefix (the app uses tap-to-talk, but people still say it)
const WAKE = /^\s*(?:(?:hey|hay|hi|hello|ok|okay)[\s,.!-]*(?:r[\s.]*t[\s.'’]*s|arts|artists?|rds)|(?:ஹே|ஹேய்|ஏய்|ஹாய்)[\s,.!-]*(?:ஆர்[\s.]*டி[\s.]*எஸ்|ஆர்டிஎஸ்|r[\s.]*t[\s.]*s))(?![a-z஀-௿])[\s,.!?:;-]*/i;

export const stripWake = (text: string) => String(text || '').replace(WAKE, '').trim();

const isLatin = (s: string) => /^[\x20-\x7e]+$/.test(s);
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const term = (s: string) => (isLatin(s) ? new RegExp(`(^|[^a-z0-9])${esc(s)}(?=$|[^a-z0-9])`, 'i') : new RegExp(esc(s)));
const strip = (text: string, list: string[]) => list.reduce((t, w) => t.replace(term(w), ' '), text);
const byLength = (list: string[]) => [...list].sort((a, b) => b.length - a.length);
const FILLER_SORTED = byLength(FILLER);
const VERBS_SORTED = byLength(VERBS);
const ALIASES = PAGES.flatMap((p) => p.aliases.map((a) => ({ alias: a, page: p }))).sort((a, b) => b.alias.length - a.alias.length);

/** { webPath, name } for a plain page command, else null (same rules as the website). */
export function parseNavigation(raw: string): { webPath: string; name: string } | null {
  const text = stripWake(raw).replace(/[.,!]+/g, ' ').replace(/['’]s\b/gi, '').trim().toLowerCase();
  if (!text || text.length > 80 || QUESTION.test(text)) return null;
  const verb = VERBS.some((v) => term(v).test(text));
  const hit = ALIASES.find(({ alias }) => term(alias).test(text));
  if (!hit) return null;
  const rest = strip(strip(strip(text, [hit.alias]), VERBS_SORTED), FILLER_SORTED).replace(/\s+/g, ' ').trim();
  if (rest) return null;
  if (!verb && text !== hit.alias) return null;
  return { webPath: hit.page.path, name: hit.page.name };
}

/** Local reply for a page command (no network). */
export function navigationReply(question: string, nav: { webPath: string; name: string }): RtsMessage {
  const route = toAppRoute(nav.webPath);
  if (!route) return { role: 'assistant', text: notInAppText(nav.name, question) };
  return {
    role: 'assistant',
    text: isTamil(question) ? `${nav.name} திறக்கிறேன்.` : `Opening ${nav.name}.`,
    actions: [{ type: 'navigate', path: route, label: nav.name }],
  };
}

const list = <T,>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);

/** POST /rts/command only — never /ai/help. */
export async function askRts(question: string, signal?: AbortSignal): Promise<RtsMessage> {
  try {
    const { data } = await API.post('/rts/command', { text: question, tzOffset: new Date().getTimezoneOffset() }, { timeout: 30000, signal });
    const d = data?.data ?? {};
    if (!d.handled) return { role: 'assistant', text: d.text || unsupportedText(question) };
    const actions = list<{ type?: string; path?: string; label?: string }>(d.actions)
      .filter((a) => a.type === 'navigate' && a.path)
      .map((a) => ({ type: 'navigate', path: toAppRoute(String(a.path)), label: String(a.label || 'Open') }))
      .filter((a): a is RtsAction => !!a.path);
    return { role: 'assistant', text: d.text || 'Done.', cards: list<RtsCard>(d.cards), actions, ...(d.error ? { error: true } : {}) };
  } catch (err) {
    const e = err as { code?: string; name?: string; response?: { status?: number; data?: { message?: string } } };
    if (e?.code === 'ERR_CANCELED' || e?.name === 'CanceledError' || signal?.aborted) throw err;
    return {
      role: 'assistant',
      error: true,
      text:
        e?.response?.data?.message ||
        (e?.code === 'ECONNABORTED' ? 'RTS took too long to answer. Please try again.' : 'RTS is unavailable right now. Please try again.'),
    };
  }
}
