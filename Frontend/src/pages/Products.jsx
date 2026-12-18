import React, { useEffect, useMemo, useRef, useState } from "react";
import API from "../services/api";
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
  Building2,
  IndianRupee,
  Info,
  CheckCircle,
  ArrowRight,
  Boxes,
  TrendingUp,
  Printer,
  Tag,
  ChartColumn,
  ScanBarcode,
  Workflow,
  Plug,
} from "lucide-react";
import { motion } from "framer-motion";
import ProductBarcodeImage from "../components/ProductBarcode";
import {
  getProductBarcode,
  printProductBarcode,
} from "../utils/productBarcode";

/* =========================================================
   HERO + KPI presentation helpers (decorative / formatting only)
========================================================= */
const prNum = (n) => Number(n || 0).toLocaleString("en-IN");
const prInr = (n) => `₹${Number(n || 0).toLocaleString("en-IN")}`;

const prHeroItem = {
  hidden: { opacity: 0, y: 12 },
  show: { opacity: 1, y: 0, transition: { duration: 0.5, ease: [0.22, 1, 0.36, 1] } },
};

const PR_HIGHLIGHTS = [
  { label: "Product Catalog", Icon: Package },
  { label: "Inventory Control", Icon: Boxes },
  { label: "Pricing Management", Icon: Tag },
  { label: "CRM Integration", Icon: Plug },
  { label: "ERP Workflow", Icon: Workflow },
];

const PR_FLOATERS = [
  { Icon: Package, className: "top-8 left-[8%]", delay: "0s" },
  { Icon: Tag, className: "top-[44%] left-[48%]", delay: "-2.3s" },
  { Icon: Boxes, className: "top-10 right-[4%]", delay: "-4.1s" },
  { Icon: ChartColumn, className: "bottom-8 left-[14%]", delay: "-1.2s" },
  { Icon: ScanBarcode, className: "bottom-10 right-[10%] scale-90 opacity-80", delay: "-3.3s" },
];

/* Connected product catalog tiles (top-left corners) in a 600x260 viewBox */
const PR_TILES = [
  [340, 40], [420, 30], [500, 50], [560, 110],
  [380, 110], [460, 120], [300, 150], [520, 180],
];
const PR_TILE_LINKS = [
  [0, 1], [1, 2], [2, 3], [0, 4], [1, 5], [4, 5],
  [5, 3], [4, 6], [5, 7], [3, 7],
];

