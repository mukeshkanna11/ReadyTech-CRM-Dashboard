import React, { useEffect, useMemo, useRef, useState } from "react";
import { motion, useMotionValue, useSpring, useTransform, useReducedMotion } from "framer-motion";
import API from "../../services/api";
import toast from "react-hot-toast";
import {
  Search,
  Plus,
  RefreshCw,
  Pencil,
  Trash2,
  Package,
  X,
  AlertTriangle,
  Layers,
  IndianRupee,
  Info,
  CheckCircle,
  ArrowRight,
  Boxes,
  TrendingUp,
  Printer,
} from "lucide-react";
import ProductBarcodeImage from "../../components/ProductBarcode";
import {
  getProductBarcode,
  printProductBarcode,
} from "../../utils/productBarcode";

export default function Products() {
  const shouldReduceMotion = useReducedMotion();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [drawerOpen, setDrawerOpen] = useState(false);

  const emptyForm = {
  name: "",
  sku: "",
  category: "",
  price: "",
  tax: "",
  stockQuantity: "",
  status: "Active",
  description: "",
};

  const [form, setForm] = useState(emptyForm);
  const fetchedOnce = useRef(false);
  const barcodeRef = useRef(null);

  /* ================= FETCH ================= */
  const fetchProducts = async () => {
    try {
      setLoading(true);
      const res = await API.get("/products");

      const list = Array.isArray(res.data?.data)
        ? res.data.data
        : Array.isArray(res.data)
        ? res.data
        : [];

      setProducts(
        list.map((p) => ({
          ...p,
          status: p.status || "Active",
        }))
      );
    } catch {
      toast.error("Failed to load products");
      setProducts([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (fetchedOnce.current) return;
    fetchedOnce.current = true;
    fetchProducts();
  }, []);

  /* ================= SAVE ================= */
  const saveProduct = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        ...form,
        price: Number(form.price) || 0,
        stock: Number(form.stock) || 0,
        tax: Number(form.tax) || 0,
      };

      // Barcode is system generated; blank SKU is auto generated on create
      payload.sku = (form.sku || "").trim();
      if (!form._id && !payload.sku) delete payload.sku;
      delete payload.barcode;

      form._id
        ? await API.put(`/products/${form._id}`, payload)
        : await API.post("/products", payload);

      toast.success(form._id ? "Product updated" : "Product created");
      setDrawerOpen(false);
      setForm(emptyForm);
      fetchProducts();
    } catch (err) {
      toast.error(err.response?.data?.message || "Save failed");
    }
  };

  /* ================= DELETE ================= */
  const deleteProduct = async (id) => {
    if (!window.confirm("Delete this product permanently?")) return;
    try {
      await API.delete(`/products/${id}`);
      toast.success("Product deleted");
      fetchProducts();
    } catch {
      toast.error("Delete failed");
    }
  };

  /* ================= FILTER ================= */
  const filteredProducts = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return products;

    return products.filter((p) =>
      `${p.name} ${p.sku} ${p.category} ${getProductBarcode(p)}`
        .toLowerCase()
        .includes(term)
    );
  }, [products, search]);

  /* ================= INSIGHTS ================= */
  const totalProducts = products.length;
  const activeProducts = products.filter((p) => p.status === "Active").length;
  const lowStock = products.filter(
  (p) => Number(p.stockQuantity) <= 5
);

