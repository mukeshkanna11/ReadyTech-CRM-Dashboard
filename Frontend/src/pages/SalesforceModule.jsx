import { useState, useEffect, useMemo } from "react";
import {
  Users,
  Briefcase,
  Activity,
  Plus,
  RefreshCw,
  TrendingUp,
  CheckCircle2,
  DollarSign,
  Building2,
  BadgeCheck,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  Target,
} from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";
import API from "../services/api";
import toast from "react-hot-toast";

import LeadsTab from "../components/LeadsTab";
import OpportunitiesTab from "../components/OpportunitiesTab";
import ActivitiesTab from "../components/ActivitiesTab";

const tabs = [
  {
    id: "leads",
    label: "Lead Management",
    icon: Users,
    description: "Capture, qualify and convert sales leads.",
  },
  
  {
    id: "opportunities",
    label: "Sales Pipeline",
    icon: Target,
    description: "Track opportunities and deal progress.",
  },
  {
    id: "analytics",
    label: "Analytics",
    icon: BarChart3,
    description: "Monitor sales performance and business insights.",
  },
  {
    id: "customers",
    label: "Customers",
    icon: Building2,
    description: "Manage customer profiles and relationships.",
  }
];

export default function SalesforceModule() {
  const shouldReduceMotion = useReducedMotion();
  const [activeTab, setActiveTab] = useState("leads");
  const [loading, setLoading] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
const [openLeadForm, setOpenLeadForm] = useState(false);



  const [leads, setLeads] = useState([]);

  const fetchDashboardStats = async () => {
    try {
      setLoading(true);
      const response = await API.get("/leads");
      const data =
        response?.data?.data ||
        response?.data?.leads ||
        [];

      setLeads(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error("Lead KPI Error:", error);
      toast.error(
        error?.response?.data?.message ||
          "Failed to load lead statistics"
      );
    } finally {
      setLoading(false);
    }
  };
  
useEffect(() => {
  fetchDashboardStats();
}, []);

  const handleRefresh = async () => {
  await fetchDashboardStats();
  setRefreshKey((prev) => prev + 1);

  toast.success(
    "Dashboard refreshed successfully"
  );
};

  const kpis = useMemo(() => {
    const statuses = leads.map((lead) =>
      String(lead?.status || "").toLowerCase()
    );

    const total = leads.length;
    const qualified = statuses.filter(
      (status) => status === "qualified"
    ).length;
    const converted = leads.filter(
      (lead) => lead?.isConverted === true
    ).length;

    return {
      total,
      qualified,
      converted,
      conversionRate:
        total > 0
          ? ((converted / total) * 100).toFixed(1)
          : "0.0",
    };
  }, [leads]);

  return (
  <div className="min-h-screen p-6 bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-100 lg:p-8">

   {/* ================= PREMIUM TECHNOLOGY HERO ================= */}

<motion.section
  initial={shouldReduceMotion ? false : { opacity: 0, y: 24 }}
  animate={{ opacity: 1, y: 0 }}
  transition={{ duration: shouldReduceMotion ? 0 : 0.7 }}
  className="relative isolate overflow-hidden rounded-[30px] border border-cyan-400/20 bg-[#071225] shadow-[0_25px_90px_rgba(15,23,42,0.28)]"
>
  {/* Animated technology background */}
  <div className="absolute inset-0 -z-10 overflow-hidden">
    <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_15%_15%,rgba(14,165,233,0.24),transparent_42%),radial-gradient(ellipse_at_85%_75%,rgba(99,102,241,0.24),transparent_45%)]" />
    <div className="absolute inset-0 opacity-[0.12] [background-image:linear-gradient(rgba(125,211,252,0.35)_1px,transparent_1px),linear-gradient(90deg,rgba(125,211,252,0.35)_1px,transparent_1px)] [background-size:42px_42px]" />
    <motion.div
      className="absolute -right-28 -top-36 h-96 w-96 rounded-full border border-cyan-300/20"
      animate={shouldReduceMotion ? {} : { rotate: 360 }}
      transition={{ duration: 35, repeat: Infinity, ease: "linear" }}
    >
      <div className="absolute left-16 top-10 h-3 w-3 rounded-full bg-cyan-300 shadow-[0_0_25px_8px_rgba(34,211,238,0.35)]" />
    </motion.div>
    <motion.div
      className="absolute -bottom-40 -left-20 h-80 w-80 rounded-full bg-blue-500/20 blur-[90px]"
      animate={shouldReduceMotion ? {} : { scale: [1, 1.2, 1], opacity: [0.35, 0.7, 0.35] }}
      transition={{ duration: 8, repeat: Infinity }}
    />
    <div className="absolute left-0 top-1/2 h-px w-full rotate-[-13deg] bg-gradient-to-r from-transparent via-cyan-300/25 to-transparent" />
  </div>

  <div className="relative z-10 grid gap-10 p-7 sm:p-9 lg:grid-cols-[1.3fr_0.7fr] lg:items-center lg:p-12">
    {/* Main content */}
    <div>
      <motion.div
        initial={shouldReduceMotion ? false : { opacity: 0, x: -18 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ delay: shouldReduceMotion ? 0 : 0.15 }}
        className="mb-6 inline-flex flex-wrap items-center gap-2 rounded-full border border-cyan-300/25 bg-cyan-300/[0.08] px-4 py-2 text-xs font-bold uppercase tracking-[0.18em] text-cyan-100 backdrop-blur-xl"
      >
        <Activity size={15} className="text-cyan-300" />
        ReadyTech Solutions
        <span className="rounded-full border border-emerald-300/30 bg-emerald-400/10 px-2.5 py-1 text-[10px] tracking-wider text-emerald-300">
          ENTERPRISE CRM
        </span>
      </motion.div>

      <motion.h1
        initial={shouldReduceMotion ? false : { opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: shouldReduceMotion ? 0 : 0.2 }}
        className="max-w-3xl text-4xl font-black leading-[1.12] tracking-tight text-white sm:text-5xl xl:text-6xl"
      >
        ReadyTech CRM
        <span className="mt-2 block bg-gradient-to-r from-cyan-300 via-blue-300 to-violet-300 bg-clip-text text-transparent">
          Dashboard
        </span>
      </motion.h1>

      <p className="mt-6 max-w-2xl text-sm leading-7 text-slate-300 sm:text-base sm:leading-8">
        Centralize customer relationships, manage leads, monitor sales
        performance, automate follow-ups, and drive business growth through
        an enterprise-grade CRM platform built by ReadyTech Solutions.
      </p>

      {/* Animated feature cards */}
      <div className="mt-8 grid grid-cols-2 gap-3 xl:grid-cols-4">
        {[
          { label: "Lead Management", icon: Users },
          { label: "Sales Pipeline", icon: Target },
          { label: "AI Insights", icon: Activity },
          { label: "Customer Analytics", icon: BarChart3 },
        ].map((feature, index) => {
          const Icon = feature.icon;
          return (
            <motion.div
              key={feature.label}
              initial={shouldReduceMotion ? false : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: shouldReduceMotion ? 0 : 0.25 + index * 0.09 }}
              whileHover={shouldReduceMotion ? {} : { y: -5, scale: 1.025 }}
              className="group flex min-h-[76px] items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.055] p-3 text-xs font-semibold text-slate-200 shadow-lg backdrop-blur-xl transition-colors hover:border-cyan-300/40 hover:bg-cyan-300/[0.08] sm:text-sm"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-cyan-300/20 bg-cyan-300/10 text-cyan-300 transition-colors group-hover:bg-cyan-300/20">
                <Icon size={19} />
              </span>
              <span>{feature.label}</span>
            </motion.div>
          );
        })}
      </div>
    </div>

    {/* Actions and platform identity */}
    <div className="flex flex-col gap-6">
      <motion.div
        initial={shouldReduceMotion ? false : { opacity: 0, x: 20 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ delay: shouldReduceMotion ? 0 : 0.3 }}
        className="rounded-3xl border border-cyan-200/15 bg-white/[0.06] p-5 shadow-2xl backdrop-blur-2xl sm:p-6"
      >
        <div className="mb-5 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-cyan-300">
              Workspace Control
            </p>
            <p className="mt-1 text-lg font-bold text-white">CRM Command Center</p>
          </div>
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-cyan-300/25 bg-cyan-300/10 text-cyan-300">
            <Activity size={23} />
          </div>
        </div>

        <div className="flex flex-col gap-3">
          <button
            onClick={handleRefresh}
            disabled={loading}
            className="flex items-center justify-center gap-2 rounded-2xl border border-white/15 bg-white/10 px-5 py-3.5 font-semibold text-white transition duration-300 hover:border-cyan-300/50 hover:bg-white/15 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <RefreshCw size={18} className={loading ? "animate-spin" : ""} />
            Refresh Dashboard
          </button>

          <button
            onClick={() => {
              setActiveTab("leads");
              setOpenLeadForm(true);
            }}
            className="flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-cyan-500 via-blue-600 to-indigo-600 px-5 py-3.5 font-bold text-white shadow-lg shadow-blue-950/40 transition duration-300 hover:-translate-y-0.5 hover:shadow-cyan-500/20"
          >
            <Plus size={19} />
            Create Lead
            <ArrowUpRight size={17} />
          </button>
        </div>
      </motion.div>

      <div className="grid grid-cols-3 gap-3">
        {[
          { label: "CRM", value: "Enterprise", icon: Briefcase },
          { label: "Platform", value: "MERN", icon: Activity },
          { label: "Company", value: "ReadyTech", icon: Building2 },
        ].map((item, index) => {
          const Icon = item.icon;
          return (
            <motion.div
              key={item.label}
              initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: shouldReduceMotion ? 0 : 0.4 + index * 0.1 }}
              className="min-w-0 rounded-2xl border border-white/10 bg-slate-900/50 p-3 text-center backdrop-blur-xl sm:p-4"
            >
              <Icon size={18} className="mx-auto mb-2 text-cyan-300" />
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 sm:text-xs">
                {item.label}
              </p>
              <p className="mt-1 truncate text-xs font-bold text-white sm:text-sm">
                {item.value}
              </p>
            </motion.div>
          );
        })}
      </div>
    </div>
  </div>
