import { useState, useRef, useEffect } from "react";
import { NavLink, Outlet, useNavigate, useLocation } from "react-router-dom";
import { motion, MotionConfig, LayoutGroup } from "framer-motion";
import {
  Menu,
  Bell,
  ChevronDown,
  Brain,
  LayoutDashboard,
  Users,
  Shield,
  UserCheck,
  Package,
  BarChart3,
  Settings,
  LogOut,
  Warehouse,
  ShoppingCart,
  Receipt,
  ClipboardList,
  Layers,
  Truck,
  Sparkles,
  Bot,
  PenTool,
  LineChart,
  Search,
  Mail,
  MessageSquare,
  TrendingUp,
  ArrowRight,
  User,
  SlidersHorizontal,
  ArrowLeftRight,
  Plug,
} from "lucide-react";
import { Cloud, AtSign } from "lucide-react";
import ChatSupportWidget from "../components/ChatSupportWidget";
import { peekShopifyReturn } from "../components/shopify/shopifyReturn";
import RtsAssistantWidget from "../components/RtsAssistantWidget";
import { isIntegrationLauncherPath } from "../components/integrationLauncherRoutes";
import {
  getMyProfile,
  getNotifications,
  markNotificationsRead,
  PROFILE_EVENT,
  initialsOf,
  timeAgo,
} from "../services/profileService";
import { Zap } from "lucide-react";
import ThemeSelector from "../components/ThemeSelector";
/* =========================================================
   DASHBOARD LAYOUT
========================================================= */
export default function DashboardLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(() => window.innerWidth >= 768);
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const reserveMobileLauncherRail = isIntegrationLauncherPath(pathname);

  useEffect(() => {
    const collapseSidebarOnSmallScreens = () => {
      if (window.innerWidth < 768) setSidebarOpen(false);
    };
    window.addEventListener("resize", collapseSidebarOnSmallScreens);
    return () => window.removeEventListener("resize", collapseSidebarOnSmallScreens);
  }, []);

  /* A Shopify approval that arrived while signed out: resume it after login */
  useEffect(() => {
    const pending = peekShopifyReturn();
    if (pending && window.location.pathname !== "/integrations/shopify") {
      navigate(`/integrations/shopify?${pending}`, { replace: true });
    }
  }, [navigate]);

  return (
    <div className="flex min-h-screen bg-gradient-to-br from-slate-100 via-slate-50 to-slate-200">
      <Sidebar open={sidebarOpen} />

      <div
        className={`flex min-w-0 flex-col flex-1 transition-all duration-300 ${
          sidebarOpen ? "ml-[270px]" : "ml-20"
        }`}
      >
        <Topbar onMenu={() => setSidebarOpen(!sidebarOpen)} />

        <main
          className={`relative min-w-0 flex-1 p-4 overflow-y-auto md:p-6 ${
            reserveMobileLauncherRail ? "max-[640px]:pr-14" : ""
          }`}
        >
          <MotionConfig reducedMotion="user">
            <PageTransition>
              <Outlet />
            </PageTransition>
          </MotionConfig>
        </main>
      </div>

      <AIAssistant />
    </div>
  );
}

/* =========================================================
   SIDEBAR
========================================================= */
const CRM_LINKS = [
  { to: "/users", icon: Users, label: "Users" },
  { to: "/clients", icon: UserCheck, label: "Clients" },
  { to: "/products", icon: Package, label: "CRM Products" },
  { to: "/leads", icon: BarChart3, label: "Leads" },
  {
  to: "/automations",
  icon: Zap,
  label: "Automations",
},
  { to: "/salesforce", icon: Cloud, label: "Salesforce" },
  { to: "/invoices", icon: Receipt, label: "Invoices" },
  { to: "/auditlogs", icon: Shield, label: "Audit Logs" },
];