const inventoryValue = products.reduce(
  (sum, p) => sum + Number(p.price) * Number(p.stockQuantity),
  0
);

  const categorySummary = useMemo(() => {
    const map = {};
    products.forEach((p) => {
      if (!p.category) return;
      map[p.category] = (map[p.category] || 0) + 1;
    });
    return map;
  }, [products]);

  return (
    <div className="p-6 space-y-10 bg-gradient-to-br from-slate-50 via-white to-slate-100">
     
      {/* ================= PREMIUM ANIMATED INVENTORY HERO ================= */}
      <section className="relative isolate overflow-hidden rounded-[30px] border border-slate-700/70 bg-[#071326] p-6 text-white shadow-2xl shadow-blue-950/20 sm:p-8 lg:p-10">
        <div className="pointer-events-none absolute inset-0 opacity-20"
          style={{ backgroundImage: "linear-gradient(rgba(96,165,250,.22) 1px, transparent 1px), linear-gradient(90deg, rgba(96,165,250,.22) 1px, transparent 1px)", backgroundSize: "38px 38px" }} />
        <motion.div className="pointer-events-none absolute -right-24 -top-32 h-80 w-80 rounded-full bg-cyan-500/20 blur-[100px]"
          animate={shouldReduceMotion ? {} : { x: [0, -35, 0], y: [0, 30, 0] }}
          transition={{ duration: 12, repeat: Infinity, ease: "easeInOut" }} />
        <motion.div className="pointer-events-none absolute -bottom-40 left-1/3 h-80 w-80 rounded-full bg-indigo-500/20 blur-[100px]"
          animate={shouldReduceMotion ? {} : { x: [0, 35, 0] }}
          transition={{ duration: 14, repeat: Infinity, ease: "easeInOut" }} />

        <div className="relative z-10">
          <div className="mb-8 flex flex-wrap items-center gap-2 text-xs font-semibold tracking-wide text-slate-400 sm:text-sm">
            <Package size={15} className="text-cyan-400" />
            <span>ERP</span><ArrowRight size={13} />
            <span>Inventory</span><ArrowRight size={13} />
            <span className="text-cyan-300">Products</span>
            <span className="ml-2 inline-flex items-center gap-2 rounded-full border border-emerald-400/20 bg-emerald-400/10 px-3 py-1 text-[10px] uppercase tracking-widest text-emerald-300">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
              Inventory overview
            </span>
          </div>

          <div className="grid items-center gap-10 xl:grid-cols-[1.2fr_.8fr]">
            <div>
              <motion.div
                initial={shouldReduceMotion ? false : { opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: .6 }}
              >
                <p className="mb-3 text-xs font-bold uppercase tracking-[.28em] text-cyan-400">
                  Smart inventory management
                </p>
                <h1 className="max-w-3xl text-3xl font-black leading-tight tracking-tight sm:text-4xl lg:text-5xl">
                  Products <span className="bg-gradient-to-r from-cyan-300 via-blue-400 to-violet-400 bg-clip-text text-transparent">& Inventory</span>
                </h1>
                <p className="mt-5 max-w-2xl text-sm leading-7 text-slate-300 sm:text-base">
                  Manage products, pricing, inventory levels and stock availability across your ERP platform with real-time visibility.
                </p>
              </motion.div>

              <div className="mt-7 flex flex-wrap gap-3">
                <button onClick={fetchProducts} disabled={loading}
                  className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-5 py-3 text-sm font-semibold backdrop-blur-xl transition hover:border-cyan-300/50 hover:bg-cyan-400/15 disabled:opacity-60">
                  <RefreshCw size={17} className={loading ? "animate-spin" : ""} />
                  {loading ? "Refreshing..." : "Refresh"}
                </button>
                <button onClick={() => { setForm(emptyForm); setDrawerOpen(true); }}
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 px-5 py-3 text-sm font-bold text-slate-950 shadow-lg shadow-cyan-500/20 transition hover:-translate-y-0.5 hover:shadow-cyan-400/40">
                  <Plus size={18} /> Add Product
                </button>
              </div>

              <div className="mt-8 flex flex-wrap gap-2">
                {[
                  { icon: Boxes, label: "Stock visibility" },
                  { icon: TrendingUp, label: "Inventory insights" },
                  { icon: Layers, label: "Category tracking" },
                ].map(({ icon: Icon, label }) => (
                  <span key={label} className="inline-flex items-center gap-2 rounded-lg border border-white/10 bg-white/[.05] px-3 py-2 text-xs text-slate-300">
                    <Icon size={14} className="text-cyan-300" /> {label}
                  </span>
                ))}
              </div>
            </div>

            <motion.div
              initial={shouldReduceMotion ? false : { opacity: 0, scale: .94, x: 15 }}
              animate={{ opacity: 1, scale: 1, x: 0 }}
              transition={{ duration: .7, delay: .12 }}
              className="relative"
            >
              <div className="absolute -inset-3 rounded-[28px] bg-gradient-to-br from-cyan-500/20 via-blue-500/10 to-violet-500/20 blur-2xl" />
              <div className="relative rounded-[25px] border border-white/15 bg-slate-900/75 p-5 shadow-2xl backdrop-blur-2xl sm:p-6">
                <div className="flex items-center justify-between border-b border-white/10 pb-4">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[.2em] text-slate-400">Inventory command center</p>
                    <p className="mt-1 text-sm text-slate-200">Live product overview</p>
                  </div>
                  <div className="rounded-xl border border-cyan-400/20 bg-cyan-400/10 p-3 text-cyan-300">
                    <Boxes size={23} />
                  </div>
                </div>

                <div className="mt-5 grid grid-cols-2 gap-3">
                  {[
                    { label: "Total products", value: totalProducts, color: "text-cyan-300", icon: Package },
                    { label: "Active products", value: activeProducts, color: "text-emerald-300", icon: CheckCircle },
                    { label: "Low stock alerts", value: lowStock.length, color: "text-amber-300", icon: AlertTriangle },
                    { label: "Categories", value: Object.keys(categorySummary).length, color: "text-violet-300", icon: Layers },
                  ].map(({ label, value, color, icon: Icon }, i) => (
                    <motion.div key={label} whileHover={shouldReduceMotion ? {} : { y: -4 }}
                      className="rounded-2xl border border-white/10 bg-white/[.045] p-4 transition-colors hover:border-cyan-400/30 hover:bg-white/[.08]">
                      <Icon size={17} className={`${color} mb-3`} />
                      <p className={`text-2xl font-black tabular-nums ${color}`}>
                        <AnimatedNumber value={value} />
                      </p>
                      <p className="mt-1 text-[11px] text-slate-400">{label}</p>
                    </motion.div>
                  ))}
                </div>

                <div className="mt-4 rounded-2xl border border-white/10 bg-gradient-to-r from-cyan-500/10 to-blue-500/10 p-4">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-xs text-slate-400">Total inventory value</p>
                      <p className="mt-1 text-xl font-black text-white sm:text-2xl">
                        ₹<AnimatedNumber value={inventoryValue} decimals={1} />
                      </p>
                    </div>
                    <div className="rounded-xl bg-cyan-400/10 p-3 text-cyan-300">
                      <IndianRupee size={22} />
                    </div>
                  </div>
                  <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-white/10">
                    <motion.div className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-blue-500"
                      initial={{ width: "0%" }}
                      animate={{ width: totalProducts ? "100%" : "0%" }}
                      transition={{ duration: 1.1, delay: .35 }} />
                  </div>
                </div>
              </div>
              {!shouldReduceMotion && (
                <motion.div className="pointer-events-none absolute -right-3 -top-4 h-14 w-14 rounded-2xl border border-cyan-300/20 bg-cyan-300/10"
                  animate={{ rotate: [0, 12, 0], y: [0, -7, 0] }}
                  transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }} />
              )}
            </motion.div>
          </div>
        </div>
      </section>

      {/* ================= PREMIUM KPI ================= */}