export default function Products() {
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
      {/* ================= ENTERPRISE CRM PRODUCTS HEADER ================= */}
<div className="space-y-6">

  {/* Main Header — Product Catalog & Sales Intelligence hero */}
  <div className="relative p-6 overflow-hidden shadow-xl pr-hero sm:p-7 rounded-3xl bg-gradient-to-br from-slate-950 via-blue-950 to-cyan-900 ring-1 ring-white/10">

    {/* Background: soft blue/cyan lighting + connected catalog (decorative) */}
    <div aria-hidden="true" className="absolute inset-0 pointer-events-none">
      <div className="absolute rounded-full pr-hero-glow -right-24 -top-24 h-72 w-72 bg-cyan-400/20 blur-3xl" />
      <div className="absolute bottom-0 rounded-full pr-hero-glow pr-hero-glow--alt -left-24 h-60 w-60 bg-blue-500/20 blur-3xl" />
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-cyan-300/50 to-transparent" />
      <div className="absolute inset-0 pr-hero-grid" />
      <svg
        className="absolute inset-y-0 right-0 w-full h-full pr-hero-net md:w-2/3"
        viewBox="0 0 600 260"
        preserveAspectRatio="xMidYMid slice"
      >
        {PR_TILE_LINKS.map(([a, b], i) => (
          <line
            key={`l${i}`}
            x1={PR_TILES[a][0] + 18}
            y1={PR_TILES[a][1] + 14}
            x2={PR_TILES[b][0] + 18}
            y2={PR_TILES[b][1] + 14}
            className="pr-hero-link"
            style={{ animationDelay: `${-i * 0.5}s` }}
          />
        ))}
        {PR_TILES.map(([x, y], i) => (
          <rect
            key={`t${i}`}
            x={x}
            y={y}
            width="36"
            height="28"
            rx="7"
            className="pr-hero-tile"
            style={{ animationDelay: `${i * 0.55}s` }}
          />
        ))}
        <polyline
          points="300,235 350,215 400,222 450,190 500,198 560,160"
          className="pr-hero-trend"
        />
      </svg>
    </div>

    {/* Floating product / tag / box / analytics icons (decorative, wide screens) */}
    <div aria-hidden="true" className="absolute inset-y-0 hidden pointer-events-none right-64 w-[16%] 2xl:block">
      {PR_FLOATERS.map(({ Icon, className, delay }) => (
        <span
          key={className}
          className={`pr-hero-float absolute grid w-9 h-9 border place-items-center rounded-xl border-cyan-300/20 bg-white/5 text-cyan-200 backdrop-blur-md ${className}`}
          style={{ animationDelay: delay }}
        >
          <Icon size={16} />
        </span>
      ))}
    </div>


    <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">


      {/* Left Content */}
      <motion.div
        className="space-y-4"
        initial="hidden"
        animate="show"
        variants={{ show: { transition: { staggerChildren: 0.08 } } }}
      >

        <motion.div variants={prHeroItem} className="flex items-center gap-3">

          <div className="relative flex items-center justify-center w-12 h-12 shadow-lg shrink-0 rounded-2xl bg-gradient-to-br from-blue-500 to-cyan-500 shadow-cyan-500/30">
            <span aria-hidden="true" className="absolute inset-0 rounded-2xl pr-hero-ring" />
            <Package size={24} className="text-white" />
          </div>


          <div className="min-w-0">

            <div className="flex flex-wrap items-center gap-2">

              <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
                CRM{" "}
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-200 via-cyan-200 to-teal-200">
                  Products
                </span>
              </h1>


              <span className="px-3 py-1 text-xs font-semibold border rounded-full bg-emerald-400/10 text-emerald-300 border-emerald-400/20">
                Active
              </span>

            </div>


            <div className="flex items-center gap-2 mt-1">

              <span className="w-2 h-2 rounded-full animate-pulse bg-emerald-400" />

              <p className="text-xs font-medium text-slate-300">
                ReadyTech CRM & ERP Product Management Module
              </p>

            </div>

          </div>

        </motion.div>



        <motion.p variants={prHeroItem} className="max-w-3xl text-sm leading-relaxed text-slate-300">

          Manage complete product lifecycle including product catalog,
          pricing, inventory visibility, and business operations across
          ReadyTech Solutions CRM & ERP ecosystem.

        </motion.p>



        {/* Product Module Highlights */}
        <motion.div variants={prHeroItem} className="flex flex-wrap gap-2 pt-1 sm:gap-3">

          {PR_HIGHLIGHTS.map(({ label, Icon }) => (

            <div
              key={label}
              className="pr-hero-chip group inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold border rounded-xl border-white/15 bg-white/[0.07] text-slate-200 backdrop-blur hover:border-cyan-300/40 hover:bg-white/[0.12] hover:text-white hover:shadow-[0_0_16px_-4px_rgba(34,211,238,0.45)]"
            >
              <Icon size={13} aria-hidden="true" className="transition-transform duration-300 text-cyan-300 group-hover:scale-110" />
              {label}
            </div>

          ))}

        </motion.div>


      </motion.div>




      {/* Action Buttons */}
      <motion.div
        className="flex flex-col gap-3 sm:flex-row lg:flex-col shrink-0"
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, delay: 0.3, ease: "easeOut" }}
      >


        <button
          onClick={fetchProducts}
          className="flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium text-white transition-all duration-300 border group rounded-xl border-white/20 bg-white/10 backdrop-blur-xl hover:bg-white/20 hover:border-cyan-300/40 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-cyan-500/20 active:translate-y-0 active:scale-[0.97] focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
        >

          <RefreshCw
            size={16}
            className={loading ? "animate-spin" : "transition-transform duration-500 group-hover:rotate-180"}
          />

          Refresh Products

        </button>



        <button
          onClick={() => {
            setForm(emptyForm);
            setDrawerOpen(true);
          }}
          className="relative flex items-center justify-center gap-2 px-6 py-2.5 overflow-hidden text-sm font-semibold text-white transition-all duration-300 shadow-lg group rt-hero-cta rounded-xl bg-gradient-to-r from-blue-600 via-indigo-600 to-cyan-600 shadow-cyan-500/20 hover:-translate-y-0.5 hover:shadow-xl hover:shadow-cyan-500/30 active:translate-y-0 active:scale-[0.97] focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
        >

          <Plus size={17} className="transition-transform duration-300 group-hover:rotate-90" />

          Add New Product

        </button>


      </motion.div>


    </div>

  </div>




  {/* About ReadyTech CRM Section */}
  <div className="p-6 border border-indigo-100 shadow-sm rounded-3xl bg-gradient-to-r from-indigo-50 via-white to-blue-50">


    <div className="flex flex-col gap-4 md:flex-row">


      <div className="flex items-center justify-center w-12 h-12 bg-indigo-600 shadow-lg shrink-0 rounded-2xl">
        <Building2 size={23} className="text-white" />
      </div>



      <div className="space-y-2">


        <h3 className="text-lg font-bold text-slate-900">
          About ReadyTech Solutions CRM Platform
        </h3>



        <p className="text-sm leading-relaxed text-slate-600">

          ReadyTech Solutions delivers modern CRM and ERP solutions designed
          to simplify business operations, customer management, inventory
          tracking, and enterprise workflows through a unified digital platform.

        </p>



        <p className="text-sm leading-relaxed text-slate-600">

          The Products module enables organizations to maintain accurate
          product information, monitor stock availability, manage pricing,
          and improve operational efficiency with real-time business insights.

        </p>



        <div className="flex flex-wrap gap-2 pt-2">

          {[
            "Enterprise CRM",
            "ERP Solutions",
            "Smart Inventory",
            "Business Automation",
            "Scalable Architecture",
          ].map((item) => (

            <span
              key={item}
              className="px-3 py-1 text-xs font-semibold text-indigo-700 bg-white border border-indigo-100 rounded-full shadow-sm "
            >
              {item}
            </span>

          ))}

        </div>


      </div>


    </div>


  </div>