const ERP_LINKS = [
  { to: "/stocks/products", icon: Package, label: "Products" },
  { to: "/stocks/warehouses", icon: Warehouse, label: "Warehouses" },
  { to: "/stocks/vendors", icon: Truck, label: "Vendors" },
  { to: "/stocks/purchase-orders", icon: ClipboardList, label: "Purchase Orders" },
  { to: "/stocks/sales-orders", icon: ShoppingCart, label: "Sales Orders" },
  { to: "/stocks/inventory", icon: Layers, label: "Inventory" },
  { to: "/stocks/stock-adjustment", icon: SlidersHorizontal, label: "Stock Adjustment" },
  { to: "/stocks/warehouse-transfer", icon: ArrowLeftRight, label: "Warehouse Transfer" },
  { to: "/hr", icon: UserCheck, label: "Human Resources" },
];

/* AI tools reuse existing routes where the feature lives; those without a page are marked "Soon" */
const AI_LINKS = [
  // { to: "/dashboard", icon: Bot, label: "AI Assistant" },
  { to: "/leads", icon: LineChart, label: "AI Lead Analysis" },
  { to: "/clients", icon: Sparkles, label: "AI Client Insights" },
  { to: "/ai/content-generator", icon: PenTool, label: "AI Content Generator" },
  { to: "/ai/seo-tool", icon: Search, label: "AI SEO Tool" },
  { to: "/ai/email-generator", icon: Mail, label: "AI Email Generator" },
  { to: "/ai/customer-communication", icon: MessageSquare, label: "AI Customer Communication" },
  { to: "/ai/sales-recommendations", icon: TrendingUp, label: "AI Sales Recommendations" },
];

/* Centralized integrations — one Meta connection for CRM, ERP & AI Content */
const INTEGRATION_LINKS = [
  { to: "/integrations/meta", icon: Plug, label: "Meta Integration" },
  { to: "/integrations/whatsapp", icon: MessageSquare, label: "WhatsApp Inbox" },
  { to: "/integrations/instagram", icon: AtSign, label: "Instagram Inbox" },
  { to: "/integrations/email", icon: Mail, label: "Email Integration" },
  { to: "/integrations/shopify", icon: ShoppingCart, label: "Shopify Integration" },
];

function Sidebar({ open }) {
  const navigate = useNavigate();
  const [crmOpen, setCrmOpen] = useState(true);
  const [erpOpen, setErpOpen] = useState(true);
  const [aiOpen, setAiOpen] = useState(true);
  const [integrationsOpen, setIntegrationsOpen] = useState(true);

  const logout = () => {
    localStorage.removeItem("token");
    navigate("/login");
  };

  return (
    <aside
      className={`fixed inset-y-0 left-0 z-40 flex h-screen flex-col overflow-hidden
      border-r border-white/5 bg-gradient-to-b from-slate-950 via-slate-900 to-slate-950
      text-white shadow-2xl transition-[width] duration-300 ease-in-out
      ${open ? "w-[270px]" : "w-20"}`}
    >
      {/* LOGO (fixed top) */}
      <div className="flex items-center h-16 gap-3 px-5 border-b shrink-0 border-white/10">
        <div className="grid shadow-lg rounded-xl h-9 w-9 shrink-0 place-items-center bg-gradient-to-br from-indigo-500 to-violet-600 shadow-indigo-900/40">
          <Sparkles size={18} />
        </div>
        {open && (
          <div className="leading-tight whitespace-nowrap">
            <p className="text-sm font-bold tracking-wide">ReadyTechSolutions</p>
            <p className="text-[10px] text-slate-400">CRM + ERP Suite</p>
          </div>
        )}
      </div>

      {/* MENU (only this scrolls) */}
      <MotionConfig reducedMotion="user">
        <LayoutGroup id="rt-sidebar">
          <nav className="flex-1 min-h-0 px-3 py-4 space-y-1 overflow-x-hidden overflow-y-auto">
            <NavItem open={open} to="/dashboard" icon={LayoutDashboard} label="Dashboard" theme="core" />
            <NavGroup open={open} theme="crm" title="CRM" icon={Users} items={CRM_LINKS} expanded={crmOpen} onToggle={() => setCrmOpen(!crmOpen)} />
            <NavGroup open={open} theme="erp" title="ERP" icon={Layers} items={ERP_LINKS} expanded={erpOpen} onToggle={() => setErpOpen(!erpOpen)} />
            <NavGroup open={open} theme="ai" title="AI Tools" icon={Sparkles} items={AI_LINKS} expanded={aiOpen} onToggle={() => setAiOpen(!aiOpen)} />
            <NavGroup open={open} theme="int" title="Integrations" icon={Plug} items={INTEGRATION_LINKS} expanded={integrationsOpen} onToggle={() => setIntegrationsOpen(!integrationsOpen)} />
          </nav>
        </LayoutGroup>
      </MotionConfig>

      {/* FOOTER (fixed bottom) */}
      <div className="p-3 border-t shrink-0 border-white/10">
        <button
          onClick={logout}
          title="Logout"
          className={`flex items-center gap-3 w-full px-3 py-3 rounded-xl text-rose-300 whitespace-nowrap transition hover:bg-rose-500/20 ${!open && "justify-center"}`}
        >
          <LogOut size={20} className="shrink-0" />
          {open && <span className="text-sm font-medium">Logout</span>}
        </button>
      </div>
    </aside>
  );
}