<div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-4">
  <Kpi
    title="Total Products"
    value={totalProducts}
    icon={Package}
    subtitle="All registered products"
    color="blue"
  />

  <Kpi
    title="Active Products"
    value={activeProducts}
    icon={Layers}
    subtitle="Currently available"
    color="green"
  />

  <Kpi
    title="Low Stock Alerts"
    value={lowStock.length}
    icon={AlertTriangle}
    subtitle="Needs attention"
    color="red"
  />

  <Kpi
    title="Inventory Value"
    value={inventoryValue}
    prefix="₹"
    decimals={1}
    icon={IndianRupee}
    subtitle="Current inventory worth"
    color="purple"
  />
</div>
  

      {/* ================= INVENTORY INSIGHTS ================= */}
<div className="grid grid-cols-1 gap-6 lg:grid-cols-3">

  <div className="p-6 text-white shadow-xl rounded-3xl bg-gradient-to-br from-blue-600 via-indigo-600 to-purple-600">

    <p className="text-sm opacity-80">Product Categories</p>

    <h2 className="mt-3 text-4xl font-bold">
      {Object.keys(categorySummary).length}
    </h2>

    <p className="mt-3 text-sm opacity-80">
      Active Categories
    </p>

  </div>

  <div className="p-6 text-white shadow-xl rounded-3xl bg-gradient-to-br from-emerald-500 to-green-600">

    <p className="text-sm opacity-80">
      Inventory Health
    </p>

    <h2 className="mt-3 text-4xl font-bold">
      {activeProducts}
    </h2>

    <p className="mt-3 text-sm opacity-80">
      Active Products
    </p>

  </div>

  <div className="p-6 text-white shadow-xl rounded-3xl bg-gradient-to-br from-orange-500 to-red-500">

    <p className="text-sm opacity-80">
      Low Stock Alerts
    </p>

    <h2 className="mt-3 text-4xl font-bold">
      {lowStock.length}
    </h2>

    <p className="mt-3 text-sm opacity-80">
      Products Need Restocking
    </p>

  </div>