</div>



      
      {/* ================= ENTERPRISE KPI CARDS ================= */}
<motion.div
  className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4"
  initial="hidden"
  animate="show"
  variants={{ show: { transition: { staggerChildren: 0.06 } } }}
>

  <Kpi
    title="Total Products"
    value={totalProducts}
    format={prNum}
    icon={Package}
    subtitle="Product catalog"
    trend="+12% this month"
    gradient="from-indigo-500 to-blue-600"
  />


  <Kpi
    title="Active Products"
    value={activeProducts}
    format={prNum}
    icon={Layers}
    subtitle="Currently available"
    trend="Healthy stock"
    gradient="from-emerald-500 to-teal-600"
  />


  <Kpi
    title="Low Stock Alerts"
    value={lowStock.length}
    format={prNum}
    icon={AlertTriangle}
    subtitle="Requires attention"
    trend="Action needed"
    danger
    gradient="from-rose-500 to-red-600"
  />


  <Kpi
    title="Inventory Value"
    value={inventoryValue}
    format={prInr}
    icon={IndianRupee}
    subtitle="Total asset value"
    trend="Live valuation"
    gradient="from-violet-500 to-purple-600"
  />

</motion.div>

     {/* ================= ENTERPRISE CATEGORY INSIGHTS ================= */}