/* =========================================================
   NAV THEMES — per-section accent for active/hover states
========================================================= */
const NAV_THEME = {
  core: {
    pill: "bg-indigo-500/20 ring-indigo-400/20",
    bar: "rt-nav-bar--core",
    icon: "text-indigo-300",
    hover: "group-hover:text-indigo-300",
    header: "group-hover:text-indigo-300",
  },
  crm: {
    pill: "bg-blue-500/15 ring-blue-400/20",
    bar: "rt-nav-bar--crm",
    icon: "text-blue-300",
    hover: "group-hover:text-blue-300",
    header: "group-hover:text-blue-300",
  },
  erp: {
    pill: "bg-teal-500/15 ring-teal-400/20",
    bar: "rt-nav-bar--erp",
    icon: "text-teal-300",
    hover: "group-hover:text-teal-300",
    header: "group-hover:text-teal-300",
  },
  ai: {
    pill: "bg-violet-500/15 ring-violet-400/25",
    bar: "rt-nav-bar--ai",
    icon: "text-violet-300 rt-nav-ai-glow",
    hover: "group-hover:text-violet-300",
    header: "group-hover:text-violet-300",
  },
  int: {
    pill: "bg-cyan-500/15 ring-cyan-400/20",
    bar: "rt-nav-bar--int",
    icon: "text-cyan-300",
    hover: "group-hover:text-cyan-300",
    header: "group-hover:text-cyan-300",
  },
};

/* Section theme for the current route (drives the page transition accent) */
const routeTheme = (pathname) => {
  if (pathname.startsWith("/stocks") || pathname.startsWith("/hr")) return "erp";
  if (pathname.startsWith("/ai/")) return "ai";
  if (pathname.startsWith("/integrations")) return "int";
  return "crm";
};

/* Active indicator — glides between items of the same section via layoutId.
   One layoutId per section, because AI Tools reuses CRM routes (/leads, /clients)
   and both items must stay highlighted at the same time. */
function ActivePill({ theme, showNodes = true }) {
  const t = NAV_THEME[theme] || NAV_THEME.core;
  return (
    <motion.span
      layoutId={`rt-nav-active-${theme}`}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ type: "spring", stiffness: 520, damping: 42, mass: 0.8 }}
      className={`absolute inset-0 rounded-[inherit] ring-1 ring-inset transition-colors duration-200 ${t.pill}`}
      aria-hidden="true"
    >
      <span className={`rt-nav-bar ${t.bar}`} />
      {theme === "int" && showNodes && (
        <span className="rt-nav-link">
          <i /><i /><i />
        </span>
      )}
    </motion.span>
  );
}