</motion.section>


   {/* ================= ENTERPRISE KPI CARDS ================= */}

    <div className="grid gap-6 mt-8 sm:grid-cols-2 xl:grid-cols-4">
      <Kpi
        title="Total Leads"
        value={kpis.total}
        subtitle="All customer enquiries"
        icon={Users}
        gradient="from-blue-600 via-indigo-600 to-violet-700"
      />
      <Kpi
        title="Qualified Leads"
        value={kpis.qualified}
        subtitle="Ready for sales team"
        icon={BadgeCheck}
        gradient="from-cyan-500 via-sky-600 to-blue-700"
      />
      <Kpi
        title="Converted Customers"
        value={kpis.converted}
        subtitle="Successful conversions"
        icon={CheckCircle2}
        gradient="from-emerald-500 via-green-600 to-emerald-700"
      />
      <Kpi
        title="Conversion Rate"
        value={`${kpis.conversionRate}%`}
        subtitle="Converted leads / total leads"
        icon={Target}
        gradient="from-pink-500 via-violet-600 to-purple-700"
      />
    </div>


    {/* ================= ENTERPRISE NAVIGATION ================= */}

<div className="mt-10 overflow-hidden bg-white border shadow-xl rounded-3xl border-slate-200">

  {/* Header */}

  <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-slate-50">

    <div>

      <h3 className="text-lg font-bold text-slate-900">
        CRM Workspace
      </h3>

      <p className="text-sm text-slate-500">
        Access all ReadyTech CRM business modules from one place.
      </p>

    </div>

    <span className="px-3 py-1 text-xs font-semibold text-indigo-700 bg-indigo-100 rounded-full">
      {tabs.length} Modules
    </span>

  </div>

  {/* Navigation */}

  <div className="grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-4">

    {tabs.map((tab) => {

      const Icon = tab.icon;
      const active = activeTab === tab.id;

      return (

        <button
          key={tab.id}
          onClick={() => setActiveTab(tab.id)}
          className={`group relative overflow-hidden rounded-2xl border p-5 text-left transition-all duration-300 ${
            active
              ? "border-indigo-600 bg-gradient-to-r from-indigo-600 via-blue-600 to-violet-600 text-white shadow-xl"
              : "border-slate-200 bg-white hover:-translate-y-1 hover:border-indigo-300 hover:shadow-lg"
          }`}
        >

          {/* Active Glow */}

          {active && (
            <div className="absolute top-0 right-0 w-24 h-24 rounded-full bg-white/10 blur-2xl" />
          )}

          <div className="relative flex items-start justify-between">

            <div>

              <div
                className={`flex h-12 w-12 items-center justify-center rounded-2xl ${
                  active
                    ? "bg-white/15"
                    : "bg-indigo-50 text-indigo-600"
                }`}
              >
                <Icon size={22} />
              </div>

              <h4 className="mt-4 text-lg font-semibold">
                {tab.label}
              </h4>

              <p
                className={`mt-2 text-sm ${
                  active
                    ? "text-indigo-100"
                    : "text-slate-500"
                }`}
              >
                {tab.description ||
                  "Manage your CRM operations efficiently."}
              </p>

            </div>

            {active && (
              <div className="px-2 py-1 text-xs font-semibold rounded-full bg-white/20">
                Active
              </div>
            )}

          </div>

          <div className="flex items-center justify-between mt-5">

            <span
              className={`text-xs font-medium ${
                active
                  ? "text-indigo-100"
                  : "text-slate-400"
              }`}
            >
              Enterprise Module
            </span>

            <ArrowRight
              size={18}
              className={`transition ${
                active
                  ? "translate-x-1"
                  : "text-slate-400 group-hover:translate-x-1"
              }`}
            />

          </div>

        </button>

      );

    })}

  </div>