<div className="relative p-6 overflow-hidden bg-white border shadow-sm rounded-3xl border-slate-200">

  {/* Background Glow */}
  <div className="absolute rounded-full -right-20 -top-20 h-52 w-52 bg-indigo-500/5 blur-3xl" />

  <div className="relative">

    {/* Header */}
    <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">

      <div>

        <div className="flex items-center gap-3">

          <div className="flex items-center justify-center shadow-lg h-11 w-11 rounded-2xl bg-gradient-to-br from-indigo-600 to-blue-600">
            <Boxes size={20} className="text-white" />
          </div>

          <div>
            <h2 className="text-xl font-bold text-slate-900">
              Product Category Insights
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              Analyze product distribution across business categories and
              monitor inventory allocation throughout the ReadyTech CRM &
              ERP ecosystem.
            </p>

          </div>

        </div>

      </div>

      <div className="px-4 py-2 border rounded-xl border-slate-200 bg-slate-50">

        <p className="text-xs text-slate-500">
          Total Categories
        </p>

        <p className="text-xl font-bold text-slate-900">
          {Object.keys(categorySummary).length}
        </p>

      </div>

    </div>



    {/* Categories */}
    <div className="grid gap-4 mt-6 sm:grid-cols-2 xl:grid-cols-4">

      {Object.keys(categorySummary).length === 0 && (

        <div className="py-10 text-center border border-dashed col-span-full rounded-2xl border-slate-300 bg-slate-50">

          <Boxes
            size={42}
            className="mx-auto mb-3 text-slate-300"
          />

          <h3 className="font-semibold text-slate-700">
            No Categories Found
          </h3>

          <p className="mt-1 text-sm text-slate-500">
            Product categories will appear here after products are added.
          </p>

        </div>

      )}


      {Object.entries(categorySummary).map(([cat, count]) => {

        const percentage =
          totalProducts > 0
            ? Math.round((count / totalProducts) * 100)
            : 0;

        return (

          <div
            key={cat}
            className="p-5 transition-all duration-300 border group rounded-2xl border-slate-200 bg-gradient-to-br from-white to-slate-50 hover:-translate-y-1 hover:shadow-lg"
          >

            <div className="flex items-center justify-between">

              <div>

                <span className="inline-flex px-3 py-1 text-xs font-semibold text-indigo-700 rounded-full bg-indigo-50">
                  {cat}
                </span>

                <h3 className="mt-4 text-2xl font-bold text-slate-900">
                  {count}
                </h3>

                <p className="text-sm text-slate-500">
                  Products Available
                </p>

              </div>


              <div className="flex items-center justify-center w-12 h-12 shadow-md rounded-2xl bg-gradient-to-br from-indigo-500 to-blue-600">

                <Boxes
                  size={20}
                  className="text-white"
                />

              </div>

            </div>



            {/* Progress */}
            <div className="mt-5">

              <div className="flex items-center justify-between mb-2 text-xs text-slate-500">

                <span>Category Share</span>

                <span>{percentage}%</span>

              </div>

              <div className="h-2 overflow-hidden rounded-full bg-slate-200">

                <div
                  className="h-full transition-all duration-700 rounded-full bg-gradient-to-r from-indigo-500 to-blue-600"
                  style={{
                    width: `${percentage}%`,
                  }}
                />

              </div>

            </div>

          </div>

        );

      })}

    </div>

  </div>

</div>

      {/* ================= ENTERPRISE SEARCH ================= */}
<div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">

  {/* Search Box */}
  <div className="relative w-full max-w-xl">

    <Search
      size={18}
      className="absolute -translate-y-1/2 left-4 top-1/2 text-slate-400"
    />

    <input
      type="text"
      value={search}
      onChange={(e) => setSearch(e.target.value)}
      placeholder="Search by Product Name, SKU, Barcode Number, Category, Brand..."
      className="w-full py-3 pl-12 pr-12 text-sm transition-all duration-300 bg-white border shadow-sm outline-none rounded-2xl border-slate-200 text-slate-700 placeholder:text-slate-400 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10"
    />

    {/* Clear Search */}
    {search && (
      <button
        onClick={() => setSearch("")}
        className="
          absolute
          right-3
          top-1/2
          -translate-y-1/2
          rounded-lg
          p-1.5
          text-slate-400
          transition
          hover:bg-slate-100
          hover:text-slate-700
        "
      >
        <X size={16} />
      </button>
    )}

  </div>

  {/* Search Info */}
  <div className="flex flex-wrap items-center gap-3">

    <div className="px-4 py-2 bg-white border shadow-sm rounded-xl border-slate-200">
      <p className="text-xs text-slate-500">
        Total Products
      </p>

      <p className="text-lg font-bold text-slate-900">
        {filteredProducts.length}
      </p>
    </div>

    <div className="px-4 py-2 border rounded-xl border-emerald-100 bg-emerald-50">
      <div className="flex items-center gap-2">
        <span className="w-2 h-2 rounded-full animate-pulse bg-emerald-500" />
        <span className="text-xs font-semibold text-emerald-700">
          Live Search Enabled
        </span>
      </div>
    </div>

  </div>

</div>

      {/* ================= ENTERPRISE PRODUCTS TABLE ================= */}
