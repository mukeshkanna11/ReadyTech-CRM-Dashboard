import { useEffect, useMemo, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import {
  Truck,
  Plus,
  Trash2,
  Edit,
  Search,
  RefreshCcw,
  Package,
  CheckCircle,
  AlertCircle,
  Phone,
} from "lucide-react";
import API from "../../services/api";
import toast from "react-hot-toast";

export default function Vendors() {
  const shouldReduceMotion = useReducedMotion();
  const [vendors, setVendors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState("");
  const [contact, setContact] = useState("");
  const [search, setSearch] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);

  /* ================= FETCH ================= */
  const fetchVendors = async () => {
    try {
      setLoading(true);
      const res = await API.get("/vendors");
      setVendors(res.data || []);
    } catch (err) {
      toast.error("Failed to fetch vendors");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchVendors();
  }, []);

  /* ================= FORM HELPERS ================= */
  const resetForm = () => {
    setEditingId(null);
    setName("");
    setContact("");
  };

  const openEdit = (v) => {
    setEditingId(v._id);
    setName(v.name || "");
    setContact(v.phone || "");
  };

  /* ================= ADD / UPDATE ================= */
  const addVendor = async () => {
    if (!name.trim()) return toast.error("Vendor name required");

    // Vendor model fields: name, email, phone, address
    const payload = {
      name: name.trim(),
      phone: contact.trim(),
    };

    try {
      setSaving(true);

      if (editingId) {
        await API.put(`/vendors/${editingId}`, payload);
        toast.success("Vendor updated");
      } else {
        await API.post("/vendors", payload);
        toast.success("Vendor added");
      }

      resetForm();
      fetchVendors();
    } catch (err) {
      toast.error(
        err?.response?.data?.message ||
          (editingId ? "Failed to update vendor" : "Failed to add vendor")
      );
    } finally {
      setSaving(false);
    }
  };

  /* ================= DELETE ================= */
  const deleteVendor = async (id) => {
    if (!confirm("Delete this vendor?")) return;
    try {
      await API.delete(`/vendors/${id}`);
      toast.success("Vendor removed");
      if (editingId === id) resetForm();
      fetchVendors();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Delete failed");
    }
  };

  /* ================= DATA ================= */
  const filtered = useMemo(
    () =>
      vendors.filter((v) =>
        (v.name || "").toLowerCase().includes(search.toLowerCase())
      ),
    [vendors, search]
  );

  const total = vendors.length;
  const active = vendors.filter((v) => v.phone).length;
  const incomplete = total - active;

  /* ================= UI ================= */
  return (
    <div className="space-y-4">


      {/* ================= PROCUREMENT ATELIER / VENDOR PORTFOLIO ================= */}
      <motion.section
        initial={shouldReduceMotion ? false : { opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
        className="relative overflow-hidden rounded-[28px] border border-[#DCE7DE] bg-[#F5F7F1] p-6 text-[#173B2D] shadow-sm sm:p-9"
      >
        <div className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full bg-[#C9DDC7]/60 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-28 left-1/3 h-64 w-64 rounded-full bg-[#E9D9BF]/60 blur-3xl" />

        <div className="relative z-10 grid gap-8 xl:grid-cols-[1.15fr_.85fr] xl:items-center">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-[#BFD3C1] bg-white/75 px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-[.2em] text-[#47745A]">
              <span className="h-2 w-2 rounded-full bg-[#3D9A68]" />
              Procurement · Partner directory
            </div>

            <h1 className="mt-5 max-w-2xl text-4xl font-black leading-[1.08] tracking-tight text-[#173B2D] sm:text-5xl">
              Better partners.
              <span className="block font-serif font-medium italic text-[#65906B]">
                Stronger business.
              </span>
            </h1>

            <p className="mt-5 max-w-xl text-sm leading-7 text-[#637568] sm:text-base">
              Your supplier relationships deserve more than a spreadsheet.
              Keep vendor contacts, availability and procurement records organized
              in one beautifully simple workspace.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <button
                onClick={resetForm}
                className="inline-flex items-center gap-2 rounded-xl bg-[#194B37] px-5 py-3 text-sm font-bold text-white shadow-lg shadow-[#194B37]/15 transition duration-300 hover:-translate-y-1 hover:bg-[#236347]"
              >
                <Plus size={17} />
                Create Vendor Profile
              </button>
              <button
                onClick={fetchVendors}
                disabled={loading}
                className="inline-flex items-center gap-2 rounded-xl border border-[#C9D8CA] bg-white/80 px-5 py-3 text-sm font-semibold text-[#315A43] transition hover:border-[#7EA889] hover:bg-white disabled:opacity-50"
              >
                <RefreshCcw size={16} className={loading ? "animate-spin" : ""} />
                Sync Directory
              </button>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-[#D9E4D8] pt-5">
              <div>
                <p className="text-2xl font-black tabular-nums text-[#194B37]">{total}</p>
                <p className="text-[10px] font-bold uppercase tracking-[.15em] text-[#829184]">Supplier profiles</p>
              </div>
              <div className="h-9 w-px bg-[#D5E0D4]" />
              <div>
                <p className="text-2xl font-black tabular-nums text-[#39815A]">{active}</p>
                <p className="text-[10px] font-bold uppercase tracking-[.15em] text-[#829184]">Available partners</p>
              </div>
              <div className="h-9 w-px bg-[#D5E0D4]" />
              <div>
                <p className="text-2xl font-black tabular-nums text-[#B77A3C]">{incomplete}</p>
                <p className="text-[10px] font-bold uppercase tracking-[.15em] text-[#829184]">Profiles to complete</p>
              </div>
            </div>
          </div>

          <motion.div
            initial={shouldReduceMotion ? false : { opacity: 0, x: 22 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.15, duration: 0.65 }}
            className="relative mx-auto w-full max-w-[440px]"
          >
            <div className="overflow-hidden rounded-[24px] border border-[#E1E8DD] bg-white p-5 shadow-[0_24px_70px_-35px_rgba(35,73,49,.35)] sm:p-6">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-[.2em] text-[#8A9A8B]">Your procurement desk</p>
                  <h2 className="mt-1 text-xl font-black tracking-tight text-[#1B4431]">Partner overview</h2>
                </div>
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#EAF2E8] text-[#3D7650]">
                  <Truck size={22} />
                </div>
              </div>

              <div className="mt-6 rounded-2xl bg-[#F4F7F1] p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#66796A]">Supplier availability</span>
                  <span className="rounded-full bg-[#DCEEDF] px-2.5 py-1 text-[10px] font-bold text-[#34734B]">LIVE STATUS</span>
                </div>
                <div className="mt-4 flex items-end gap-2">
                  <span className="text-4xl font-black tracking-tight text-[#194B37]">{total ? Math.round((active / total) * 100) : 0}%</span>
                  <span className="pb-1 text-xs font-medium text-[#849285]">profile availability</span>
                </div>
                <div className="mt-3 h-2 overflow-hidden rounded-full bg-[#DDE7DA]">
                  <motion.div
                    initial={shouldReduceMotion ? false : { width: 0 }}
                    animate={{ width: `${total ? (active / total) * 100 : 0}%` }}
                    transition={{ duration: 1, delay: 0.25, ease: "easeOut" }}
                    className="h-full rounded-full bg-gradient-to-r from-[#3D8B5A] to-[#8BAE72]"
                  />
                </div>
                <p className="mt-2 text-[10px] text-[#829184]">Based on vendor contact information</p>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3">
                <div className="rounded-2xl border border-[#E8EDE5] p-4">
                  <div className="flex items-center gap-2 text-[#568261]"><CheckCircle size={15}/><span className="text-[10px] font-bold uppercase tracking-wider">Active</span></div>
                  <p className="mt-2 text-2xl font-black text-[#244C35]">{active}</p>
                  <p className="mt-1 text-[10px] text-[#8A978B]">With contact details</p>
                </div>
                <div className="rounded-2xl border border-[#EEE5D9] bg-[#FFFCF7] p-4">
                  <div className="flex items-center gap-2 text-[#B17A43]"><AlertCircle size={15}/><span className="text-[10px] font-bold uppercase tracking-wider">Pending</span></div>
                  <p className="mt-2 text-2xl font-black text-[#76512F]">{incomplete}</p>
                  <p className="mt-1 text-[10px] text-[#A39482]">Need contact details</p>
                </div>
              </div>

              <div className="mt-4 flex items-center gap-3 rounded-xl bg-[#194B37] px-4 py-3 text-white">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/10"><Package size={17}/></div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold">Supplier records</p>
                  <p className="mt-0.5 text-[10px] text-white/65">One directory. Clear relationships.</p>
                </div>
                <span className="text-lg text-[#B9D6B0]">✳</span>
              </div>
            </div>
            <motion.div
              animate={shouldReduceMotion ? {} : { y: [0, -5, 0] }}
              transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
              className="absolute -left-3 top-24 hidden rounded-xl border border-[#DDE7D9] bg-white px-3 py-2 shadow-lg sm:block"
            >
              <p className="text-[9px] font-bold uppercase tracking-wider text-[#849184]">Directory health</p>
              <p className="mt-1 text-xs font-extrabold text-[#34734B]">● Operational</p>
            </motion.div>
          </motion.div>
        </div>
      </motion.section>


      {/* ================= SUPPLIER PORTFOLIO METRICS ================= */}
      <motion.div
        initial="hidden"
        animate="show"
        variants={{
          hidden: {},
          show: { transition: { staggerChildren: shouldReduceMotion ? 0 : 0.09 } }
        }}
        className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        <PremiumStat title="Total Vendors" value={total} subtitle="Registered suppliers" icon={Truck} color="from-[#315F45] to-[#83A77B]" iconBg="bg-[#EAF2E8] text-[#39704D]" trend="+12%" />
        <PremiumStat title="Active Vendors" value={active} subtitle="Currently available" icon={CheckCircle} color="from-[#39815A] to-[#9ABF8B]" iconBg="bg-[#E7F2E7] text-[#39815A]" trend="+8%" />
        <PremiumStat title="Pending Setup" value={incomplete} subtitle="Incomplete profiles" icon={AlertCircle} color="from-[#B77A3C] to-[#E0B878]" iconBg="bg-[#FBF0E1] text-[#B77A3C]" trend="-2%" />
        <PremiumStat title="Products Supplied" value={vendors.reduce((sum, v) => sum + (v.productsCount || 0), 0)} subtitle="Across all vendors" icon={Package} color="from-[#527B83] to-[#9ABFC0]" iconBg="bg-[#E8F1F0] text-[#527B83]" trend="+15%" />
      </motion.div>

      {/* ================= PREMIUM ACTION BAR ================= */}
<div className="p-5 bg-white border shadow-sm rounded-2xl border-slate-200 dark:border-slate-800 dark:bg-slate-900">

  <div className="flex flex-col gap-5 xl:flex-row xl:items-end xl:justify-between">

    {/* Left */}
    <div className="grid flex-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">

      {/* Vendor Name */}
      <div>
        <label className="block mb-1 text-xs font-semibold text-slate-500">
          Vendor Name
        </label>

        <div className="relative">
          <Truck
            size={16}
            className="absolute left-3 top-3 text-slate-400"
          />

          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="ABC Suppliers"
            className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-3 text-sm outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 dark:border-slate-700 dark:bg-slate-800"
          />
        </div>
      </div>

      {/* Contact */}
      <div>
        <label className="block mb-1 text-xs font-semibold text-slate-500">
          Contact
        </label>

        <div className="relative">
          <Phone
            size={16}
            className="absolute left-3 top-3 text-slate-400"
          />

          <input
            value={contact}
            onChange={(e) => setContact(e.target.value)}
            placeholder="+91 9876543210"
            className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-3 text-sm outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 dark:border-slate-700 dark:bg-slate-800"
          />
        </div>
      </div>

      {/* Category */}
      <div>
        <label className="block mb-1 text-xs font-semibold text-slate-500">
          Category
        </label>

        <select className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 dark:border-slate-700 dark:bg-slate-800">
          <option>All Categories</option>
          <option>Electronics</option>
          <option>Furniture</option>
          <option>Hardware</option>
          <option>Food</option>
        </select>
      </div>

      {/* Status */}
      <div>
        <label className="block mb-1 text-xs font-semibold text-slate-500">
          Status
        </label>

        <select className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 dark:border-slate-700 dark:bg-slate-800">
          <option>All Status</option>
          <option>Active</option>
          <option>Pending</option>
          <option>Blocked</option>
        </select>
      </div>

    </div>

    {/* Right */}
    <div className="flex flex-wrap items-center gap-3">

      {/* Search */}
      <div className="relative w-72">

        <Search
          size={16}
          className="absolute left-3 top-3 text-slate-400"
        />

        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search vendors..."
          className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-3 text-sm outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 dark:border-slate-700 dark:bg-slate-800"
        />

      </div>

      {/* Add Button */}
      {editingId && (
        <button
          onClick={resetForm}
          className="flex items-center gap-2 rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-100"
        >
          Cancel
        </button>
      )}

      <button
        onClick={addVendor}
        disabled={saving}
        className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-5 py-2.5 text-sm font-semibold text-white shadow-lg transition-all duration-300 hover:scale-105 hover:shadow-indigo-300 disabled:opacity-50"
      >
        <Plus size={18} />
        {editingId ? "Update Vendor" : "Add Vendor"}
      </button>

    </div>

  </div>

</div>

      {/* TABLE */}
      {/* ================= PREMIUM TABLE ================= */}
<div className="overflow-hidden bg-white border shadow-sm rounded-2xl border-slate-200 dark:border-slate-800 dark:bg-slate-900">

  {loading ? (
    <Loader />
  ) : filtered.length === 0 ? (
    <Empty onAdd={resetForm} />
  ) : (
    <div className="overflow-x-auto">

      <table className="w-full text-sm">

        <thead className="bg-slate-50 dark:bg-slate-800">
          <tr>

            <Th>Vendor</Th>
            <Th>Category</Th>
            <Th>Status</Th>
            <Th>Products</Th>
            <Th>Created</Th>
            <Th>Performance</Th>
            <Th />

          </tr>
        </thead>


        <tbody>

          {filtered.map((v) => {

            const active = Boolean(v.phone);

            const initials = v.name
              ?.split(" ")
              .map((x) => x[0])
              .join("")
              .slice(0,2)
              .toUpperCase();


            return (

              <tr
                key={v._id}
                className="transition border-t hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800"
              >


                {/* Vendor */}
                <Td>

                  <div className="flex items-center gap-3">

                    <div className="flex items-center justify-center w-10 h-10 text-sm font-bold text-white rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600">
                      {initials}
                    </div>


                    <div>

                      <p className="font-semibold text-slate-800 dark:text-white">
                        {v.name}
                      </p>

                      <p className="text-xs text-slate-400">
                        {v.phone || "No contact"}
                      </p>

                    </div>

                  </div>

                </Td>



                {/* Category */}
                <Td>

                  <span className="px-3 py-1 text-xs font-medium text-indigo-700 bg-indigo-100 rounded-full">
                    Supplier
                  </span>

                </Td>



                {/* Status */}
                <Td>

                  {active ? (

                    <span className="flex items-center gap-1 px-3 py-1 text-xs font-semibold rounded-full w-fit bg-emerald-100 text-emerald-700">
                      <CheckCircle size={12}/>
                      Active
                    </span>

                  ) : (

                    <span className="flex items-center gap-1 px-3 py-1 text-xs font-semibold rounded-full w-fit bg-amber-100 text-amber-700">
                      <AlertCircle size={12}/>
                      Pending
                    </span>

                  )}

                </Td>



                {/* Products */}
                <Td>

                  <div className="flex items-center gap-2 font-medium">

                    <div className="p-2 text-blue-600 bg-blue-100 rounded-lg">
                      <Package size={15}/>
                    </div>

                    {v.productsCount || 0}

                  </div>

                </Td>



                {/* Created */}
                <Td>

                  <span className="text-slate-500">
                    {new Date(v.createdAt).toLocaleDateString()}
                  </span>

                </Td>



                {/* Performance */}
                <Td>

                  <div className="w-28">

                    <div className="flex justify-between mb-1 text-xs">

                      <span className="text-slate-500">
                        Delivery
                      </span>

                      <span className="font-semibold">
                        95%
                      </span>

                    </div>


                    <div className="h-2 overflow-hidden rounded-full bg-slate-200">

                      <div
                        className="h-full rounded-full bg-emerald-500"
                        style={{
                          width:"95%"
                        }}
                      />

                    </div>

                  </div>

                </Td>



                {/* Actions */}
                <Td>

                  <div className="flex justify-end gap-2">

                    <IconBtn
                      icon={Edit}
                      onClick={() => openEdit(v)}
                    />


                    <IconBtn
                      icon={Trash2}
                      danger
                      onClick={() => deleteVendor(v._id)}
                    />

                  </div>

                </Td>


              </tr>

            );

          })}

        </tbody>

      </table>

    </div>
  )}

</div>
    </div>
  );
}

/* ================= UI COMPONENTS ================= */

function MiniStat({ label, value, icon: Icon, color }) {
  const colors = {
    indigo: "text-indigo-600 bg-indigo-100",
    emerald: "text-emerald-600 bg-emerald-100",
    amber: "text-amber-600 bg-amber-100",
  };
  return (
    <div className="flex items-center gap-2 p-2 bg-white border rounded-lg dark:bg-slate-900 dark:border-slate-800">
      <div className={`p-1.5 rounded ${colors[color]}`}>
        <Icon size={14} />
      </div>
      <div>
        <div className="text-[11px] text-slate-500">{label}</div>
        <div className="font-semibold">{value}</div>
      </div>
    </div>
  );
}

function Badge({ text, color }) {
  const map = {
    emerald: "bg-emerald-100 text-emerald-700",
    amber: "bg-amber-100 text-amber-700",
    red: "bg-red-100 text-red-700",
    blue: "bg-blue-100 text-blue-700",
  };

  return (
    <span
      className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ${map[color]}`}
    >
      {text}
    </span>
  );
}

function IconBtn({ icon: Icon, danger, ...props }) {
  return (
    <button
      {...props}
      className={`flex h-9 w-9 items-center justify-center rounded-xl transition-all duration-200 ${
        danger
          ? "text-red-600 hover:bg-red-100 dark:hover:bg-red-900/30"
          : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
      }`}
    >
      <Icon size={16} />
    </button>
  );
}

function Th({ children }) {
  return (
    <th className="px-3 py-2 font-semibold text-left text-slate-600 dark:text-slate-300">
      {children}
    </th>
  );
}

function Td({ children }) {
  return (
    <td className="px-5 py-4">
      {children}
    </td>
  );
}


function Loader() {
  return (
    <div className="p-6 space-y-4">
      {[1, 2, 3, 4, 5].map((i) => (
        <div
          key={i}
          className="h-16 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800"
        />
      ))}
    </div>
  );
}
function Empty({ onAdd }) {
  return (
    <div className="flex flex-col items-center justify-center py-16">

      <div className="p-5 mb-5 bg-indigo-100 rounded-full dark:bg-indigo-900/30">
        <Truck className="w-10 h-10 text-indigo-600" />
      </div>

      <h3 className="text-lg font-semibold text-slate-800 dark:text-white">
        No Vendors Found
      </h3>

      <p className="mt-2 text-sm text-slate-500">
        Start by adding your first supplier or procurement partner.
      </p>

      <button
        onClick={onAdd}
        className="mt-6 rounded-xl bg-indigo-600 px-5 py-2.5 text-white transition hover:bg-indigo-700"
      >
        + Add Vendor
      </button>

    </div>
  );
}
function PremiumStat({
  title,
  value,
  subtitle,
  icon: Icon,
  color,
  iconBg,
  trend,
}) {
  const shouldReduceMotion = useReducedMotion();

  return (
    <motion.div
      variants={{
        hidden: { opacity: 0, y: 18 },
        show: { opacity: 1, y: 0, transition: { duration: 0.45, ease: "easeOut" } }
      }}
      whileHover={{ y: -5 }}
      className="group relative overflow-hidden rounded-2xl border border-[#E3E9E0] bg-white p-5 shadow-[0_8px_30px_-22px_rgba(35,73,49,.35)] transition-shadow hover:shadow-[0_18px_40px_-24px_rgba(35,73,49,.3)]"
    >
      <div className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${color}`} />
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-bold text-[#78877A]">{title}</p>
          <motion.p
            key={String(value)}
            initial={shouldReduceMotion ? false : { opacity: 0, y: 7 }}
            animate={{ opacity: 1, y: 0 }}
            className="mt-3 text-3xl font-black tracking-tight text-[#234532] tabular-nums"
          >
            {value}
          </motion.p>
          <p className="mt-1 text-[11px] text-[#929D91]">{subtitle}</p>
        </div>
        <div className={`flex h-11 w-11 items-center justify-center rounded-2xl ${iconBg} transition-transform duration-300 group-hover:rotate-6 group-hover:scale-110`}>
          <Icon size={21} />
        </div>
      </div>
      <div className="mt-5 flex items-center justify-between border-t border-[#EEF1EB] pt-3">
        <span className="rounded-full bg-[#EDF5EC] px-2.5 py-1 text-[10px] font-extrabold text-[#4A8056]">{trend}</span>
        <span className="text-[10px] font-medium text-[#9AA49A]">This Month</span>
      </div>
    </motion.div>
  );
}