/* =========================================================
   NAV GROUP (collapsible section)
========================================================= */
function NavGroup({ open, theme = "core", title, icon: Icon, items, expanded, onToggle }) {
  const t = NAV_THEME[theme] || NAV_THEME.core;

  if (!open) {
    return (
      <div className="pt-4 mt-4 space-y-1.5 border-t border-white/10">
        {items.map((it) => (
          <NavItem key={it.label} open={false} theme={theme} {...it} />
        ))}
      </div>
    );
  }

  return (
    <div className="pt-4 mt-4 border-t border-white/10">
      <button
        onClick={onToggle}
        aria-expanded={expanded}
        className={`group flex items-center w-full gap-2 px-3 py-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400 transition whitespace-nowrap rounded-lg hover:text-slate-200 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300/70 ${
          theme === "ai" ? "hover:bg-gradient-to-r hover:from-violet-500/10 hover:to-cyan-400/5" : ""
        }`}
      >
        <Icon size={14} className={`shrink-0 transition-colors duration-200 ${t.header}`} />
        <span>{title}</span>
        <ChevronDown size={13} className={`ml-auto transition-transform duration-300 ${expanded ? "rotate-180" : ""}`} />
      </button>

      <div className={`overflow-hidden transition-all duration-300 ${expanded ? "max-h-[560px] opacity-100" : "max-h-0 opacity-0"}`}>
        <div className="mt-1.5 space-y-1">
          {items.map((it) => (
            <NavSubItem key={it.label} theme={theme} {...it} />
          ))}
        </div>
      </div>
    </div>
  );
}