</div>

      {/* ================= PREMIUM SEARCH & ACTION BAR ================= */}
<div className="p-6 mb-8 bg-white border shadow-sm rounded-3xl border-slate-200">

  <div className="flex flex-col gap-5 xl:flex-row xl:items-center xl:justify-between">

    {/* Search */}
    <div className="relative flex-1">

      <Search
        className="absolute -translate-y-1/2 left-4 top-1/2 text-slate-400"
        size={20}
      />

      <input
        type="text"
        placeholder="Search products by name, SKU, barcode number or category..."
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className="w-full pl-12 pr-4 text-sm transition border h-14 rounded-2xl border-slate-200 bg-slate-50 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-4 focus:ring-indigo-100"
      />

    </div>

    {/* Action Buttons */}
    <div className="flex flex-wrap gap-3">

      <button className="px-5 py-3 text-sm font-semibold transition bg-white border rounded-xl border-slate-200 hover:border-indigo-500 hover:text-indigo-600">
        Export
      </button>

      <button className="px-5 py-3 text-sm font-semibold transition bg-white border rounded-xl border-slate-200 hover:border-indigo-500 hover:text-indigo-600">
        Import
      </button>

      <button
        onClick={fetchProducts}
        className="flex items-center gap-2 px-5 py-3 text-sm font-semibold text-white transition rounded-xl bg-slate-900 hover:bg-indigo-700"
      >
        <RefreshCw size={18} />
        Refresh
      </button>

    </div>

  </div>

</div>

      {/* ================= PREMIUM PRODUCTS TABLE ================= */}
