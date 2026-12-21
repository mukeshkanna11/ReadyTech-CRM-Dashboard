import { useEffect, useMemo, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import {
  Warehouse,
  Plus,
  Trash2,
  Edit,
  Search,
  RefreshCcw,
  MapPin,
  User,
  CheckCircle,
} from "lucide-react";
import API from "../../services/api";
import toast from "react-hot-toast";

export default function Warehouses() {
  const shouldReduceMotion = useReducedMotion();

  const INITIAL_FORM = {
    name: "",
    code: "",
    location: "",
    manager: "",
    status: "Active",

    description: "",
    phone: "",
    email: "",
    address: "",
    city: "",
    state: "",
    country: "India",
    pincode: "",

    capacity: 0,
    currentStock: 0,

    isPrimary: false,
  };

  const [warehouses, setWarehouses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(INITIAL_FORM);

  /* ================= FETCH ================= */

  const fetchWarehouses = async () => {
    try {
      setLoading(true);

      const { data } = await API.get("/warehouses");

      const list = Array.isArray(data?.warehouses)
        ? data.warehouses
        : Array.isArray(data)
        ? data
        : [];

      setWarehouses(list);
    } catch (err) {
      console.error(err);

      toast.error(
        err.response?.data?.message ||
          "Failed to fetch warehouses"
      );

      setWarehouses([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchWarehouses();
  }, []);

  /* ================= ADD ================= */

  const addWarehouse = async () => {
    if (!form.name.trim())
      return toast.error("Warehouse name is required");

    try {
      const payload = {
        ...form,
        capacity: Number(form.capacity) || 0,
        currentStock: Number(form.currentStock) || 0,
      };

      const { data } = await API.post(
        "/warehouses",
        payload
      );

      if (data.success) {
        toast.success(data.message);

        setForm(INITIAL_FORM);

        fetchWarehouses();
      }
    } catch (err) {
      console.error(err);

      toast.error(
        err.response?.data?.message ||
          "Warehouse creation failed"
      );
    }
  };

  /* ================= UPDATE ================= */

  const updateWarehouse = async () => {
    if (!editingId) return;

    if (!form.name.trim())
      return toast.error("Warehouse name is required");

    try {
      const payload = {
        ...form,
        capacity: Number(form.capacity) || 0,
        currentStock: Number(form.currentStock) || 0,
      };

      const { data } = await API.put(
        `/warehouses/${editingId}`,
        payload
      );

      if (data.success) {
        toast.success(data.message);

        setEditingId(null);

        setForm(INITIAL_FORM);

        fetchWarehouses();
      }
    } catch (err) {
      console.error(err);

      toast.error(
        err.response?.data?.message ||
          "Failed to update warehouse"
      );
    }
  };

  /* ================= DELETE ================= */

  const deleteWarehouse = async (id) => {
    if (!window.confirm("Delete this warehouse?"))
      return;

    try {
      const { data } = await API.delete(
        `/warehouses/${id}`
      );

      if (data.success) {
        toast.success(data.message);

        if (editingId === id) {
          setEditingId(null);
          setForm(INITIAL_FORM);
        }

        fetchWarehouses();
      }
    } catch (err) {
      console.error(err);

      toast.error(
        err.response?.data?.message ||
          "Failed to delete warehouse"
      );
    }
  };

  /* ================= EDIT ================= */

  const handleEdit = (warehouse) => {
    setEditingId(warehouse._id);

    setForm({
      ...INITIAL_FORM,
      ...warehouse,
      capacity: Number(warehouse.capacity || 0),
      currentStock: Number(
        warehouse.currentStock || 0
      ),
    });

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  };

  /* ================= CANCEL ================= */

  const cancelEdit = () => {
    setEditingId(null);
    setForm(INITIAL_FORM);
  };

  /* ================= FILTER ================= */

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();

    return warehouses.filter((w) => {
      return (
        w.name?.toLowerCase().includes(q) ||
        w.code?.toLowerCase().includes(q) ||
        w.location?.toLowerCase().includes(q) ||
        w.manager?.toLowerCase().includes(q) ||
        w.city?.toLowerCase().includes(q) ||
        w.state?.toLowerCase().includes(q)
      );
    });
  }, [warehouses, search]);

  /* ================= KPI ================= */

  const totalWarehouses = warehouses.length;

  const activeWarehouses = warehouses.filter(
    (w) => w.status === "Active"
  ).length;

  const inactiveWarehouses = warehouses.filter(
    (w) => w.status === "Inactive"
  ).length;

  const totalCapacity = warehouses.reduce(
    (sum, w) => sum + Number(w.capacity || 0),
    0
  );

  const totalCurrentStock = warehouses.reduce(
    (sum, w) => sum + Number(w.currentStock || 0),
    0
  );

  const primaryWarehouses = warehouses.filter(
    (w) => w.isPrimary
  ).length;

  const lastAdded =
    warehouses.length > 0
      ? new Date(
          [...warehouses].sort(
            (a, b) =>
              new Date(b.createdAt) -
              new Date(a.createdAt)
          )[0].createdAt
        ).toLocaleDateString()
      : "-";

  // RETURN STARTS HERE
  /* ================= UI ================= */
  return (
    <div className="p-6 space-y-8 bg-gradient-to-br from-slate-50 via-white to-slate-100">

      {/* ============ WAREHOUSE COMMAND CENTER ============ */}
      <motion.section
        initial={shouldReduceMotion ? false : { opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.7 }}
        className="relative isolate overflow-hidden rounded-[2rem] border border-slate-800 bg-[#071426] text-white shadow-2xl shadow-slate-300/50"
      >
        {/* Technical grid */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-[0.13]"
          style={{
            backgroundImage:
              "linear-gradient(rgba(56,189,248,.35) 1px, transparent 1px), linear-gradient(90deg, rgba(56,189,248,.35) 1px, transparent 1px)",
            backgroundSize: "38px 38px"
          }}
        />

        <div className="pointer-events-none absolute -right-28 -top-32 h-96 w-96 rounded-full bg-cyan-500/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-40 left-1/4 h-96 w-96 rounded-full bg-indigo-500/15 blur-3xl" />

        {/* Moving scan beam */}
        {!shouldReduceMotion && (
          <motion.div
            aria-hidden="true"
            className="pointer-events-none absolute left-0 right-0 top-0 h-32 bg-gradient-to-b from-transparent via-cyan-400/[0.07] to-transparent"
            animate={{ y: ["-130%", "650%"] }}
            transition={{ duration: 9, repeat: Infinity, ease: "linear" }}
          />
        )}

        <div className="relative grid gap-10 p-7 sm:p-9 xl:grid-cols-[1.2fr_.8fr] xl:p-11">
          <div className="flex flex-col justify-center">
            <div className="mb-6 flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-2 rounded-full border border-cyan-400/25 bg-cyan-400/10 px-4 py-2 text-[11px] font-bold tracking-[0.2em] text-cyan-300">
                <Warehouse size={15} />
                ERP · INVENTORY INTELLIGENCE
              </span>
              <span className="inline-flex items-center gap-2 rounded-full border border-emerald-400/20 bg-emerald-400/10 px-3 py-2 text-xs font-semibold text-emerald-300">
                <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
                MODULE ACTIVE
              </span>
            </div>

            <p className="mb-3 text-xs font-semibold uppercase tracking-[0.3em] text-slate-400">
              Intelligent storage infrastructure
            </p>

            <h1 className="max-w-2xl text-3xl font-black leading-tight tracking-tight sm:text-5xl">
              Warehouse
              <span className="block bg-gradient-to-r from-cyan-300 via-sky-400 to-indigo-400 bg-clip-text text-transparent">
                Command Center
              </span>
            </h1>

            <p className="mt-5 max-w-xl text-sm leading-7 text-slate-300 sm:text-base">
              Manage storage locations, monitor inventory distribution and
              oversee warehouse operations through one unified ERP workspace.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <button
                onClick={fetchWarehouses}
                disabled={loading}
                className="inline-flex items-center gap-3 rounded-xl border border-cyan-300/30 bg-cyan-300 px-6 py-3.5 text-sm font-bold text-slate-950 shadow-lg shadow-cyan-500/20 transition hover:-translate-y-1 hover:bg-cyan-200 disabled:opacity-60"
              >
                <RefreshCcw size={17} className={loading ? "animate-spin" : ""} />
                {loading ? "Refreshing..." : "Refresh Inventory"}
              </button>

              <span className="rounded-xl border border-white/10 bg-white/[0.05] px-4 py-3 text-xs text-slate-300">
                <span className="font-bold text-white">Multi-location</span>
                <span className="mx-2 text-slate-600">/</span>
                Inventory control
              </span>
            </div>

            <div className="mt-9 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                ["01", "Multi Location"],
                ["02", "Stock Visibility"],
                ["03", "Product Linked"],
                ["04", "Stock Control"]
              ].map(([number, label], index) => (
                <motion.div
                  key={number}
                  initial={shouldReduceMotion ? false : { opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: shouldReduceMotion ? 0 : 0.15 + index * 0.1 }}
                  whileHover={shouldReduceMotion ? undefined : { y: -5 }}
                  className="rounded-xl border border-white/10 bg-white/[0.055] p-3 backdrop-blur-xl"
                >
                  <span className="text-[10px] font-bold tracking-widest text-cyan-400">{number}</span>
                  <p className="mt-2 text-xs font-semibold text-slate-200">{label}</p>
                </motion.div>
              ))}
            </div>
          </div>

          {/* Warehouse network visualization */}
          <div className="relative flex min-h-[280px] items-center justify-center overflow-hidden rounded-3xl border border-cyan-300/15 bg-slate-900/60 p-5 backdrop-blur-xl sm:min-h-[340px]">
            <div className="absolute left-5 top-5 text-[10px] font-bold tracking-[0.25em] text-cyan-300/70">
              WAREHOUSE NETWORK / LIVE VIEW
            </div>

            <div className="absolute right-5 top-5 flex items-center gap-2 text-[10px] text-slate-400">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-cyan-400" />
              SYSTEM ONLINE
            </div>

            <svg viewBox="0 0 360 250" className="relative z-10 w-full max-w-[390px]" fill="none" aria-hidden="true">
              <defs>
                <linearGradient id="warehouseLine" x1="0" y1="0" x2="1" y2="1">
                  <stop stopColor="#22D3EE" />
                  <stop offset="1" stopColor="#6366F1" />
                </linearGradient>
              </defs>
              <path d="M180 120 L80 65 M180 120 L280 65 M180 120 L80 190 M180 120 L280 190" stroke="url(#warehouseLine)" strokeWidth="2" strokeDasharray="6 7" />
              <path d="M180 120 L180 35" stroke="#22D3EE" strokeWidth="1.5" strokeDasharray="4 6" opacity=".6" />
              {[[80,65],[280,65],[80,190],[280,190],[180,35]].map(([x,y],i) => (
                <g key={i}>
                  <circle cx={x} cy={y} r="22" fill="#0E7490" fillOpacity=".16" stroke="#22D3EE" strokeOpacity=".65" />
                  <circle cx={x} cy={y} r="6" fill="#67E8F9" />
                  <circle cx={x} cy={y} r="12" stroke="#67E8F9" strokeOpacity=".25" />
                </g>
              ))}
              <rect x="137" y="77" width="86" height="86" rx="22" fill="#0E7490" fillOpacity=".22" stroke="#67E8F9" strokeOpacity=".8" />
              <path d="M157 111 L180 95 L203 111 V140 H157 V111Z" stroke="#67E8F9" strokeWidth="3" strokeLinejoin="round" />
              <path d="M172 140 V120 H188 V140" stroke="#67E8F9" strokeWidth="3" />
              <circle cx="180" cy="120" r="53" stroke="#22D3EE" strokeOpacity=".16" strokeDasharray="3 7" />
            </svg>

            {!shouldReduceMotion && (
              <motion.div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-8 top-0 h-20 bg-gradient-to-b from-transparent via-cyan-300/10 to-transparent"
                animate={{ y: [0, 240] }}
                transition={{ duration: 4.5, repeat: Infinity, ease: "linear" }}
              />
            )}

            <div className="absolute bottom-4 left-4 right-4 grid grid-cols-3 gap-2">
              {[
                ["NETWORK", "Connected"],
                ["INVENTORY", "Monitored"],
                ["OPERATIONS", "Managed"]
              ].map(([label, value]) => (
                <div key={label} className="rounded-lg border border-white/10 bg-black/20 p-2 text-center">
                  <p className="text-[8px] font-bold tracking-widest text-slate-500">{label}</p>
                  <p className="mt-1 text-[10px] font-semibold text-cyan-200">{value}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </motion.section>

      {/* ============ WAREHOUSE PERFORMANCE METRICS ============ */}

      {/* ============ PREMIUM KPI DASHBOARD ============ */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
        {[
          {
            label: "Total Warehouses",
            value: totalWarehouses,
            detail: "Registered storage locations",
            icon: <Warehouse size={23} />,
            tone: "cyan",
            suffix: "LOCATIONS"
          },
          {
            label: "Active Warehouses",
            value: activeWarehouses,
            detail: "Currently operational locations",
            icon: <CheckCircle size={23} />,
            tone: "emerald",
            suffix: "OPERATIONAL"
          },
          {
            label: "Latest Warehouse",
            value: lastAdded,
            detail: "Most recently created location",
            icon: <MapPin size={23} />,
            tone: "violet",
            suffix: "LAST CREATED"
          }
        ].map((item, index) => (
          <motion.div
            key={item.label}
            initial={shouldReduceMotion ? false : { opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: shouldReduceMotion ? 0 : index * 0.12 }}
            whileHover={shouldReduceMotion ? undefined : { y: -7, scale: 1.015 }}
            className="group relative overflow-hidden rounded-3xl border border-slate-200 bg-white p-6 shadow-lg shadow-slate-200/60 transition-shadow hover:shadow-2xl"
          >
            <div className={`absolute -right-12 -top-12 h-40 w-40 rounded-full blur-3xl transition-opacity duration-500 group-hover:opacity-90 ${
              item.tone === "cyan" ? "bg-cyan-400/20" :
              item.tone === "emerald" ? "bg-emerald-400/20" : "bg-violet-400/20"
            }`} />

            <div className="relative flex items-start justify-between">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-slate-500">
                  {item.label}
                </p>
                <motion.p
                  initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: shouldReduceMotion ? 0 : 0.2 + index * 0.12 }}
                  className={`mt-5 font-black tracking-tight text-slate-900 ${
                    index === 2 ? "text-2xl sm:text-3xl" : "text-5xl"
                  }`}
                >
                  {item.value}
                </motion.p>
                <p className="mt-2 text-sm text-slate-500">{item.detail}</p>
              </div>

              <div className={`flex h-14 w-14 items-center justify-center rounded-2xl border shadow-inner transition duration-300 group-hover:rotate-6 ${
                item.tone === "cyan" ? "border-cyan-200 bg-cyan-50 text-cyan-600" :
                item.tone === "emerald" ? "border-emerald-200 bg-emerald-50 text-emerald-600" :
                "border-violet-200 bg-violet-50 text-violet-600"
              }`}>
                {item.icon}
              </div>
            </div>

            <div className="relative mt-7 flex items-center justify-between border-t border-slate-100 pt-4">
              <span className="text-[10px] font-bold tracking-[0.2em] text-slate-400">
                {item.suffix}
              </span>
              <span className={`h-2 w-2 rounded-full ${
                item.tone === "cyan" ? "bg-cyan-500" :
                item.tone === "emerald" ? "bg-emerald-500" : "bg-violet-500"
              }`} />
            </div>
          </motion.div>
        ))}
      </div>
     {/* ================= PREMIUM ADD + SEARCH PANEL ================= */}
<motion.section
  initial={shouldReduceMotion ? false : { opacity: 0, y: 18 }}
  animate={{ opacity: 1, y: 0 }}
  transition={{ duration: 0.5, delay: 0.14 }}
  className="relative overflow-hidden rounded-3xl border border-slate-200 bg-white p-6 shadow-xl"
>

  {/* Header */}
  <div className="flex flex-col gap-3 mb-6 md:flex-row md:items-center md:justify-between">

    <div>
      <h3 className="text-xl font-bold text-slate-900">
        Create Warehouse
      </h3>

      <p className="mt-1 text-sm text-slate-500">
        Add new storage locations and manage warehouse information.
      </p>
    </div>


    <div className="px-4 py-2 text-xs font-semibold text-indigo-700 rounded-full bg-indigo-50">
      Warehouse Setup
    </div>

  </div>



 {/* ================= PREMIUM WAREHOUSE FORM ================= */}
<div className="relative p-8 overflow-hidden border shadow-2xl bg-gradient-to-br from-white via-slate-50 to-indigo-50 rounded-3xl border-slate-200">

  <div className="absolute w-64 h-64 rounded-full -top-20 -right-20 bg-indigo-500/10 blur-3xl" />
  <div className="absolute w-64 h-64 rounded-full -bottom-20 -left-20 bg-violet-500/10 blur-3xl" />

  <div className="relative">

    <div className="flex items-center justify-between mb-8">

      <div>
        <h3 className="text-2xl font-bold text-slate-900">
          {editingId ? "Update Warehouse" : "Create Warehouse"}
        </h3>

        <p className="mt-2 text-sm text-slate-500">
          Configure warehouse information, storage capacity and operational details.
        </p>
      </div>

      <div className="px-4 py-2 text-xs font-bold text-indigo-700 bg-indigo-100 rounded-full">
        ERP Warehouse Setup
      </div>

    </div>

    <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-4">

      {/* Warehouse Name */}
      <div>
        <label className="block mb-2 text-xs font-bold uppercase text-slate-600">
          Warehouse Name *
        </label>

        <input
          value={form.name}
          onChange={(e)=>setForm({...form,name:e.target.value})}
          placeholder="Main Warehouse"
          className="w-full px-4 py-3 transition bg-white border rounded-xl border-slate-300 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
        />
      </div>

      {/* Code */}
      <div>
        <label className="block mb-2 text-xs font-bold uppercase text-slate-600">
          Warehouse Code
        </label>

        <input
          value={form.code}
          onChange={(e)=>setForm({...form,code:e.target.value})}
          placeholder="WH-001"
          className="w-full px-4 py-3 transition bg-white border rounded-xl border-slate-300 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
        />
      </div>

      {/* Location */}
      <div>
        <label className="block mb-2 text-xs font-bold uppercase text-slate-600">
          Location
        </label>

        <input
          value={form.location}
          onChange={(e)=>setForm({...form,location:e.target.value})}
          placeholder="Coimbatore"
          className="w-full px-4 py-3 transition bg-white border rounded-xl border-slate-300 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
        />
      </div>

      {/* Manager */}
      <div>
        <label className="block mb-2 text-xs font-bold uppercase text-slate-600">
          Manager
        </label>

        <input
          value={form.manager}
          onChange={(e)=>setForm({...form,manager:e.target.value})}
          placeholder="Manager Name"
          className="w-full px-4 py-3 transition bg-white border rounded-xl border-slate-300 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
        />
      </div>

      {/* Capacity */}
      <div>
        <label className="block mb-2 text-xs font-bold uppercase text-slate-600">
          Capacity
        </label>

        <input
          type="number"
          value={form.capacity}
          onChange={(e)=>setForm({...form,capacity:e.target.value})}
          placeholder="10000"
          className="w-full px-4 py-3 transition bg-white border rounded-xl border-slate-300 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
        />
      </div>

      {/* Current Stock */}
      <div>
        <label className="block mb-2 text-xs font-bold uppercase text-slate-600">
          Current Stock
        </label>

        <input
          type="number"
          value={form.currentStock}
          onChange={(e)=>setForm({...form,currentStock:e.target.value})}
          placeholder="3500"
          className="w-full px-4 py-3 transition bg-white border rounded-xl border-slate-300 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
        />
      </div>

      {/* Status */}
      <div>
        <label className="block mb-2 text-xs font-bold uppercase text-slate-600">
          Status
        </label>

        <select
          value={form.status}
          onChange={(e)=>setForm({...form,status:e.target.value})}
          className="w-full px-4 py-3 transition bg-white border rounded-xl border-slate-300 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
        >
          <option>Active</option>
          <option>Inactive</option>
          <option>Maintenance</option>
        </select>
      </div>

      {/* Primary */}
      <div className="flex items-center pt-8">

        <label className="flex items-center gap-3 font-medium cursor-pointer text-slate-700">

          <input
            type="checkbox"
            checked={form.isPrimary}
            onChange={(e)=>
              setForm({...form,isPrimary:e.target.checked})
            }
            className="w-5 h-5 accent-indigo-600"
          />

          Primary Warehouse

        </label>

      </div>

    </div>

    <div className="flex flex-wrap gap-4 mt-8">

      <button
        onClick={editingId ? updateWarehouse : addWarehouse}
        className="flex items-center gap-2 px-8 py-3 font-semibold text-white transition-all shadow-xl rounded-xl bg-gradient-to-r from-indigo-600 via-violet-600 to-purple-600 hover:scale-105"
      >
        {editingId ? (
          <>
            <Edit size={18}/>
            Update Warehouse
          </>
        ) : (
          <>
            <Plus size={18}/>
            Create Warehouse
          </>
        )}
      </button>

      {editingId && (
        <button
          onClick={()=>{
            setEditingId(null);
            setForm(INITIAL_FORM);
          }}
          className="px-8 py-3 font-semibold transition bg-white border shadow rounded-xl border-slate-300 hover:bg-slate-100"
        >
          Cancel
        </button>
      )}

    </div>

  </div>

</div>




  {/* Search */}
  <div className="relative mt-6">


    <Search
      size={18}
      className="absolute text-slate-400 left-4 top-3.5"
    />


    <input
      placeholder="Search warehouse name, location or code..."
      value={search}
      onChange={(e)=>setSearch(e.target.value)}
      className="w-full py-3 pl-12 pr-4 transition border outline-none rounded-2xl border-slate-200 focus:ring-4 focus:ring-indigo-100 focus:border-indigo-500"
    />


  </div>


</motion.section>

      {/* ================= PREMIUM WAREHOUSE TABLE ================= */}

<motion.section
  initial={shouldReduceMotion ? false : { opacity: 0, y: 18 }}
  animate={{ opacity: 1, y: 0 }}
  transition={{ duration: 0.5, delay: 0.2 }}
  className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl shadow-slate-200/70"
>


  {/* HEADER */}

  <div className="relative px-6 py-6 overflow-hidden bg-gradient-to-r from-slate-950 via-slate-900 to-indigo-950">


    <div className="absolute rounded-full w-72 h-72 bg-indigo-500/20 blur-3xl -top-32 -right-20"/>


    <div className="relative flex flex-col gap-4 md:flex-row md:items-center md:justify-between">


      <div>


        <div className="inline-flex items-center gap-2 px-3 py-1 text-xs font-semibold text-indigo-200 rounded-full bg-white/10">

          <Warehouse size={14}/>

          Inventory Locations

        </div>



        <h2 className="mt-3 text-2xl font-bold text-white ">
          Warehouse Directory
        </h2>



        <p className="mt-1 text-sm text-slate-300">
          Manage storage locations, managers and operational status.
        </p>


      </div>



      <div className="px-5 py-3 border rounded-2xl bg-white/10 border-white/10 backdrop-blur">


        <p className="text-xs text-slate-300">
          Total Locations
        </p>


        <p className="mt-1 text-3xl font-bold text-white ">
          {filtered.length}
        </p>


      </div>


    </div>


  </div>





  {/* ================= TABLE CONTENT ================= */}

{loading ? (
  <LoadingState text="Loading warehouses..." />
) : filtered.length === 0 ? (
  <EmptyState text="No warehouses found" />
) : (
  <div className="overflow-x-auto">

    <table className="min-w-full">

      {/* ================= HEADER ================= */}

      <thead className="sticky top-0 z-10 bg-slate-100">

        <tr className="text-xs font-semibold tracking-wider uppercase text-slate-600">

          <Th>Warehouse</Th>
          <Th>Code</Th>
          <Th>Location</Th>
          <Th>Manager</Th>
          <Th>Stock</Th>
          <Th>Status</Th>
          <Th>Created</Th>
          <Th className="text-right">Actions</Th>

        </tr>

      </thead>

      {/* ================= BODY ================= */}

      <tbody>

        {filtered.map((w, index) => {

          const stock = Number(w.currentStock || 0);
          const capacity = Number(w.capacity || 0);

          const percentage =
            capacity > 0
              ? Math.min((stock / capacity) * 100, 100)
              : 0;

          return (

            <tr
              key={w._id}
              className={`group border-b border-slate-100 transition-all duration-300 hover:bg-cyan-50/60 ${
                index % 2 === 0
                  ? "bg-white"
                  : "bg-slate-50/40"
              }`}
            >

              {/* Warehouse */}

              <Td>

                <div className="flex items-center gap-4">

                  <div className="flex items-center justify-center w-12 h-12 text-lg font-bold text-white shadow-lg rounded-2xl bg-gradient-to-br from-indigo-600 via-violet-600 to-purple-600">

                    {w.name?.charAt(0)?.toUpperCase()}

                  </div>

                  <div>

                    <div className="flex items-center gap-2">

                      <p className="font-bold text-slate-900">
                        {w.name}
                      </p>

                      {w.isPrimary && (

                        <span className="px-2 py-1 text-[10px] rounded-full font-bold bg-yellow-100 text-yellow-700">

                          PRIMARY

                        </span>

                      )}

                    </div>

                    <p className="mt-1 text-xs text-slate-400">

                      Warehouse Facility

                    </p>

                  </div>

                </div>

              </Td>

              {/* Code */}

              <Td>

                <span className="inline-flex px-3 py-1 font-semibold text-indigo-700 rounded-xl bg-indigo-50">

                  {w.code || `WH-${w._id.slice(-4).toUpperCase()}`}

                </span>

              </Td>

              {/* Location */}

              <Td>

                <div>

                  <div className="flex items-center gap-2">

                    <MapPin
                      size={15}
                      className="text-indigo-500"
                    />

                    <span className="font-medium">

                      {w.location || "-"}

                    </span>

                  </div>

                  <p className="mt-1 text-xs text-slate-400">

                    {[w.city, w.state, w.country]
                      .filter(Boolean)
                      .join(", ")}

                  </p>

                </div>

              </Td>

              {/* Manager */}

              <Td>

                <div className="flex items-center gap-3">

                  <div className="flex items-center justify-center w-10 h-10 rounded-full bg-slate-100">

                    <User
                      size={16}
                      className="text-slate-500"
                    />

                  </div>

                  <div>

                    <p className="font-semibold">

                      {w.manager || "Not Assigned"}

                    </p>

                    <p className="text-xs text-slate-400">

                      Warehouse Manager

                    </p>

                  </div>

                </div>

              </Td>

              {/* Stock */}

              {/* Stock */}

<Td>
  <div className="w-52">

    <div className="flex items-center justify-between text-sm font-semibold">
      <span>{stock.toLocaleString()} Units</span>
      <span>{capacity.toLocaleString()} Max</span>
    </div>

    <div className="h-2 mt-2 overflow-hidden rounded-full bg-slate-200">
      <div
        className={`h-full rounded-full transition-all duration-500 ${
          percentage >= 90
            ? "bg-red-500"
            : percentage >= 70
            ? "bg-yellow-500"
            : "bg-emerald-500"
        }`}
        style={{
          width: `${percentage}%`,
        }}
      />
    </div>

    <div className="flex justify-between mt-2 text-xs">
      <span className="font-semibold text-slate-600">
        {percentage.toFixed(1)}% Used
      </span>

      <span className="text-slate-500">
        {Math.max(capacity - stock, 0).toLocaleString()} Free
      </span>
    </div>

  </div>
</Td>

              {/* Status */}

              <Td>
  <span
    className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold ${
      w.status === "Inactive"
        ? "bg-red-100 text-red-700"
        : w.status === "Maintenance"
        ? "bg-yellow-100 text-yellow-700"
        : "bg-emerald-100 text-emerald-700"
    }`}
  >
    <span
      className={`w-2.5 h-2.5 rounded-full ${
        w.status === "Inactive"
          ? "bg-red-500"
          : w.status === "Maintenance"
          ? "bg-yellow-500"
          : "bg-emerald-500"
      }`}
    />

    {w.status}
  </span>
</Td>

              {/* Created */}

              <Td>

                <div>

                  <p className="font-medium">

                    {new Date(
                      w.createdAt
                    ).toLocaleDateString()}

                  </p>

                  <p className="text-xs text-slate-400">

                    Created

                  </p>

                </div>

              </Td>

              {/* Actions */}

              <Td className="text-right">

                <div className="flex justify-end gap-2 transition opacity-70 group-hover:opacity-100">

                 <button
  onClick={() => {
    setEditingId(w._id);
    setForm({ ...w });
  }}
  className="p-2 text-indigo-600 transition rounded-xl bg-indigo-50 hover:bg-indigo-600 hover:text-white"
  title="Edit Warehouse"
>
  <Edit size={17} />
</button>



                  <button
                    onClick={() => deleteWarehouse(w._id)}
                    className="p-2 text-red-600 transition-all rounded-xl hover:bg-red-100 hover:scale-110"
                    title="Delete Warehouse"
                  >

                    <Trash2 size={17} />

                  </button>

                </div>

              </Td>

            </tr>

          );

        })}

      </tbody>

    </table>

  </div>
)}
</motion.section>
</div>

  );
}

/* ================= PREMIUM SMALL COMPONENTS ================= */

function Feature({ text }) {
  return (
    <div className="flex items-center gap-3 p-4 transition border rounded-2xl bg-white/10 border-white/10 backdrop-blur-xl hover:bg-white/20">

      <div className="flex items-center justify-center rounded-full w-7 h-7 bg-indigo-500/20">
        <div className="w-2 h-2 bg-indigo-400 rounded-full" />
      </div>

      <p className="text-sm font-medium text-slate-200">
        {text}
      </p>

    </div>
  );
}



function Kpi({ title, value, icon: Icon }) {

  return (

    <div className="relative p-6 overflow-hidden transition-all duration-300 bg-white border shadow-sm group rounded-3xl border-slate-200 hover:-translate-y-1 hover:shadow-xl">


      {/* Glow */}
      <div className="absolute w-24 h-24 transition bg-indigo-100 rounded-full -top-10 -right-10 group-hover:scale-125" />


      <div className="relative flex items-center justify-between">


        <div>

          <p className="text-xs font-semibold tracking-wider uppercase text-slate-500">
            {title}
          </p>


          <p className="mt-3 text-3xl font-bold text-slate-900">
            {value}
          </p>


        </div>



        <div className="flex items-center justify-center text-white shadow-lg w-14 h-14 rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600">

          <Icon size={26}/>

        </div>


      </div>


    </div>

  );

}



const Th = ({ children, className = "" }) => (

  <th
    className={`px-5 py-4 text-xs font-semibold tracking-wider text-left uppercase text-slate-500 ${className}`}
  >

    {children}

  </th>

);



const Td = ({ children, className = "" }) => (

  <td
    className={`px-5 py-4 text-sm text-slate-700 ${className}`}
  >

    {children}

  </td>

);



const LoadingState = ({ text }) => (

  <div className="flex flex-col items-center justify-center gap-3 p-10 text-slate-500">

    <div className="w-8 h-8 border-4 border-indigo-200 rounded-full border-t-indigo-600 animate-spin" />

    <p className="text-sm font-medium">
      {text}
    </p>

  </div>

);



const EmptyState = ({ text }) => (

  <div className="flex flex-col items-center justify-center gap-3 p-12 text-center">

    <div className="flex items-center justify-center w-16 h-16 rounded-full bg-slate-100">

      <Warehouse size={30} className="text-slate-400" />

    </div>


    <p className="font-medium text-slate-600">
      {text}
    </p>


    <p className="text-sm text-slate-400">
      Create a warehouse or adjust your search filters.
    </p>

  </div>

);