</div>

    {/* CONTENT */}
   {/* ================= ENTERPRISE CONTENT ================= */}

{/* ================= ENTERPRISE MODULE ================= */}

<motion.div
  key={activeTab}
  initial={{ opacity: 0, y: 15 }}
  animate={{ opacity: 1, y: 0 }}
  transition={{ duration: 0.35 }}
  className="mt-8 overflow-hidden rounded-[32px] border border-slate-200 bg-white shadow-[0_20px_60px_rgba(15,23,42,0.08)]"
>

  {/* Header */}

  <div className="relative px-8 overflow-hidden border-b border-slate-200 bg-gradient-to-r from-slate-900 via-indigo-900 to-blue-900 py-7">

    <div className="absolute w-56 h-56 rounded-full -right-16 -top-16 bg-white/5 blur-3xl" />
    <div className="absolute bottom-0 w-40 h-40 rounded-full -left-10 bg-indigo-500/20 blur-3xl" />

    <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">

      <div>

        <div className="flex items-center gap-2 mb-3">

          <span className="px-3 py-1 text-xs font-semibold tracking-wider text-blue-100 uppercase rounded-full bg-white/10">
            ReadyTech CRM
          </span>

          <span className="px-3 py-1 text-xs font-bold text-white rounded-full bg-emerald-500">
            Enterprise
          </span>

        </div>

        <h2 className="text-3xl font-bold text-white">
          {tabs.find((t) => t.id === activeTab)?.label}
        </h2>

        <p className="max-w-3xl mt-2 text-sm leading-7 text-slate-300">
          {tabs.find((t) => t.id === activeTab)?.description}
        </p>

      </div>

      <div className="flex flex-wrap gap-3">

        <button
          onClick={handleRefresh}
          className="flex items-center gap-2 px-5 py-3 text-sm font-semibold transition bg-white shadow-lg rounded-2xl text-slate-900 hover:scale-105"
        >
          <RefreshCw
            size={17}
            className={loading ? "animate-spin" : ""}
          />
          Refresh
        </button>

        <button
          onClick={() => {
            if (activeTab === "leads") {
              setOpenLeadForm(true);
            }
          }}
          className="flex items-center gap-2 px-5 py-3 text-sm font-semibold text-white transition shadow-lg rounded-2xl bg-emerald-500 hover:bg-emerald-600 hover:scale-105"
        >
          <Plus size={17} />
          New Record
        </button>

      </div>

    </div>

  </div>

  {/* Stats */}

  <div className="grid gap-6 px-8 py-5 border-b border-slate-200 bg-slate-50 md:grid-cols-4">

    <div>
      <p className="text-xs tracking-wider uppercase text-slate-400">
        Module
      </p>
      <h3 className="mt-2 text-lg font-bold text-slate-900">
        {tabs.find((t) => t.id === activeTab)?.label}
      </h3>
    </div>

    <div>
      <p className="text-xs tracking-wider uppercase text-slate-400">
        Status
      </p>
      <h3 className="mt-2 font-semibold text-emerald-600">
        ● Operational
      </h3>
    </div>

    <div>
      <p className="text-xs tracking-wider uppercase text-slate-400">
        Platform
      </p>
      <h3 className="mt-2 font-semibold text-slate-800">
        ReadyTech CRM
      </h3>
    </div>

    <div>
      <p className="text-xs tracking-wider uppercase text-slate-400">
        Last Refresh
      </p>
      <h3 className="mt-2 font-semibold text-slate-800">
        {new Date().toLocaleTimeString()}
      </h3>
    </div>

  </div>

  {/* Body */}

  <div className="p-8 bg-gradient-to-b from-white to-slate-50">

    {activeTab === "leads" && (
      <LeadsTab
        key={`leads-${refreshKey}`}
        openLeadForm={openLeadForm}
        setOpenLeadForm={setOpenLeadForm}
        onLeadCreated={fetchDashboardStats}
      />
    )}

    {activeTab === "opportunities" && (
      <OpportunitiesTab
        key={`opportunities-${refreshKey}`}
      />
    )}

    {activeTab === "activities" && (
      <ActivitiesTab
        key={`activities-${refreshKey}`}
      />
    )}

  </div>