<div className="overflow-hidden bg-white border shadow-xl rounded-3xl border-slate-200">

  {/* Header */}
  <div className="flex flex-col gap-4 p-6 text-white border-b border-slate-200 bg-gradient-to-r from-slate-900 via-slate-800 to-indigo-900 md:flex-row md:items-center md:justify-between">

    <div>
      <h2 className="text-2xl font-bold">
        Product Inventory
      </h2>

      <p className="mt-1 text-sm text-slate-300">
        Monitor inventory, stock levels and product availability.
      </p>
    </div>

    <div className="px-5 py-3 text-center rounded-2xl bg-white/10 backdrop-blur">
      <p className="text-xs tracking-widest uppercase text-slate-300">
        Total Products
      </p>

      <h2 className="text-3xl font-bold">
        {filteredProducts.length}
      </h2>
    </div>

  </div>

  <div className="overflow-x-auto">

    <table className="min-w-full">

      <thead className="sticky top-0 bg-slate-100">

        <tr className="text-xs tracking-wider uppercase text-slate-600">

          <th className="px-6 py-4 text-left">
            Product
          </th>

          <th className="px-6 py-4 text-center">
            SKU
          </th>

          <th className="px-6 py-4 text-center">
            Barcode
          </th>

          <th className="px-6 py-4 text-center">
            Category
          </th>

          <th className="px-6 py-4 text-center">
            Price
          </th>

          <th className="px-6 py-4 text-center">
            Stock
          </th>

          <th className="px-6 py-4 text-center">
            Status
          </th>

          <th className="px-6 py-4 text-center">
            Actions
          </th>

        </tr>

      </thead>

      <tbody>

        {!loading && filteredProducts.length === 0 && (

          <tr>

            <td colSpan="8" className="py-20">

              <div className="flex flex-col items-center">

                <Package
                  size={70}
                  className="mb-4 text-slate-300"
                />

                <h2 className="text-xl font-bold text-slate-700">
                  No Products Found
                </h2>

                <p className="mt-2 text-slate-500">
                  Add your first inventory item to get started.
                </p>

              </div>

            </td>

          </tr>

        )}

        {filteredProducts.map((p) => (

          <tr
            key={p._id}
            className="transition-all duration-300 border-b hover:bg-indigo-50"
          >

            {/* Product */}

            <td className="px-6 py-5">

              <div className="flex items-center gap-4">

                <div className="flex items-center justify-center text-white shadow-lg h-14 w-14 rounded-2xl bg-gradient-to-br from-indigo-500 to-blue-600">

                  <Package size={24} />

                </div>

                <div>

                  <h3 className="font-semibold text-slate-900">
                    {p.name}
                  </h3>

                  <p className="text-xs text-slate-500">
                    Inventory Product
                  </p>

                </div>

              </div>

            </td>

            {/* SKU */}

            <td className="px-6 py-5 text-center">

              <span className="px-3 py-2 font-medium rounded-xl bg-slate-100">
                {p.sku || "—"}
              </span>

            </td>

            {/* Barcode */}

            <td className="px-6 py-5 text-center">

              <span className="font-mono text-xs tracking-wider text-slate-600">
                {getProductBarcode(p) || "—"}
              </span>

            </td>

            {/* Category */}

            <td className="px-6 py-5 text-center">

              <span className="px-4 py-2 text-xs font-semibold text-blue-700 bg-blue-100 rounded-full">

                {p.category || "General"}

              </span>

            </td>

            {/* Price */}

            <td className="px-6 py-5 text-center">

              <div>

                <h2 className="text-lg font-bold text-slate-900">
                  ₹{Number(p.price).toLocaleString()}
                </h2>

                <span className="text-xs text-slate-400">
                  Unit Price
                </span>

              </div>

            </td>

            {/* Stock */}
<td className="px-6 py-5">
  <div>
    <div className="flex justify-between mb-2 text-xs">
      <span className="font-semibold">
        {p.stockQuantity}
      </span>

      <span className="text-slate-500">
        Qty
      </span>
    </div>

    <div className="h-2 overflow-hidden rounded-full bg-slate-200">
      <div
        className={`h-full rounded-full ${
          p.stockQuantity <= 5
            ? "bg-red-500"
            : "bg-emerald-500"
        }`}
        style={{
          width: `${Math.min(
            p.stockQuantity,
            100
          )}%`,
        }}
      />
    </div>
  </div>
</td>

            {/* Status */}

            <td className="px-6 py-5 text-center">

              <span
                className={`inline-flex rounded-full px-4 py-2 text-xs font-semibold ${
                  p.status === "Active"
                    ? "bg-emerald-100 text-emerald-700"
                    : "bg-red-100 text-red-700"
                }`}
              >
                {p.status}
              </span>

            </td>

            {/* Actions */}

            <td className="px-6 py-5">

              <div className="flex justify-center gap-3">

                <button
                  onClick={() => {
                    setForm(p);
                    setDrawerOpen(true);
                  }}
                  className="p-3 text-blue-700 transition bg-blue-100 rounded-xl hover:scale-110 hover:bg-blue-200"
                >
                  <Pencil size={18} />
                </button>

                <button
                  onClick={() => deleteProduct(p._id)}
                  className="p-3 text-red-600 transition bg-red-100 rounded-xl hover:scale-110 hover:bg-red-200"
                >
                  <Trash2 size={18} />
                </button>

              </div>

            </td>

          </tr>

        ))}

      </tbody>

    </table>

  </div>

