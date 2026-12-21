import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "react-hot-toast";
import { motion as Motion, useReducedMotion } from "framer-motion";
import {
  SlidersHorizontal,
  Plus,
  Minus,
  Save,
  RefreshCcw,
  Package,
  Warehouse,
  ShieldCheck,
  ArrowUpRight,
  ArrowDownRight,
  Boxes,
} from "lucide-react";
import API from "../../services/api";

const asList = (d, keys) => {
  for (const k of keys) if (Array.isArray(d?.[k])) return d[k];
  return Array.isArray(d) ? d : [];
};

export default function StockAdjustment() {
  const reduceMotion = useReducedMotion();
  const [products, setProducts] = useState([]);
  const [warehouses, setWarehouses] = useState([]);
  const [summary, setSummary] = useState([]);
  const [loading, setLoading] = useState(false);
  const inFlight = useRef(false); // blocks double-click before re-render

  const [product, setProduct] = useState("");
  const [warehouse, setWarehouse] = useState("");
  const [direction, setDirection] = useState("increase");
  const [quantity, setQuantity] = useState("");
  const [reason, setReason] = useState("");

  const loadRefs = async () => {
    try {
      const [p, w, s] = await Promise.all([
        API.get("/products"),
        API.get("/warehouses"),
        API.get("/inventory/summary"),
      ]);
      setProducts(asList(p.data, ["data"]));
      setWarehouses(asList(w.data, ["warehouses", "data"]));
      setSummary(asList(s.data, ["data"]));
    } catch {
      toast.error("Failed to load products / warehouses");
    }
  };

  useEffect(() => {
    loadRefs();
  }, []);

  const available = useMemo(() => {
    if (!product || !warehouse) return null;
    const row = summary.find(
      (s) => s.product?._id === product && s.warehouse?._id === warehouse
    );
    return row ? row.available ?? 0 : 0;
  }, [product, warehouse, summary]);

  const selectedProduct = products.find((item) => item._id === product);
  const selectedWarehouse = warehouses.find((item) => item._id === warehouse);
  const adjustmentQuantity = Number(quantity);
  const hasAdjustmentQuantity =
    Number.isFinite(adjustmentQuantity) && adjustmentQuantity > 0;
  const projected =
    available === null || !hasAdjustmentQuantity
      ? null
      : available + (direction === "increase" ? adjustmentQuantity : -adjustmentQuantity);

  const submit = async () => {
    if (inFlight.current) return;
    const qty = Number(quantity);
    if (!product || !warehouse) return toast.error("Select product and warehouse");
    if (!Number.isFinite(qty) || qty <= 0) return toast.error("Enter a valid quantity");
    if (!reason.trim()) return toast.error("A reason is required");

    const delta = direction === "increase" ? qty : -qty;
    if (delta < 0 && available !== null && qty > available)
      return toast.error(`Cannot decrease more than available (${available})`);

    try {
      inFlight.current = true;
      setLoading(true);
      await API.post("/inventory/adjust", { product, warehouse, delta, reason: reason.trim() });
      toast.success("Stock adjusted successfully");
      setQuantity("");
      setReason("");
      loadRefs();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Adjustment failed");
    } finally {
      inFlight.current = false;
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6 pb-8">
      <Motion.section
        initial={reduceMotion ? false : { opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: reduceMotion ? 0 : 0.45 }}
        className="relative isolate overflow-hidden rounded-[30px] border border-slate-800 bg-[#071426] px-6 py-8 text-white shadow-2xl sm:px-9 sm:py-10"
      >
        <div className="absolute inset-0 -z-10 opacity-25 [background-image:linear-gradient(rgba(103,232,249,.12)_1px,transparent_1px),linear-gradient(90deg,rgba(103,232,249,.12)_1px,transparent_1px)] [background-size:34px_34px]" />
        <div className="absolute -right-20 -top-28 -z-10 h-80 w-80 rounded-full bg-cyan-400/20 blur-[90px]" />
        <div className="absolute -bottom-40 left-1/3 -z-10 h-72 w-72 rounded-full bg-blue-500/20 blur-[90px]" />
        <div className="grid items-center gap-8 lg:grid-cols-[1fr_auto]">
          <div className="relative">
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-cyan-200/20 bg-cyan-100/10 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[.18em] text-cyan-100">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-300 shadow-[0_0_12px_rgba(110,231,183,.8)]" />
              Inventory control · audit-ready
            </div>
            <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Stock Adjustment Studio</h1>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-300 sm:text-base">
              Make accurate inventory corrections with a clear quantity preview and an auditable reason for every change.
            </p>
            <div className="mt-6 flex flex-wrap gap-3 text-xs text-slate-300">
              <span className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/[.06] px-3 py-2"><Package size={15} className="text-cyan-300" /> Product-level control</span>
              <span className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/[.06] px-3 py-2"><Warehouse size={15} className="text-emerald-300" /> Warehouse-aware</span>
            </div>
          </div>
          <Motion.div
            aria-hidden="true"
            animate={reduceMotion ? undefined : { y: [0, -8, 0], rotate: [0, 2, 0] }}
            transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
            className="relative mx-auto hidden h-36 w-36 place-items-center rounded-[32px] border border-cyan-100/20 bg-white/[.06] shadow-[0_0_60px_rgba(34,211,238,.15)] backdrop-blur sm:grid"
          >
            <div className="absolute inset-3 rounded-[25px] border border-dashed border-cyan-200/20" />
            <Boxes size={56} strokeWidth={1.2} className="text-cyan-200 drop-shadow-[0_0_16px_rgba(103,232,249,.5)]" />
            <span className="absolute -right-3 top-3 rounded-xl border border-emerald-200/20 bg-emerald-300/10 p-2 text-emerald-200"><ArrowUpRight size={18} /></span>
          </Motion.div>
        </div>
      </Motion.section>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.35fr)_minmax(300px,.8fr)]">
        <Motion.section
          initial={reduceMotion ? false : { opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: reduceMotion ? 0 : 0.45, delay: reduceMotion ? 0 : 0.08 }}
          className="rounded-3xl border border-slate-200 bg-white p-5 shadow-[0_20px_60px_-40px_rgba(15,23,42,.35)] sm:p-7"
        >
          <div className="mb-6 flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-[.18em] text-cyan-700">Adjustment details</p>
              <h2 className="mt-1 text-xl font-bold text-slate-900">Configure stock change</h2>
            </div>
            <div className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-slate-900 text-cyan-300"><SlidersHorizontal size={20} /></div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Product">
              <select className={INPUT} value={product} onChange={(e) => setProduct(e.target.value)}>
                <option value="">Select product…</option>
                {products.map((p) => (
                  <option key={p._id} value={p._id}>{p.name} {p.sku ? `(${p.sku})` : ""}</option>
                ))}
              </select>
            </Field>
            <Field label="Warehouse">
              <select className={INPUT} value={warehouse} onChange={(e) => setWarehouse(e.target.value)}>
                <option value="">Select warehouse…</option>
                {warehouses.map((w) => (
                  <option key={w._id} value={w._id}>{w.name}</option>
                ))}
              </select>
            </Field>
          </div>

          <div className="mt-5">
            <Field label="Adjustment direction">
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  aria-pressed={direction === "increase"}
                  onClick={() => setDirection("increase")}
                  className={`flex min-h-14 items-center justify-center gap-2 rounded-2xl border px-4 text-sm font-semibold transition focus:outline-none focus:ring-4 focus:ring-emerald-100 ${
                    direction === "increase"
                      ? "border-emerald-600 bg-gradient-to-r from-emerald-600 to-teal-500 text-white shadow-lg shadow-emerald-600/20"
                      : "border-emerald-200 bg-emerald-50/60 text-emerald-800 hover:bg-emerald-50"
                  }`}
                >
                  <Plus size={17} /> Increase stock
                </button>
                <button
                  type="button"
                  aria-pressed={direction === "decrease"}
                  onClick={() => setDirection("decrease")}
                  className={`flex min-h-14 items-center justify-center gap-2 rounded-2xl border px-4 text-sm font-semibold transition focus:outline-none focus:ring-4 focus:ring-rose-100 ${
                    direction === "decrease"
                      ? "border-rose-600 bg-gradient-to-r from-rose-600 to-red-500 text-white shadow-lg shadow-rose-600/20"
                      : "border-rose-200 bg-rose-50/60 text-rose-800 hover:bg-rose-50"
                  }`}
                >
                  <Minus size={17} /> Decrease stock
                </button>
              </div>
            </Field>
          </div>

          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <Field label="Adjustment quantity">
              <div className="relative">
                <input type="number" min="1" className={`${INPUT} pr-16`} value={quantity} onChange={(e) => setQuantity(e.target.value)} placeholder="e.g. 10" />
                <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs font-medium text-slate-400">units</span>
              </div>
            </Field>
            <div className="flex items-end">
              <div className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Selected location</p>
                <p className="mt-1 truncate text-sm font-semibold text-slate-800">{selectedWarehouse?.name || "Choose a warehouse"}</p>
              </div>
            </div>
          </div>

          <div className="mt-5">
            <Field label="Reason for adjustment">
              <textarea rows={3} className={`${INPUT} resize-none`} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Damaged goods, cycle count correction…" />
            </Field>
          </div>

          <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row">
            <button onClick={loadRefs} className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50">
              <RefreshCcw size={16} /> Refresh
            </button>
            <button
              onClick={submit}
              disabled={loading}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-700 to-cyan-600 px-5 py-3 text-sm font-bold text-white shadow-lg shadow-blue-900/20 transition hover:from-blue-800 hover:to-cyan-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Save size={16} /> {loading ? "Saving…" : "Apply Adjustment"}
            </button>
          </div>
        </Motion.section>

        <div className="space-y-6">
          <Motion.section
            key={`${product}-${warehouse}-${direction}-${quantity}`}
            initial={reduceMotion ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: reduceMotion ? 0 : 0.3 }}
            className={`overflow-hidden rounded-3xl border p-5 text-white shadow-xl sm:p-6 ${
              direction === "increase"
                ? "border-emerald-900/30 bg-gradient-to-br from-[#082b2b] via-[#0d2534] to-[#0c1a2e]"
                : "border-rose-900/30 bg-gradient-to-br from-[#321a28] via-[#202338] to-[#0c1a2e]"
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[.18em] text-slate-300">Live stock preview</p>
                <h2 className="mt-1 text-lg font-bold">Projected inventory</h2>
              </div>
              <span className={`rounded-xl p-2.5 ${direction === "increase" ? "bg-emerald-300/10 text-emerald-200" : "bg-rose-300/10 text-rose-200"}`}>
                {direction === "increase" ? <ArrowUpRight size={21} /> : <ArrowDownRight size={21} />}
              </span>
            </div>
            <div className="mt-5 rounded-2xl border border-white/10 bg-white/[.05] p-4">
              <div className="flex items-center gap-3">
                <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white/10 text-cyan-200"><Package size={19} /></div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">{selectedProduct?.name || "No product selected"}</p>
                  <p className="truncate text-xs text-slate-400">{selectedWarehouse?.name || "No warehouse selected"}</p>
                </div>
              </div>
            </div>
            <div className="mt-5 grid grid-cols-3 gap-2 text-center">
              <PreviewValue label="Current" value={available === null ? "—" : available} />
              <PreviewValue label="Change" value={hasAdjustmentQuantity ? `${direction === "increase" ? "+" : "−"}${adjustmentQuantity}` : "—"} accent={direction === "increase" ? "text-emerald-300" : "text-rose-300"} />
              <PreviewValue label="Projected" value={projected === null ? "—" : projected} prominent />
            </div>
            {direction === "decrease" && projected !== null && projected < 0 && (
              <p className="mt-4 rounded-xl border border-rose-200/20 bg-rose-300/10 px-3 py-2 text-xs text-rose-100">
                Quantity exceeds available stock. Reduce the amount before applying.
              </p>
            )}
            <p className="mt-4 text-xs leading-5 text-slate-400">Preview updates as you select a product, warehouse and quantity. Final availability is validated before submission.</p>
          </Motion.section>

          <section className="rounded-3xl border border-cyan-100 bg-gradient-to-br from-white to-cyan-50/60 p-5 shadow-sm sm:p-6">
            <div className="flex items-center gap-3">
              <div className="grid h-10 w-10 place-items-center rounded-xl bg-slate-900 text-cyan-300"><ShieldCheck size={19} /></div>
              <div>
                <p className="text-xs font-bold uppercase tracking-[.15em] text-cyan-800">Audit & controls</p>
                <h3 className="text-sm font-bold text-slate-900">Traceable by design</h3>
              </div>
            </div>
            <ul className="mt-4 space-y-3 text-sm leading-5 text-slate-600">
              <li className="flex gap-2"><span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-cyan-500" />A reason is required before a stock correction can be applied.</li>
              <li className="flex gap-2"><span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" />Decreases cannot exceed the available quantity.</li>
              <li className="flex gap-2"><span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-blue-500" />Changes are submitted through the existing inventory adjustment transaction.</li>
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}

const INPUT =
  "w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-cyan-500 focus:bg-white focus:ring-4 focus:ring-cyan-100";

function Field({ label, children }) {
  return (
    <label className="block">
      <span className="mb-2 block text-xs font-semibold uppercase tracking-wider text-slate-600">{label}</span>
      {children}
    </label>
  );
}

function PreviewValue({ label, value, accent = "text-white", prominent = false }) {
  return (
    <div className="rounded-xl border border-white/10 bg-white/[.05] px-2 py-3">
      <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">{label}</p>
      <p className={`mt-1 truncate font-bold ${prominent ? "text-xl text-cyan-200" : `text-sm ${accent}`}`}>{value}</p>
      <p className="text-[10px] text-slate-500">units</p>
    </div>
  );
}