</motion.div>

  </div>
);

function Kpi({
  title,
  value,
  subtitle,
  icon: Icon,
  gradient,
}) {
  const target = Number.parseFloat(value) || 0;
  const suffix = String(value).includes("%") ? "%" : "";
  const [displayValue, setDisplayValue] = useState(0);

  useEffect(() => {
    let frame;
    let startTime;

    const duration = 900;

    const animate = (timestamp) => {
      if (!startTime) startTime = timestamp;

      const progress = Math.min(
        (timestamp - startTime) / duration,
        1
      );

      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayValue(target * eased);

      if (progress < 1) {
        frame = requestAnimationFrame(animate);
      }
    };

    frame = requestAnimationFrame(animate);

    return () => cancelAnimationFrame(frame);
  }, [target]);

  const formattedValue =
    suffix
      ? displayValue.toFixed(1)
      : Math.round(displayValue).toLocaleString("en-IN");

  return (
    <motion.div
      initial={{ opacity: 0, y: 22 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={{ y: -5, scale: 1.015 }}
      transition={{ duration: 0.4 }}
      className="relative overflow-hidden bg-white border shadow-lg group rounded-3xl border-slate-100 hover:shadow-2xl"
    >
      <div
        className={`absolute inset-0 bg-gradient-to-br ${gradient} opacity-[0.06] transition-opacity duration-300 group-hover:opacity-[0.12]`}
      />

      <div className="relative p-6">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-sm font-semibold text-slate-500">
              {title}
            </p>

            <h2 className="mt-3 text-4xl font-extrabold tracking-tight text-slate-900">
              {formattedValue}{suffix}
            </h2>

            <p className="mt-2 text-sm text-slate-500">
              {subtitle}
            </p>
          </div>

          <div
            className={`flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br ${gradient} text-white shadow-lg transition-transform duration-300 group-hover:rotate-6`}
          >
            <Icon size={27} />
          </div>
        </div>

        <div className="flex items-center gap-2 pt-4 mt-6 border-t border-slate-100">
          <span className="h-2 w-2 rounded-full bg-emerald-500" />
          <span className="text-xs font-medium text-slate-500">
            Based on CRM lead records
          </span>
        </div>
      </div>
    </motion.div>
  );
}

function InsightCard({
  title,
  value,
  icon: Icon,
  color = "text-indigo-600",
  bg = "from-indigo-500 to-blue-600",
  trend = "+12%",
  subtitle = "Compared to last month",
}) {
  return (
    <motion.div
      whileHover={{ y: -6, scale: 1.02 }}
      transition={{ duration: 0.25 }}
      className="relative p-6 overflow-hidden transition-all bg-white border shadow-lg group rounded-3xl border-slate-200 hover:shadow-2xl"
    >
      {/* Background Glow */}
      <div
        className={`absolute -right-10 -top-10 h-32 w-32 rounded-full bg-gradient-to-br ${bg} opacity-10 blur-3xl`}
      />

      <div className="relative">

        <div className="flex items-center justify-between">

          <div>
            <p className="text-sm font-medium text-slate-500">
              {title}
            </p>

            <h2 className="mt-2 text-4xl font-bold text-slate-900">
              {value}
            </h2>
          </div>

          <div
            className={`flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br ${bg} text-white shadow-lg`}
          >
            <Icon size={26} />
          </div>

        </div>

        <div className="flex items-center justify-between pt-4 mt-6 border-t border-slate-100">

          <span className="px-3 py-1 text-xs font-semibold rounded-full bg-emerald-100 text-emerald-700">
            ▲ {trend}
          </span>

          <span className="text-xs text-slate-400">
            {subtitle}
          </span>

        </div>

      </div>
    </motion.div>
  );
}

function SummaryRow({
  label,
  value,
  icon: Icon,
  color = "text-indigo-600",
}) {
  return (
    <motion.div
      whileHover={{ x: 4 }}
      className="flex items-center justify-between p-5 transition bg-white border shadow-sm rounded-2xl border-slate-200 hover:border-indigo-300 hover:shadow-md"
    >

      <div className="flex items-center gap-4">

        {Icon && (
          <div className="flex items-center justify-center h-11 w-11 rounded-xl bg-indigo-50">
            <Icon
              size={20}
              className={color}
            />
          </div>
        )}

        <div>

          <p className="text-sm font-medium text-slate-500">
            {label}
          </p>

          <p className="text-xs text-slate-400">
            ReadyTech CRM Analytics
          </p>

        </div>

      </div>

      <div className="text-right">

        <h3 className="text-2xl font-bold text-slate-900">
          {value}
        </h3>

      </div>

    </motion.div>
  );
}

}