/* =========================================================
   NAV ITEMS
========================================================= */
function NavItem({ to, icon: Icon, label, open, soon, theme = "core" }) {
  const t = NAV_THEME[theme] || NAV_THEME.core;

  if (soon) {
    return (
      <div
        title={label}
        className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-slate-500 cursor-default whitespace-nowrap ${!open && "justify-center"}`}
      >
        <Icon size={20} className="shrink-0" />
        {open && <span className="text-sm truncate">{label}</span>}
        {open && (
          <span className="ml-auto rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-medium text-slate-300">
            Soon
          </span>
        )}
      </div>
    );
  }

  return (
    <NavLink
      to={to}
      title={label}
      className={({ isActive }) =>
        `rt-nav-item group relative flex items-center gap-3 px-3 py-2.5 rounded-xl transition-[background-color,color,transform] duration-200 whitespace-nowrap active:scale-[0.98]
        ${theme === "ai" ? "border border-transparent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300/70 focus-visible:bg-white/10 hover:border-violet-300/20 hover:bg-gradient-to-r hover:from-violet-500/15 hover:via-indigo-500/10 hover:to-cyan-400/5 hover:shadow-[0_0_22px_rgba(103,232,249,0.08)] motion-reduce:transition-none" : ""}
        ${isActive ? "text-white" : "text-slate-300 hover:bg-white/[0.07] hover:text-white"}
        ${!open && "justify-center"}`
      }
    >
      {({ isActive }) => (
        <>
          {isActive && <ActivePill theme={theme} showNodes={open} />}
          <Icon
            size={20}
            className={`relative shrink-0 rt-nav-icon transition-[transform,color] duration-200 ${isActive ? t.icon : t.hover}`}
          />
          {open && <span className="relative min-w-0 text-sm truncate">{label}</span>}
          {!open && theme === "ai" && (
            <ArrowRight
              size={13}
              aria-hidden="true"
              className="absolute right-1 text-cyan-100 opacity-0 transition-[transform,opacity] duration-200 group-hover:translate-x-0.5 group-hover:opacity-100 group-focus-visible:opacity-100 motion-reduce:transition-none"
            />
          )}
        </>
      )}
    </NavLink>
  );
}

function NavSubItem({ to, icon: Icon, label, soon, theme = "core" }) {
  const t = NAV_THEME[theme] || NAV_THEME.core;

  if (soon) {
    return (
      <div className="flex items-center gap-3 px-3 py-2 ml-4 text-sm rounded-lg cursor-default whitespace-nowrap text-slate-500">
        <Icon size={16} className="shrink-0" />
        <span className="truncate">{label}</span>
        <span className="ml-auto rounded-full bg-white/10 px-2 py-0.5 text-[10px] text-slate-300 shrink-0">Soon</span>
      </div>
    );
  }

  return (
    <NavLink
      to={to}
      title={label}
      className={({ isActive }) =>
        `rt-nav-item group relative flex items-center gap-3 px-3 py-2 ml-4 rounded-lg text-sm transition-[background-color,color,transform] duration-200 whitespace-nowrap active:scale-[0.98]
        ${theme === "ai" ? `rt-nav-ai-item border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300/70 focus-visible:bg-white/10 hover:border-violet-300/25 hover:bg-gradient-to-r hover:from-violet-500/20 hover:via-indigo-500/10 hover:to-cyan-400/10 hover:shadow-[0_0_20px_rgba(103,232,249,0.1)] motion-reduce:transition-none ${isActive ? "border-violet-300/30 bg-gradient-to-r from-violet-500/20 via-indigo-500/10 to-cyan-400/10 shadow-[inset_0_0_0_1px_rgba(196,181,253,0.12)]" : "border-transparent"}` : ""}
        ${isActive ? "text-white" : "text-slate-300 hover:bg-white/[0.07] hover:text-white"}`
      }
    >
      {({ isActive }) => (
        <>
          {isActive && <ActivePill theme={theme} />}
          <Icon
            size={16}
            className={`relative shrink-0 rt-nav-icon transition-[transform,color] duration-200 ${isActive ? t.icon : t.hover}`}
          />
          <span className="relative min-w-0 truncate">{label}</span>
          {theme === "ai" && (
            <ArrowRight
              size={14}
              aria-hidden="true"
              className={`relative ml-auto shrink-0 text-cyan-300/60 transition-[transform,color] duration-200 group-hover:translate-x-1 group-hover:text-cyan-100 group-focus-visible:translate-x-1 motion-reduce:transition-none motion-reduce:transform-none ${
                isActive ? "translate-x-0.5 text-cyan-100" : ""
              }`}
            />
          )}
        </>
      )}
    </NavLink>
  );
}

/* =========================================================
   PAGE TRANSITION
   Re-plays a short fade/slide on route change WITHOUT remounting
   the page (no key change), so page state and behaviour are untouched.
   Uses the Web Animations API with no fill, so no transform lingers
   afterwards (keeps position:fixed modals inside pages working).
========================================================= */
function PageTransition({ children }) {
  const { pathname } = useLocation();
  const ref = useRef(null);
  const washRef = useRef(null);
  const theme = routeTheme(pathname);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof el.animate !== "function") return;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    const anim = el.animate(
      reduce
        ? [{ opacity: 0.6 }, { opacity: 1 }]
        : [
            { opacity: 0, transform: "translateY(6px)" },
            { opacity: 1, transform: "translateY(0)" },
          ],
      { duration: reduce ? 120 : 200, easing: "cubic-bezier(0.22, 1, 0.36, 1)" }
    );

    const wash = washRef.current;
    const washAnim =
      !reduce && wash?.animate
        ? wash.animate([{ opacity: 0 }, { opacity: 1, offset: 0.3 }, { opacity: 0 }], {
            duration: 480,
            easing: "ease-out",
          })
        : null;

    return () => {
      anim.cancel();
      washAnim?.cancel();
    };
  }, [pathname]);

  return (
    <>
      <div ref={washRef} aria-hidden="true" className={`rt-page-wash rt-page-wash--${theme}`} />
      <div ref={ref}>{children}</div>
    </>
  );
}

/* =========================================================
   TOPBAR
========================================================= */
function Topbar({ onMenu }) {
  const navigate = useNavigate();
  const [profileOpen, setProfileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [query, setQuery] = useState("");
  const profileRef = useRef(null);
  const notifRef = useRef(null);

  useEffect(() => {
    const onClickAway = (e) => {
      if (profileRef.current && !profileRef.current.contains(e.target)) setProfileOpen(false);
      if (notifRef.current && !notifRef.current.contains(e.target)) setNotifOpen(false);
    };
    document.addEventListener("mousedown", onClickAway);
    return () => document.removeEventListener("mousedown", onClickAway);
  }, []);

  const [me, setMe] = useState(null);
  const [notif, setNotif] = useState({ items: [], unread: 0 });

  /* Real profile (navbar name/email/photo) */
  useEffect(() => {
    getMyProfile().then(setMe).catch(() => {});
    const onUpdate = (e) => setMe(e.detail);
    window.addEventListener(PROFILE_EVENT, onUpdate);
    return () => window.removeEventListener(PROFILE_EVENT, onUpdate);
  }, []);

  /* New-lead notifications — poll every 60s while the tab is visible */
  useEffect(() => {
    const load = () => getNotifications(8).then(setNotif).catch(() => {});
    load();
    const id = setInterval(() => document.visibilityState === "visible" && load(), 60000);
    return () => clearInterval(id);
  }, []);

  const markAllRead = async () => {
    try {
      await markNotificationsRead();
      setNotif((n) => ({ ...n, unread: 0, items: n.items.map((i) => ({ ...i, read: true })) }));
    } catch {
      /* interceptor toasts */
    }
  };

  const logout = () => {
    localStorage.removeItem("token");
    navigate("/login");
  };

  const roleLabel = me?.role ? me.role.charAt(0).toUpperCase() + me.role.slice(1) : "";
  const avatar = (cls) =>
    me?.avatar ? (
      <img src={me.avatar} alt="" className={`object-cover rounded-full ${cls}`} />
    ) : (
      <div className={`flex items-center justify-center text-sm font-semibold text-white rounded-full bg-gradient-to-br from-indigo-600 to-violet-600 ${cls}`}>
        {initialsOf(me?.name)}
      </div>
    );

  return (
    <header className="sticky top-0 z-40 border-b border-white/40 bg-white/60 shadow-sm shadow-slate-900/5 backdrop-blur-xl supports-[backdrop-filter]:bg-white/50">
      <div className="flex items-center h-16 gap-3 px-4 md:px-6">

        {/* LEFT */}
        <button
          onClick={onMenu}
          className="p-2 transition rounded-xl hover:bg-slate-100/80 active:scale-95"
        >
          <Menu size={22} className="text-slate-700" />
        </button>

        <div className="hidden leading-tight md:block">
          <p className="text-sm font-semibold text-slate-800">ReadyTech CRM + ERP</p>
          <p className="text-xs text-slate-500">Business Intelligence Platform</p>
        </div>

        {/* SEARCH */}
        <div className="relative flex-1 max-w-md ml-2 md:ml-8">
          <Search size={17} className="absolute -translate-y-1/2 pointer-events-none left-3 top-1/2 text-slate-400" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search…"
            className="w-full py-2 pl-10 pr-4 text-sm transition border outline-none bg-white/70 rounded-xl border-slate-200/70 placeholder:text-slate-400 focus:border-indigo-400 focus:bg-white focus:ring-4 focus:ring-indigo-500/10"
          />
        </div>

        {/* RIGHT */}
        <div className="flex items-center gap-1.5 ml-auto sm:gap-2">

          {/* Notifications */}
          <div className="relative" ref={notifRef}>
            <button
              onClick={() => { setNotifOpen((v) => !v); setProfileOpen(false); }}
              className="relative p-2 transition rounded-xl hover:bg-slate-100/80 active:scale-95"
            >
              <Bell size={18} className="text-slate-700" />
              {notif.unread > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 grid place-items-center rounded-full bg-rose-500 text-[10px] font-bold text-white ring-2 ring-white">
                  {notif.unread > 99 ? "99+" : notif.unread}
                </span>
              )}
            </button>

            {notifOpen && (
              <div className="absolute right-0 z-50 mt-3 overflow-hidden border shadow-xl w-80 rounded-2xl border-slate-200/70 bg-white/95 shadow-slate-900/10 backdrop-blur-xl">
                <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100">
                  <p className="text-sm font-semibold text-slate-800">
                    Notifications
                    {notif.unread > 0 && <span className="ml-2 rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-semibold text-rose-600">{notif.unread} new</span>}
                  </p>
                  {notif.unread > 0 && (
                    <button onClick={markAllRead} className="text-xs font-medium text-indigo-600 hover:underline">Mark all read</button>
                  )}
                </div>
                {notif.items.length === 0 ? (
                  <div className="px-4 py-6 text-sm text-center text-slate-500">No notifications yet.</div>
                ) : (
                  <ul className="overflow-y-auto max-h-80">
                    {notif.items.map((n) => (
                      <li key={n.id}>
                        <button
                          onClick={() => { setNotifOpen(false); navigate("/leads"); }}
                          className={`flex w-full gap-3 px-4 py-3 text-left transition hover:bg-slate-50 ${n.read ? "" : "bg-indigo-50/40"}`}
                        >
                          <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${n.read ? "bg-transparent" : "bg-indigo-500"}`} />
                          <span className="min-w-0">
                            <span className="block text-sm text-slate-800">
                              New lead: <span className="font-semibold">{n.name}</span>
                            </span>
                            <span className="block text-xs truncate text-slate-500">
                              {[n.company, n.source].filter(Boolean).join(" · ")}
                              {(n.company || n.source) && " · "}
                              {timeAgo(n.createdAt)}
                            </span>
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                <button
                  onClick={() => { setNotifOpen(false); navigate("/notifications"); }}
                  className="w-full px-4 py-3 text-sm font-medium text-indigo-600 transition border-t border-slate-100 hover:bg-indigo-50/60"
                >
                  View all notifications
                </button>
              </div>
            )}
          </div>

          {/* PROFILE */}
          <div className="relative" ref={profileRef}>
            <button
              onClick={() => { setProfileOpen((v) => !v); setNotifOpen(false); }}
              className="flex items-center gap-2 p-1 transition sm:pr-2 rounded-xl hover:bg-slate-100/80"
            >
              {avatar("w-9 h-9 shadow-md ring-2 ring-white")}
              <div className="hidden leading-tight text-left sm:block">
                <p className="max-w-[140px] truncate text-xs font-semibold text-slate-800">{me?.name || "…"}</p>
                <p className="text-[10px] text-slate-500">{roleLabel}</p>
              </div>
              <ChevronDown size={14} className={`hidden sm:block text-slate-500 transition-transform ${profileOpen ? "rotate-180" : ""}`} />
            </button>

            {profileOpen && (
              <div className="absolute right-0 z-50 w-64 mt-3 overflow-hidden border shadow-xl rounded-2xl border-slate-200/70 bg-white/90 shadow-slate-900/10 backdrop-blur-xl">
                <div className="flex items-center gap-3 px-4 py-3 border-b border-slate-100">
                  {avatar("w-10 h-10")}
                  <div className="min-w-0 leading-tight">
                    <p className="text-sm font-semibold truncate text-slate-800">{me?.name || "…"}</p>
                    <p className="text-xs truncate text-slate-500">{me?.email || ""}</p>
                  </div>
                </div>
                <div className="p-1.5">
                  <DropdownItem icon={User} label="My Profile" onClick={() => { setProfileOpen(false); navigate("/profile"); }} />
                  <DropdownItem icon={Settings} label="Settings" onClick={() => { setProfileOpen(false); navigate("/settings"); }} />
                  <div className="h-px my-1 bg-slate-100" />
                  <div className="px-2 py-1.5">
                    <p className="mb-1.5 px-1 text-[11px] font-semibold uppercase tracking-wide text-slate-400">Theme</p>
                    <ThemeSelector compact />
                  </div>
                  <div className="h-px my-1 bg-slate-100" />
                  <DropdownItem icon={LogOut} label="Logout" danger onClick={logout} />
                </div>
              </div>
            )}
          </div>

        </div>
      </div>
    </header>
  );
}

/* =========================================================
   DROPDOWN ITEM
========================================================= */
function DropdownItem({ icon: Icon, label, onClick, danger }) {
  return (
    <button
      onClick={onClick}
      className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm transition
      ${danger ? "text-rose-600 hover:bg-rose-50" : "text-slate-700 hover:bg-slate-100"}`}
    >
      {Icon && <Icon size={16} className={danger ? "text-rose-500" : "text-slate-400"} />}
      {label}
    </button>
  );
}

/* =========================================================
   AI ASSISTANT
   The floating brain launcher now opens the Chat Support widget
   (it was previously a button with no handler).
========================================================= */
function AIAssistant() {
  return (
    <>
      <ChatSupportWidget />
      <RtsAssistantWidget />
    </>
  );
}