</div>

      {/* ================= PREMIUM PRODUCT DRAWER ================= */}
{drawerOpen && (
  <div className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-sm">

    {/* Drawer */}
    <div className="flex flex-col w-full h-full max-w-xl bg-white shadow-2xl">

      {/* Header */}
      <div className="px-8 py-6 text-white bg-gradient-to-r from-slate-900 via-slate-800 to-indigo-900">

        <div className="flex items-center justify-between">

          <div>

            <h2 className="text-2xl font-bold">
              {form._id ? "Edit Product" : "Create Product"}
            </h2>

            <p className="mt-1 text-sm text-slate-300">
              Manage your inventory product details.
            </p>

          </div>

          <button
            onClick={() => setDrawerOpen(false)}
            className="p-2 transition rounded-xl bg-white/10 hover:bg-white/20"
          >
            <X size={22} />
          </button>

        </div>

      </div>

      {/* Form */}
      <form
        onSubmit={saveProduct}
        className="flex-1 p-8 space-y-6 overflow-y-auto"
      >

        {/* General */}
        <div>

          <h3 className="mb-4 text-lg font-semibold text-slate-800">
            General Information
          </h3>

          <div className="space-y-5">

            <div>
              <label className="block mb-2 text-sm font-medium text-slate-600">
                Product Name
              </label>

              <input
                required
                value={form.name}
                onChange={(e) =>
                  setForm({ ...form, name: e.target.value })
                }
                placeholder="Enter Product Name"
                className="w-full px-4 py-3 transition border rounded-xl border-slate-300 focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-100"
              />
            </div>

            <div>
              <label className="block mb-2 text-sm font-medium text-slate-600">
                SKU
              </label>

              <input
                value={form.sku || ""}
                onChange={(e) => setForm({ ...form, sku: e.target.value })}
                required={Boolean(form._id)}
                placeholder="Auto generated if left blank"
                className="w-full px-4 py-3 transition border rounded-xl border-slate-300 focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-100"
              />
            </div>

            <div>
              <label className="block mb-2 text-sm font-medium text-slate-600">
                Category
              </label>

              <input
                value={form.category}
                onChange={(e) =>
                  setForm({ ...form, category: e.target.value })
                }
                placeholder="Category"
                className="w-full px-4 py-3 transition border rounded-xl border-slate-300 focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-100"
              />
            </div>

          </div>

        </div>

        {/* Barcode */}
        <div>

          <h3 className="mb-4 text-lg font-semibold text-slate-800">
            Product Barcode
          </h3>

          {getProductBarcode(form) ? (

            <div className="flex flex-col gap-5 p-5 border rounded-2xl border-slate-200 bg-slate-50 sm:flex-row sm:items-center sm:justify-between">

              <div className="flex flex-col items-center gap-2">

                <div
                  ref={barcodeRef}
                  className="p-3 bg-white border rounded-xl border-slate-200"
                >
                  <ProductBarcodeImage value={form.barcode} />
                </div>

                <p className="font-mono text-sm font-semibold tracking-widest text-slate-700">
                  {getProductBarcode(form)}
                </p>

              </div>

              <div className="space-y-3">

                <p className="max-w-xs text-xs text-slate-500">
                  System generated barcode. Read-only and shared across
                  Inventory, Sales, Purchase, Warehouse and Billing.
                </p>

                <button
                  type="button"
                  onClick={() =>
                    printProductBarcode(form, barcodeRef.current)
                  }
                  className="flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold transition bg-white border rounded-xl border-slate-300 text-slate-700 hover:border-indigo-500 hover:text-indigo-600"
                >
                  <Printer size={16} />
                  Print Barcode
                </button>

              </div>

            </div>

          ) : (

            <div className="p-5 text-sm border border-dashed rounded-2xl border-slate-300 bg-slate-50 text-slate-500">
              A unique barcode is generated automatically once the product is
              created.
            </div>

          )}

        </div>

        {/* Pricing */}
        <div>

          <h3 className="mb-4 text-lg font-semibold text-slate-800">
            Pricing & Inventory
          </h3>

          <div className="grid grid-cols-2 gap-5">

            <div>
              <label className="block mb-2 text-sm font-medium text-slate-600">
                Price
              </label>

              <input
                type="number"
                value={form.price}
                onChange={(e) =>
                  setForm({ ...form, price: e.target.value })
                }
                placeholder="₹ 0"
                className="w-full px-4 py-3 transition border rounded-xl border-slate-300 focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-100"
              />
            </div>

            <div>
              <label className="block mb-2 text-sm font-medium text-slate-600">
                Stock Quantity
              </label>

              <input
  type="number"
  value={form.stockQuantity}
  onChange={(e) =>
    setForm({
      ...form,
      stockQuantity: Number(e.target.value),
    })
  }
  placeholder="0"
  className="w-full px-4 py-3 transition border rounded-xl border-slate-300 focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-100"
/>
            </div>

          </div>

        </div>

        {/* Status */}
        <div>

          <label className="block mb-2 text-sm font-medium text-slate-600">
            Product Status
          </label>

          <select
            value={form.status}
            onChange={(e) =>
              setForm({ ...form, status: e.target.value })
            }
            className="w-full px-4 py-3 transition border rounded-xl border-slate-300 focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-100"
          >
            <option value="Active">Active</option>
            <option value="Inactive">Inactive</option>
          </select>

        </div>

        {/* Description */}
        <div>

          <label className="block mb-2 text-sm font-medium text-slate-600">
            Description
          </label>

          <textarea
            rows={5}
            value={form.description}
            onChange={(e) =>
              setForm({ ...form, description: e.target.value })
            }
            placeholder="Write product description..."
            className="w-full px-4 py-3 transition border resize-none rounded-xl border-slate-300 focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-100"
          />

        </div>

        {/* Footer Buttons */}
        <div className="flex gap-4 pt-4">

          <button
            type="button"
            onClick={() => {
              setDrawerOpen(false);
              setForm(emptyForm);
            }}
            className="flex-1 py-3 font-semibold transition border rounded-xl border-slate-300 text-slate-700 hover:bg-slate-100"
          >
            Cancel
          </button>

          <button
            type="submit"
            className="flex-1 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 py-3 font-semibold text-white shadow-lg transition hover:scale-[1.02]"
          >
            {form._id ? "Update Product" : "Save Product"}
          </button>

        </div>

      </form>

    </div>

  </div>
)}

    </div>
  );
}


