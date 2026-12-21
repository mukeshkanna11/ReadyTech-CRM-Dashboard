import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "react-hot-toast";
import { motion as Motion, useReducedMotion } from "framer-motion";
import {
  ArrowLeftRight,
  Save,
  RefreshCcw,
  MoveRight,
  Package,
  Warehouse,
  ShieldCheck,
  ArrowDownToLine,
  ArrowUpFromLine,
  Route,
} from "lucide-react";
import API from "../../services/api";

const asList = (d, keys) => {
  for (const k of keys) if (Array.isArray(d?.[k])) return d[k];
  return Array.isArray(d) ? d : [];
};

export default function WarehouseTransfer() {
  const reduceMotion = useReducedMotion();
  const [products, setProducts] = useState([]);
  const [warehouses, setWarehouses] = useState([]);
  const [summary, setSummary] = useState([]);
  const [loading, setLoading] = useState(false);
  const inFlight = useRef(false); // blocks double-click before re-render

  const [product, setProduct] = useState("");
  const [fromWarehouse, setFromWarehouse] = useState("");
  const [toWarehouse, setToWarehouse] = useState("");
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
    if (!product || !fromWarehouse) return null;
    const row = summary.find(
      (s) => s.product?._id === product && s.warehouse?._id === fromWarehouse
    );
    return row ? row.available ?? 0 : 0;
  }, [product, fromWarehouse, summary]);

  const selectedProduct = products.find((item) => item._id === product);
  const sourceWarehouse = warehouses.find((item) => item._id === fromWarehouse);
  const destinationWarehouse = warehouses.find((item) => item._id === toWarehouse);
  const destinationAvailable = useMemo(() => {
    if (!product || !toWarehouse) return null;
    const row = summary.find(
      (s) => s.product?._id === product && s.warehouse?._id === toWarehouse
    );
    return row ? row.available ?? 0 : 0;
  }, [product, toWarehouse, summary]);
  const transferQuantity = Number(quantity);
  const hasTransferQuantity =
    Number.isFinite(transferQuantity) && transferQuantity > 0;

  const submit = async () => {
    if (inFlight.current) return;
    const qty = Number(quantity);
    if (!product || !fromWarehouse || !toWarehouse) return toast.error("Select product and both warehouses");
    if (fromWarehouse === toWarehouse) return toast.error("Source and destination must differ");
    if (!Number.isFinite(qty) || qty <= 0) return toast.error("Enter a valid quantity");
    if (available !== null && qty > available) return toast.error(`Cannot transfer more than available (${available})`);

    try {
      inFlight.current = true;
      setLoading(true);
      await API.post("/inventory/transfer", {
        product,
        fromWarehouse,
        toWarehouse,
        quantity: qty,
        reason: reason.trim(),
      });
      toast.success("Stock transferred successfully");
      setQuantity("");
      setReason("");
      loadRefs();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Transfer failed");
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
          <div>
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-cyan-200/20 bg-cyan-100/10 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[.18em] text-cyan-100">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-300 shadow-[0_0_12px_rgba(110,231,183,.8)]" />
              Inventory logistics · secured movement
            </div>
            <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Warehouse Transfer</h1>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-300 sm:text-base">
              Rebalance stock across locations with a live source-to-destination view and transaction-safe transfer.
            </p>
            <div className="mt-6 flex flex-wrap gap-3 text-xs text-slate-300">
              <span className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/[.06] px-3 py-2"><Route size={15} className="text-cyan-300" /> Warehouse-to-warehouse</span>
              <span className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/[.06] px-3 py-2"><ShieldCheck size={15} className="text-emerald-300" /> Atomic stock movement</span>
            </div>
          </div>
          <Motion.div
            aria-hidden="true"
            animate={reduceMotion ? undefined : { y: [0, -7, 0] }}
            transition={{ duration: 4.5, repeat: Infinity, ease: "easeInOut" }}
            className="relative hidden min-w-64 items-center gap-3 rounded-3xl border border-white/10 bg-white/[.06] p-5 shadow-[0_0_55px_rgba(34,211,238,.12)] backdrop-blur sm:flex"
          >
            <div className="grid h-14 w-14 place-items-center rounded-2xl border border-cyan-100/15 bg-cyan-300/10 text-cyan-200"><Warehouse size={25} /></div>
            <Motion.div
              animate={reduceMotion ? undefined : { x: [0, 7, 0] }}
              transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
              className="text-cyan-200"
            ><MoveRight size={24} /></Motion.div>
            <div className="grid h-14 w-14 place-items-center rounded-2xl border border-emerald-100/15 bg-emerald-300/10 text-emerald-200"><Warehouse size={25} /></div>
            <span className="absolute -right-2 -top-2 rounded-full border border-emerald-100/20 bg-[#0c2630] p-2 text-emerald-200"><Package size={15} /></span>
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
              <p className="text-xs font-bold uppercase tracking-[.18em] text-cyan-700">Transfer details</p>
              <h2 className="mt-1 text-xl font-bold text-slate-900">Select product & route</h2>
            </div>
            <div className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-slate-900 text-cyan-300"><ArrowLeftRight size={20} /></div>
          </div>

          <Field label="Product">
            <select className={INPUT} value={product} onChange={(e) => setProduct(e.target.value)}>
              <option value="">Select product…</option>
              {products.map((p) => (
                <option key={p._id} value={p._id}>{p.name} {p.sku ? `(${p.sku})` : ""}</option>
              ))}
            </select>
          </Field>
          {selectedProduct && (
            <div className="mt-3 flex items-center gap-3 rounded-2xl border border-cyan-100 bg-cyan-50/60 p-3">
              <div className="grid h-10 w-10 place-items-center rounded-xl bg-white text-cyan-700 shadow-sm"><Package size={19} /></div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold text-slate-800">{selectedProduct.name}</p>
                <p className="text-xs text-slate-500">{selectedProduct.sku ? `SKU ${selectedProduct.sku}` : "Selected inventory item"}</p>
              </div>
              <span className="rounded-lg bg-white px-2.5 py-1.5 text-xs font-semibold text-cyan-800 shadow-sm">{available === null ? "—" : `${available} available`}</span>
            </div>
          )}

          <div className="mt-5 grid items-stretch gap-3 sm:grid-cols-[1fr_auto_1fr]">
            <div className="rounded-2xl border border-blue-100 bg-gradient-to-br from-blue-50 to-white p-4">
              <div className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-blue-800"><ArrowUpFromLine size={15} /> From warehouse</div>
              <Field label="Source location">
                <select className={INPUT} value={fromWarehouse} onChange={(e) => setFromWarehouse(e.target.value)}>
                  <option value="">Choose source…</option>
                  {warehouses.map((w) => (
                    <option key={w._id} value={w._id}>{w.name}</option>
                  ))}
                </select>
              </Field>
              <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-blue-100 bg-white/80 px-3 py-2">
                <span className="truncate text-xs text-slate-500">{sourceWarehouse?.name || "Source stock"}</span>
                <span className="shrink-0 text-xs font-bold text-blue-800">{available === null ? "—" : `${available} units`}</span>
              </div>
            </div>
            <div className="hidden items-center justify-center sm:flex">
              <Motion.div
                animate={reduceMotion ? undefined : { x: [0, 5, 0] }}
                transition={{ duration: 1.8, repeat: Infinity, ease: "easeInOut" }}
                className="grid h-11 w-11 place-items-center rounded-full border border-cyan-100 bg-white text-cyan-700 shadow-sm"
              ><MoveRight size={20} /></Motion.div>
            </div>
            <div className="rounded-2xl border border-emerald-100 bg-gradient-to-br from-emerald-50 to-white p-4">
              <div className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-800"><ArrowDownToLine size={15} /> To warehouse</div>
              <Field label="Destination">
                <select className={INPUT} value={toWarehouse} onChange={(e) => setToWarehouse(e.target.value)}>
                  <option value="">Choose destination…</option>
                  {warehouses.map((w) => (
                    <option key={w._id} value={w._id} disabled={w._id === fromWarehouse}>{w.name}</option>
                  ))}
                </select>
              </Field>
              <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-emerald-100 bg-white/80 px-3 py-2">
                <span className="truncate text-xs text-slate-500">{destinationWarehouse?.name || "Destination stock"}</span>
                <span className="shrink-0 text-xs font-bold text-emerald-800">{destinationAvailable === null ? "—" : `${destinationAvailable} units`}</span>
              </div>
            </div>
          </div>

          {available !== null && (
            <div className="mt-4 flex items-center justify-between rounded-xl border border-blue-100 bg-blue-50 px-4 py-3 text-sm">
              <span className="font-medium text-blue-900">Available in source</span>
              <span className="font-bold text-blue-900">{available} units</span>
            </div>
          )}

          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <Field label="Transfer quantity">
              <div className="relative">
                <input type="number" min="1" className={`${INPUT} pr-16`} value={quantity} onChange={(e) => setQuantity(e.target.value)} placeholder="e.g. 10" />
                <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs font-medium text-slate-400">units</span>
              </div>
            </Field>
            <Field label="Reason / note (optional)">
              <input className={INPUT} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Regional demand, rebalancing…" />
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
              <Save size={16} /> {loading ? "Transferring…" : "Transfer Stock"}
            </button>
          </div>
        </Motion.section>

        <div className="space-y-6">
          <section className="overflow-hidden rounded-3xl border border-slate-800 bg-gradient-to-br from-[#0c1a2e] via-[#10243a] to-[#0d292e] p-5 text-white shadow-xl sm:p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[.18em] text-cyan-200">Live movement preview</p>
                <h2 className="mt-1 text-lg font-bold">Transfer route</h2>
              </div>
              <Route size={21} className="text-cyan-200" />
            </div>
            <div className="mt-5 rounded-2xl border border-white/10 bg-white/[.05] p-4">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Source</p>
                  <p className="mt-1 truncate text-sm font-semibold">{sourceWarehouse?.name || "Select source"}</p>
                </div>
                <div className="shrink-0 text-center">
                  <Motion.div
                    animate={reduceMotion ? undefined : { x: [0, 6, 0] }}
                    transition={{ duration: 1.8, repeat: Infinity, ease: "easeInOut" }}
                    className="text-cyan-300"
                  ><MoveRight size={20} /></Motion.div>
                  <p className="mt-1 text-xs font-bold text-cyan-100">{hasTransferQuantity ? `${transferQuantity} units` : "—"}</p>
                </div>
                <div className="min-w-0 flex-1 text-right">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Destination</p>
                  <p className="mt-1 truncate text-sm font-semibold">{destinationWarehouse?.name || "Select destination"}</p>
                </div>
              </div>
            </div>
            <div className="mt-4 flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[.05] p-3">
              <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-cyan-300/10 text-cyan-200"><Package size={18} /></div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">{selectedProduct?.name || "No product selected"}</p>
                <p className="text-xs text-slate-400">Available at source: {available === null ? "—" : `${available} units`}</p>
              </div>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <TransferMetric label="Source after" value={available === null || !hasTransferQuantity ? "—" : available - transferQuantity} />
              <TransferMetric label="Destination after" value={destinationAvailable === null || !hasTransferQuantity ? "—" : destinationAvailable + transferQuantity} />
            </div>
            <p className="mt-4 text-xs leading-5 text-slate-400">Both warehouse balances update through one existing transfer request. Values shown are estimates until the transaction succeeds.</p>
          </section>

          <section className="rounded-3xl border border-cyan-100 bg-gradient-to-br from-white to-cyan-50/60 p-5 shadow-sm sm:p-6">
            <div className="flex items-center gap-3">
              <div className="grid h-10 w-10 place-items-center rounded-xl bg-slate-900 text-cyan-300"><ShieldCheck size={19} /></div>
              <div>
                <p className="text-xs font-bold uppercase tracking-[.15em] text-cyan-800">Transaction safety</p>
                <h3 className="text-sm font-bold text-slate-900">One route, one movement</h3>
              </div>
            </div>
            <ul className="mt-4 space-y-3 text-sm leading-5 text-slate-600">
              <li className="flex gap-2"><span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-cyan-500" />Source and destination must be different warehouses.</li>
              <li className="flex gap-2"><span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" />Transfer quantity is checked against source availability.</li>
              <li className="flex gap-2"><span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-blue-500" />The existing inventory transaction handles both stock legs together.</li>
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

function TransferMetric({ label, value }) {
  return (
    <div className="rounded-xl border border-white/10 bg-white/[.05] px-3 py-3">
      <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">{label}</p>
      <p className="mt-1 text-lg font-bold text-cyan-100">{value} <span className="text-xs font-medium text-slate-400">units</span></p>
    </div>
  );
}