<div className="overflow-hidden bg-white border shadow-sm rounded-3xl border-slate-200">

  {/* Table Header */}
  <div className="flex flex-col gap-4 p-5 border-b border-slate-200 bg-gradient-to-r from-slate-50 to-white md:flex-row md:items-center md:justify-between">

    <div>

      <h2 className="text-xl font-bold text-slate-900">
        Product Inventory
      </h2>

      <p className="mt-1 text-sm text-slate-500">
        View, manage, and update product inventory across the ReadyTech CRM &
        ERP platform.
      </p>

    </div>

    <div className="flex items-center gap-3">

      <div className="px-4 py-2 bg-white border rounded-xl border-slate-200">

        <p className="text-xs text-slate-500">
          Total Records
        </p>

        <p className="text-lg font-bold text-slate-900">
          {filteredProducts.length}
        </p>

      </div>

    </div>

  </div>

  {/* Responsive Table */}
  <div className="overflow-x-auto">

    <table className="min-w-full">

      <thead className="sticky top-0 bg-slate-100">

        <tr className="text-xs font-semibold tracking-wider uppercase text-slate-600">

          <th className="px-6 py-4 text-left">
            Product
          </th>

          <th className="px-6 py-4 text-left">
            SKU
          </th>

          <th className="px-6 py-4 text-left">
            Barcode
          </th>

          <th className="px-6 py-4 text-left">
            Category
          </th>

          <th className="px-6 py-4 text-right">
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

            <td
              colSpan={8}
              className="py-16 text-center"
            >

              <Package
                size={50}
                className="mx-auto mb-3 text-slate-300"
              />

              <h3 className="text-lg font-semibold text-slate-700">
                No Products Found
              </h3>

              <p className="mt-1 text-sm text-slate-500">
                Add your first product to begin managing inventory.
              </p>

            </td>

          </tr>

        )}

        {filteredProducts.map((p) => (

          <tr
            key={p._id}
            className="transition border-t hover:bg-indigo-50/40"
          >

            {/* Product */}
            <td className="px-6 py-4">

              <div className="flex items-center gap-3">

                <div className="flex items-center justify-center font-semibold text-white shadow h-11 w-11 rounded-xl bg-gradient-to-br from-indigo-500 to-blue-600">

                  {p.name?.charAt(0).toUpperCase()}

                </div>

                <div>

                  <p className="font-semibold text-slate-900">
                    {p.name}
                  </p>

                  <p className="text-xs text-slate-500">
                    ReadyTech Product
                  </p>

                </div>

              </div>

            </td>

            {/* SKU */}
            <td className="px-6 py-4 font-medium text-slate-600">
              {p.sku || "—"}
            </td>

            {/* Barcode */}
            <td className="px-6 py-4 font-mono text-xs tracking-wider text-slate-600">
              {getProductBarcode(p) || "—"}
            </td>

            {/* Category */}
            <td className="px-6 py-4">

              <span className="px-3 py-1 text-xs font-semibold text-indigo-700 rounded-full bg-indigo-50">

                {p.category || "General"}

              </span>

            </td>

            {/* Price */}
            <td className="px-6 py-4 font-semibold text-right text-slate-900">
              ₹{Number(p.price).toLocaleString()}
            </td>

            {/* Stock */}
<td className="px-6 py-4 text-center">
  <span
    className={`rounded-full px-3 py-1 text-xs font-semibold ${
      p.stockQuantity <= 5
        ? "bg-red-100 text-red-700"
        : "bg-emerald-100 text-emerald-700"
    }`}
  >
    {p.stockQuantity} Units
  </span>
</td>

            {/* Status */}
            <td className="px-6 py-4 text-center">

              <span
                className={`rounded-full px-3 py-1 text-xs font-semibold ${
                  p.status === "Active"
                    ? "bg-emerald-100 text-emerald-700"
                    : "bg-red-200 text-red-600"
                }`}
              >
                {p.status}
              </span>

            </td>

            {/* Actions */}
            <td className="px-6 py-4">

              <div className="flex justify-center gap-2">

                <button
                  onClick={() => {
                    setForm(p);
                    setDrawerOpen(true);
                  }}
                  className="p-2 transition duration-200 bg-white border rounded-xl border-slate-200 hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-600 hover:-translate-y-0.5 hover:shadow-md hover:shadow-indigo-500/10 active:translate-y-0 active:scale-90 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-300"
                >
                  <Pencil size={16} />
                </button>

                <button
                  onClick={() => deleteProduct(p._id)}
                  className="p-2 text-red-600 transition duration-200 border border-red-200 rounded-xl bg-red-50 hover:bg-red-100 hover:-translate-y-0.5 hover:shadow-md hover:shadow-red-500/10 active:translate-y-0 active:scale-90 focus:outline-none focus-visible:ring-2 focus-visible:ring-red-300"
                >
                  <Trash2 size={16} />
                </button>

              </div>

            </td>

          </tr>

        ))}

      </tbody>

    </table>

  </div>