/* ================= ANIMATED NUMBER ================= */
function AnimatedNumber({ value = 0, prefix = "", decimals = 0 }) {
  const reduceMotion = useReducedMotion();
  const source = useMotionValue(0);
  const spring = useSpring(source, {
    stiffness: reduceMotion ? 10000 : 105,
    damping: reduceMotion ? 1000 : 24,
  });
  const display = useTransform(spring, (latest) =>
    `${prefix}${new Intl.NumberFormat("en-IN", {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    }).format(Math.max(0, latest))}`
  );

  useEffect(() => {
    source.set(Number(value) || 0);
  }, [source, value]);

  return <motion.span>{display}</motion.span>;
}

/* ================= PREMIUM KPI CARD ================= */
function Kpi({
  title,
  value,
  prefix = "",
  decimals = 0,
  icon: Icon,
  subtitle,
  color = "blue",
}) {
  const styles = {
    blue: {
      bg: "from-blue-500 to-indigo-600",
      badge: "bg-blue-50 text-blue-700",
      progress: "from-blue-400 to-indigo-500",
      glow: "group-hover:shadow-blue-500/15",
    },
    green: {
      bg: "from-emerald-500 to-green-600",
      badge: "bg-emerald-50 text-emerald-700",
      progress: "from-emerald-400 to-green-500",
      glow: "group-hover:shadow-emerald-500/15",
    },
    red: {
      bg: "from-red-500 to-rose-600",
      badge: "bg-red-50 text-red-700",
      progress: "from-red-400 to-rose-500",
      glow: "group-hover:shadow-rose-500/15",
    },
    purple: {
      bg: "from-purple-500 to-violet-600",
      badge: "bg-purple-50 text-purple-700",
      progress: "from-purple-400 to-violet-500",
      glow: "group-hover:shadow-violet-500/15",
    },
  };

  const style = styles[color] || styles.blue;

  return (
    <motion.div
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={{ y: -6 }}
      transition={{ duration: .35 }}
      className={`group relative overflow-hidden rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm transition-shadow duration-300 hover:shadow-2xl ${style.glow}`}
    >
      <div className="pointer-events-none absolute -right-12 -top-12 h-36 w-36 rounded-full bg-slate-100/80 blur-2xl transition-colors duration-500 group-hover:bg-blue-100/80" />
      <div className="relative flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-500">{title}</p>
          <h2 className="mt-4 break-words text-3xl font-black tracking-tight text-slate-900 sm:text-4xl tabular-nums">
            <AnimatedNumber value={value} prefix={prefix} decimals={decimals} />
          </h2>
          <span className={`mt-4 inline-flex rounded-full px-3 py-1.5 text-[11px] font-semibold ${style.badge}`}>
            {subtitle}
          </span>
        </div>
        <motion.div
          whileHover={{ rotate: 8, scale: 1.08 }}
          className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${style.bg} text-white shadow-lg`}
        >
          <Icon size={26} />
        </motion.div>
      </div>

      <div className="relative mt-6">
        <div className="mb-2 flex items-center justify-between text-[11px]">
          <span className="font-medium text-slate-400">Inventory status</span>
          <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-600">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            Updated
          </span>
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
          <motion.div
            className={`h-full rounded-full bg-gradient-to-r ${style.progress}`}
            initial={{ width: "0%" }}
            animate={{ width: "90%" }}
            transition={{ duration: .9, ease: "easeOut" }}
          />
        </div>
      </div>
    </motion.div>
  );
}