</div>

      {/* ================= ENTERPRISE PRODUCT DRAWER ================= */}
{drawerOpen && (
  <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-sm">

    <div className="flex flex-col w-full h-full max-w-2xl bg-white shadow-2xl">

      {/* Header */}
      <div className="flex items-center justify-between px-6 py-5 text-white border-b border-slate-200 bg-gradient-to-r from-slate-900 via-indigo-900 to-blue-900">

        <div>

          <h2 className="text-xl font-bold">
            {form._id ? "Edit Product" : "Create New Product"}
          </h2>

          <p className="mt-1 text-sm text-slate-300">
            ReadyTech CRM & ERP Product Management
          </p>

        </div>

        <button
          type="button"
          onClick={() => setDrawerOpen(false)}
          className="p-2 transition rounded-xl hover:bg-white/10"
        >
          <X size={22} />
        </button>

      </div>

      {/* Form */}
      <form
        onSubmit={saveProduct}
        className="flex-1 p-6 space-y-6 overflow-y-auto"
      >

        {/* Product Information */}
        <div>

          <h3 className="mb-4 text-lg font-semibold text-slate-800">
            Product Information
          </h3>

          <div className="grid gap-5 md:grid-cols-2">

            <div>
              <label className="block mb-2 text-sm font-medium text-slate-700">
                Product Name *
              </label>

              <input
                required
                value={form.name}
                onChange={(e) =>
                  setForm({
                    ...form,
                    name: e.target.value,
                  })
                }
                className="w-full px-4 py-3 text-sm border outline-none rounded-xl border-slate-300 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10"
                placeholder="Apple iPhone 16"
              />
            </div>

            <div>
              <label className="block mb-2 text-sm font-medium text-slate-700">
                SKU
              </label>

              <input
                value={form.sku || ""}
                onChange={(e) => setForm({ ...form, sku: e.target.value })}
                required={Boolean(form._id)}
                className="w-full px-4 py-3 text-sm border outline-none rounded-xl border-slate-300 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10"
                placeholder="Auto generated if left blank"
              />
            </div>

            <div>
              <label className="block mb-2 text-sm font-medium text-slate-700">
                Category
              </label>

              <input
                value={form.category}
                onChange={(e) =>
                  setForm({
                    ...form,
                    category: e.target.value,
                  })
                }
                className="w-full px-4 py-3 text-sm border outline-none rounded-xl border-slate-300 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10"
                placeholder="Electronics"
              />
            </div>

            <div>
              <label className="block mb-2 text-sm font-medium text-slate-700">
                Status
              </label>

              <select
                value={form.status}
                onChange={(e) =>
                  setForm({
                    ...form,
                    status: e.target.value,
                  })
                }
                className="w-full px-4 py-3 text-sm border outline-none rounded-xl border-slate-300 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10"
              >
                <option>Active</option>
                <option>Inactive</option>
              </select>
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
                  className="flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium transition-all bg-white border shadow-sm rounded-xl border-slate-200 text-slate-700 hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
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

          <div className="grid gap-5 md:grid-cols-2">

            <div>
              <label className="block mb-2 text-sm font-medium text-slate-700">
                Selling Price (₹)
              </label>

              <input
                type="number"
                value={form.price}
                onChange={(e) =>
                  setForm({
                    ...form,
                    price: e.target.value,
                  })
                }
                className="w-full px-4 py-3 text-sm border outline-none rounded-xl border-slate-300 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10"
              />
            </div>

            <div>
              <label className="block mb-2 text-sm font-medium text-slate-700">
                Stock Quantity
              </label>

              <input
  type="number"
  value={form.stockQuantity}
  onChange={(e) =>
    setForm({
      ...form,
      stockQuantity: e.target.value,
    })
  }
  className="w-full px-4 py-3 text-sm border outline-none rounded-xl border-slate-300 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10"
/>
            </div>

          </div>

        </div>

        {/* Description */}
        <div>

          <label className="block mb-2 text-sm font-medium text-slate-700">
            Product Description
          </label>

          <textarea
            rows={5}
            value={form.description}
            onChange={(e) =>
              setForm({
                ...form,
                description: e.target.value,
              })
            }
            placeholder="Enter product description..."
            className="w-full px-4 py-3 text-sm border outline-none resize-none rounded-xl border-slate-300 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10"
          />

        </div>

        {/* Footer */}
        <div className="sticky bottom-0 flex justify-end gap-3 pt-5 bg-white border-t border-slate-200">

          <button
            type="button"
            onClick={() => setDrawerOpen(false)}
            className="px-6 py-3 font-medium transition border rounded-xl border-slate-300 hover:bg-slate-100"
          >
            Cancel
          </button>

          <button
            type="submit"
            className="rounded-xl bg-gradient-to-r from-slate-900 via-indigo-900 to-blue-900 px-8 py-3 font-semibold text-white shadow-lg transition hover:-translate-y-0.5 hover:shadow-xl"
          >
            {form._id ? "Update Product" : "Create Product"}
          </button>

        </div>

            </form>

    </div>

  </div>

)}
    </div>
  );
}

/* Eased count-up to the real value (≤700ms); animates from the previously shown value */
function usePrCountUp(target, duration = 700) {
  const end = Number(target) || 0;
  const [val, setVal] = useState(0);
  const fromRef = useRef(0);

  useEffect(() => {
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const from = fromRef.current;
    if (reduce || from === end) {
      fromRef.current = end;
      setVal(end);
      return;
    }
    let raf = 0;
    const start = performance.now();
    const tick = (now) => {
      const t = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - t, 3);
      const v = t < 1 ? Math.round(from + (end - from) * eased) : end;
      fromRef.current = v;
      setVal(v);
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [end, duration]);

  return val;
}

const prKpiItem = {
  hidden: { opacity: 0, y: 10 },
  show: { opacity: 1, y: 0, transition: { duration: 0.35, ease: [0.22, 1, 0.36, 1] } },
};

const Kpi = ({
  title,
  value,
  format,
  icon: Icon,
  subtitle,
  trend,
  gradient,
  danger
}) => {
  const shown = usePrCountUp(value);

  return (
    <motion.div
      variants={prKpiItem}
      whileHover={{ y: -4, transition: { duration: 0.25, ease: "easeOut" } }}
      className="relative p-5 overflow-hidden bg-white border shadow-sm pr-kpi group rounded-3xl border-slate-200 transition-[box-shadow,border-color] duration-300 hover:shadow-xl hover:shadow-slate-900/10 hover:border-slate-300"
    >

      {/* Animated accent line */}
      <span
        aria-hidden="true"
        className={`pr-kpi-bar absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r ${gradient} opacity-50 transition-opacity duration-300 group-hover:opacity-100`}
      />

      {/* Glow */}
      <div
        className={`
          absolute
          -right-10
          -top-10
          h-32
          w-32
          rounded-full
          bg-gradient-to-br
          ${gradient}
          opacity-10
          blur-2xl
          transition-opacity
          duration-300
          group-hover:opacity-25
        `}
      />


      <div className="relative flex items-start justify-between">


        {/* Text */}
        <div className="min-w-0">

          <p className="text-sm font-medium text-slate-500">
            {title}
          </p>


          <h2 className="mt-3 text-3xl font-bold tracking-tight truncate text-slate-900 tabular-nums">
            {format ? format(shown) : value}
          </h2>


          <p className="mt-2 text-xs text-slate-500">
            {subtitle}
          </p>


          <div
            className={`
              mt-3
              inline-flex
              rounded-full
              px-3
              py-1
              text-xs
              font-semibold
              ${
                danger
                  ? "bg-red-50 text-red-600"
                  : "bg-emerald-50 text-emerald-600"
              }
            `}
          >
            {trend}
          </div>

        </div>



        {/* Icon */}
        <motion.div
          initial={{ opacity: 0, scale: 0.6, rotate: -12 }}
          animate={{ opacity: 1, scale: 1, rotate: 0 }}
          transition={{ duration: 0.4, delay: 0.15, ease: [0.22, 1, 0.36, 1] }}
          className={`
            flex
            h-12
            w-12
            shrink-0
            items-center
            justify-center
            rounded-2xl
            bg-gradient-to-br
            ${gradient}
            shadow-lg
          `}
        >
          <Icon size={23} className="text-white transition-transform duration-300 pr-kpi-icon group-hover:scale-110 group-hover:-rotate-6" />
        </motion.div>


      </div>


    </motion.div>
  );
};
