import { useEffect, useMemo, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import API from "../../services/api";
import { toast } from "react-hot-toast";
import {
  Users,
  Search,
  RefreshCcw,
  IndianRupee,
  FileText,
  Truck,
  Clock,
  CheckCircle,
  Package,
  Download,
  TrendingUp,
  Plus,
  Eye,
  Pencil,
  Trash2,
} from "lucide-react";

const EMPTY_ITEM = { product: "", qty: 1, price: 0 };

export default function SalesOrders() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");

  /* ===== SELECTION SOURCES (existing APIs) ===== */
  const [clients, setClients] = useState([]);
  const [products, setProducts] = useState([]);

  /* ===== CREATE / EDIT ===== */
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    customer: "",
    notes: "",
    items: [{ ...EMPTY_ITEM }],
  });

  /* ===== VIEW ===== */
  const [viewSO, setViewSO] = useState(null);

  /* ================= FETCH ================= */
  const fetchOrders = async () => {
    try {

      setLoading(true);

      const res = await API.get("/sales");

      console.log("Sales Orders:", res.data);


      const salesData =
        Array.isArray(res.data)
          ? res.data
          : res.data.orders ||
          res.data.sales ||
          res.data.salesOrders ||
          res.data.data ||
          [];


      console.log("Final Orders Array:", salesData);


      setOrders(salesData);


    } catch (err) {

      console.log(err);
      toast.error("Failed to fetch sales orders");

    } finally {

      setLoading(false);

    }
  };


  const fetchClients = async () => {
    try {
      const res = await API.get("/clients");
      setClients(
        Array.isArray(res.data)
          ? res.data
          : res.data?.clients || res.data?.data || []
      );
    } catch {
      /* interceptor already surfaced the error */
    }
  };

  const fetchProducts = async () => {
    try {
      const res = await API.get("/products");
      setProducts(
        Array.isArray(res.data)
          ? res.data
          : res.data?.products || res.data?.data || []
      );
    } catch {
      /* interceptor already surfaced the error */
    }
  };

  useEffect(() => {
    fetchOrders();
    fetchClients();
    fetchProducts();
  }, []);

  /* ================= FORM HELPERS ================= */
  const openCreate = () => {
    setEditingId(null);
    setForm({ customer: "", notes: "", items: [{ ...EMPTY_ITEM }] });
    setDrawerOpen(true);
  };

  const openEdit = (so) => {
    if (so.status !== "DRAFT") {
      return toast.error(`Only DRAFT orders can be edited (this is ${so.status})`);
    }

    setEditingId(so._id);
    setForm({
      customer: so.customer?._id || so.customer || "",
      notes: so.notes || "",
      items: (so.items || []).map((i) => ({
        product: i.product?._id || i.product || "",
        qty: i.qty ?? 1,
        price: i.price ?? 0,
      })),
    });
    setDrawerOpen(true);
  };

  const closeDrawer = () => {
    setDrawerOpen(false);
    setEditingId(null);
    setForm({ customer: "", notes: "", items: [{ ...EMPTY_ITEM }] });
  };

  const setItem = (index, key, value) =>
    setForm((prev) => ({
      ...prev,
      items: prev.items.map((item, i) =>
        i === index
          ? { ...item, [key]: key === "product" ? value : Number(value) }
          : item
      ),
    }));

  const addItemRow = () =>
    setForm((prev) => ({ ...prev, items: [...prev.items, { ...EMPTY_ITEM }] }));

  const removeItemRow = (index) =>
    setForm((prev) => ({
      ...prev,
      items:
        prev.items.length > 1
          ? prev.items.filter((_, i) => i !== index)
          : prev.items,
    }));

  /* Default the unit price from the selected product */
  const onProductChange = (index, productId) => {
    const picked = products.find((p) => p._id === productId);

    setForm((prev) => ({
      ...prev,
      items: prev.items.map((item, i) =>
        i === index
          ? {
              ...item,
              product: productId,
              price:
                Number(item.price) > 0
                  ? item.price
                  : Number(picked?.price ?? picked?.sellingPrice ?? 0),
            }
          : item
      ),
    }));
  };

  const formTotal = form.items.reduce(
    (sum, i) => sum + (Number(i.qty) || 0) * (Number(i.price) || 0),
    0
  );

  /* ================= CREATE / UPDATE ================= */
  const saveOrder = async (e) => {
    e?.preventDefault();

    if (!form.customer) return toast.error("Customer is required");

    const items = form.items.filter((i) => i.product);

    if (!items.length) return toast.error("At least one item is required");

    if (items.some((i) => Number(i.qty) < 1))
      return toast.error("Quantity must be at least 1");

    if (items.some((i) => Number(i.price) < 0))
      return toast.error("Unit price cannot be negative");

    const payload = {
      customer: form.customer,
      notes: form.notes?.trim() || "",
      items: items.map((i) => ({
        product: i.product,
        qty: Number(i.qty),
        price: Number(i.price),
      })),
    };

    try {
      setSaving(true);

      const res = editingId
        ? await API.put(`/sales/${editingId}`, payload)
        : await API.post("/sales", payload);

      toast.success(
        res.data?.message ||
          (editingId ? "Sales order updated" : "Sales order created")
      );

      closeDrawer();
      fetchOrders();
    } catch (err) {
      toast.error(
        err?.response?.data?.message ||
          (editingId ? "Failed to update sales order" : "Failed to create sales order")
      );
    } finally {
      setSaving(false);
    }
  };

  /* ================= VIEW ================= */
  const openView = async (id) => {
    try {
      const res = await API.get(`/sales/${id}`);
      setViewSO(res.data?.salesOrder || res.data);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to load sales order");
    }
  };

  /* ================= DELETE ================= */
  const deleteOrder = async (so) => {
    if (!confirm(`Delete ${so.soNumber}?`)) return;

    try {
      const res = await API.delete(`/sales/${so._id}`);
      toast.success(res.data?.message || "Sales order deleted");
      fetchOrders();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Delete failed");
    }
  };

  /* ================= FILTER ================= */
  const filteredOrders = useMemo(() => {

    return (Array.isArray(orders) ? orders : []).filter((so) => {
      const matchSearch =
        so.soNumber?.toLowerCase().includes(search.toLowerCase()) ||
        (so.customer?.companyName || "").toLowerCase().includes(search.toLowerCase());

      const matchStatus =
        statusFilter === "ALL" || so.status === statusFilter;

      return matchSearch && matchStatus;
    });
  }, [orders, search, statusFilter]);

  /* ================= KPI DATA ================= */
  const revenue = filteredOrders.reduce(
    (sum, so) =>
      sum +
      (so.items || []).reduce(
        (s, i) => s + i.qty * i.price,
        0
      ),
    0
  );

  const summary = {
    total: filteredOrders.length,
    approved: filteredOrders.filter(o => o.status === "Approved").length,
    pending: filteredOrders.filter(o => o.status === "Pending").length,
    delivered: filteredOrders.filter(o => o.status === "Delivered").length,
    pendingDelivery: filteredOrders.filter(o => o.deliveryStatus !== "Delivered").length,
    customers: new Set(
      filteredOrders.map(o => o.customer?.name)
    ).size,
  };

  const averageOrder =
    summary.total > 0
      ? Math.round(revenue / summary.total)
      : 0;

  /* ================= STATUS UI ================= */
  const statusStyle = {
    DRAFT: "bg-amber-100 text-amber-700",
    APPROVED: "bg-indigo-100 text-indigo-700",
    DELIVERED: "bg-emerald-100 text-emerald-700",
    CANCELLED: "bg-red-100 text-red-700",
  };

  /* ================= UI ================= */
  return (
    <div className="space-y-5">

      {/* ================= ENTERPRISE SALES ORDER HEADER ================= */}
      <div className="relative p-8 overflow-hidden text-white shadow-2xl rounded-3xl bg-gradient-to-r from-slate-900 via-indigo-900 to-blue-900">

        {/* Background Effects */}
        <div className="absolute rounded-full -top-24 -right-24 h-72 w-72 bg-cyan-400/10 blur-3xl" />
        <div className="absolute rounded-full -bottom-24 -left-24 h-72 w-72 bg-violet-500/10 blur-3xl" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(255,255,255,0.08),transparent_45%)]" />

        <div className="relative flex flex-col gap-8 xl:flex-row xl:items-center xl:justify-between">

          {/* Left */}
          <div className="flex items-start gap-5">

            <div className="flex items-center justify-center w-20 h-20 border rounded-3xl border-white/20 bg-white/10 backdrop-blur">
              <FileText size={38} className="text-cyan-300" />
            </div>

            <div>

              <div className="flex flex-wrap items-center gap-2 mb-3">

                <span className="px-3 py-1 text-xs font-semibold tracking-wider uppercase border rounded-full border-cyan-400/30 bg-cyan-400/10 text-cyan-200">
                  Enterprise ERP
                </span>

                <span className="px-3 py-1 text-xs font-semibold border rounded-full border-emerald-400/30 bg-emerald-500/10 text-emerald-300">
                  Live Order Management
                </span>

              </div>

              <h1 className="text-4xl font-bold tracking-tight">
                Sales Order Management
              </h1>

              <p className="max-w-3xl mt-3 text-sm leading-7 text-slate-300">

                Centralized platform to manage customer orders, quotations,
                invoicing, fulfillment, dispatch tracking, payment collection,
                revenue monitoring and order lifecycle management across the
                organization.

              </p>

              {/* Enterprise Highlights */}
              <div className="flex flex-wrap gap-5 mt-6 text-sm">

                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-emerald-400" />
                  Order Processing
                </div>

                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 bg-blue-400 rounded-full" />
                  Customer Management
                </div>

                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-amber-400" />
                  Revenue Tracking
                </div>

                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-violet-400" />
                  Delivery Monitoring
                </div>

                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-cyan-400" />
                  Invoice Integration
                </div>

              </div>

            </div>

          </div>

          {/* Right */}
          <div className="flex flex-wrap items-center justify-end gap-4">

            <button
              onClick={fetchOrders}
              className="flex h-14 min-w-[170px] items-center justify-center gap-2 rounded-2xl border border-white/20 bg-white/10 px-6 font-semibold backdrop-blur transition hover:-translate-y-1 hover:bg-white/20"
            >
              <RefreshCcw
                size={18}
                className={loading ? "animate-spin" : ""}
              />
              Refresh
            </button>

            <button
              onClick={openCreate}
              className="flex h-14 min-w-[220px] items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-500 to-green-600 px-6 font-semibold shadow-xl transition hover:-translate-y-1"
            >
              <Plus size={18} />
              Create Sales Order
            </button>

            <button
              className="flex h-14 min-w-[170px] items-center justify-center gap-2 rounded-2xl border border-white/20 bg-white/10 px-6 font-semibold backdrop-blur transition hover:-translate-y-1 hover:bg-white/20"
            >
              <Download size={18} />
              Export
            </button>

          </div>

        </div>

      </div>

      {/* ================= ENTERPRISE KPI SECTION ================= */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4 2xl:grid-cols-4">

        <PremiumStat
          title="Total Orders"
          value={summary.total}
          subtitle="All Sales Orders"
          icon={FileText}
          color="indigo"
        />

        <PremiumStat
          title="Approved"
          value={summary.approved}
          subtitle="Ready for Processing"
          icon={CheckCircle}
          color="emerald"
        />

        <PremiumStat
          title="Pending Approval"
          value={summary.pending}
          subtitle="Awaiting Review"
          icon={Clock}
          color="amber"
        />

        <PremiumStat
          title="Delivered"
          value={summary.delivered}
          subtitle="Completed Orders"
          icon={Truck}
          color="green"
        />

        <PremiumStat
          title="Pending Delivery"
          value={summary.pendingDelivery}
          subtitle="In Progress"
          icon={Package}
          color="orange"
        />

        <PremiumStat
          title="Revenue"
          value={`₹${revenue.toLocaleString()}`}
          subtitle="Sales Revenue"
          icon={IndianRupee}
          color="violet"
        />

        <PremiumStat
          title="Average Order"
          value={`₹${averageOrder.toLocaleString()}`}
          subtitle="Avg Order Value"
          icon={TrendingUp}
          color="cyan"
        />

        <PremiumStat
          title="Customers"
          value={summary.customers}
          subtitle="Active Customers"
          icon={Users}
          color="blue"
        />

      </div>


      {/* ================= ENTERPRISE SEARCH & FILTER BAR ================= */}
      <div className="p-6 bg-white border shadow-xl rounded-3xl border-slate-200 dark:border-slate-800 dark:bg-slate-900">

        <div className="flex flex-col gap-5 xl:flex-row xl:items-center xl:justify-between">

          {/* Left */}
          <div className="flex flex-col flex-1 gap-4 lg:flex-row lg:items-center">

            {/* Search */}
            <div className="relative w-full lg:w-[420px]">

              <Search
                size={20}
                className="absolute left-4 top-4 text-slate-400"
              />

              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search Sales Order, Customer, Invoice..."
                className="w-full rounded-2xl border border-slate-300 bg-white py-3.5 pl-12 pr-4 text-sm outline-none transition focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100 dark:border-slate-700 dark:bg-slate-800"
              />

            </div>

            {/* Status */}
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-2xl border border-slate-300 bg-white px-5 py-3.5 text-sm font-medium outline-none transition focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100 dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="ALL">All Status</option>
              <option value="DRAFT">Draft</option>
              <option value="APPROVED">Approved</option>
              <option value="PROCESSING">Processing</option>
              <option value="SHIPPED">Shipped</option>
              <option value="DELIVERED">Delivered</option>
              <option value="CANCELLED">Cancelled</option>
            </select>

            {/* Date */}
            <input
              type="date"
              className="rounded-2xl border border-slate-300 bg-white px-4 py-3.5 text-sm outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100 dark:border-slate-700 dark:bg-slate-800"
            />

            {/* Sort */}
            <select
              className="rounded-2xl border border-slate-300 bg-white px-5 py-3.5 text-sm font-medium outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100 dark:border-slate-700 dark:bg-slate-800"
            >
              <option>Newest First</option>
              <option>Oldest First</option>
              <option>Highest Amount</option>
              <option>Lowest Amount</option>
            </select>

          </div>

          {/* Right */}
          <div className="flex flex-wrap items-center gap-3">

            <button
              onClick={() => setStatusFilter("APPROVED")}
              className="px-5 py-3 text-sm font-semibold text-indigo-700 transition rounded-2xl bg-indigo-50 hover:bg-indigo-100"
            >
              Approved
            </button>

            <button
              onClick={() => setStatusFilter("DELIVERED")}
              className="px-5 py-3 text-sm font-semibold transition rounded-2xl bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
            >
              Delivered
            </button>

            <button
              onClick={() => setStatusFilter("PENDING")}
              className="px-5 py-3 text-sm font-semibold transition rounded-2xl bg-amber-50 text-amber-700 hover:bg-amber-100"
            >
              Pending
            </button>

            <button
              onClick={() => {
                setSearch("");
                setStatusFilter("ALL");
              }}
              className="px-5 py-3 text-sm font-semibold transition border rounded-2xl border-slate-300 text-slate-700 hover:bg-slate-100 dark:border-slate-700"
            >
              Clear Filters
            </button>

          </div>

        </div>

        {/* Bottom Info */}
        <div className="flex flex-col gap-3 pt-5 mt-5 text-sm border-t border-slate-200 lg:flex-row lg:items-center lg:justify-between dark:border-slate-700">

          <div className="flex flex-wrap items-center gap-3">

            <span className="px-3 py-1 font-medium text-indigo-700 bg-indigo-100 rounded-full">
              {filteredOrders.length} Orders
            </span>

            <span className="px-3 py-1 font-medium rounded-full bg-emerald-100 text-emerald-700">
              Revenue ₹{revenue.toLocaleString()}
            </span>

            <span className="px-3 py-1 font-medium rounded-full bg-amber-100 text-amber-700">
              Status : {statusFilter}
            </span>

          </div>

          <div className="text-sm text-slate-500">
            Last Updated : {new Date().toLocaleString()}
          </div>

        </div>

      </div>


      {/* ================= PREMIUM SALES ORDER TABLE ================= */}
      <div className="overflow-hidden bg-white border shadow-sm rounded-2xl border-slate-200 dark:border-slate-800 dark:bg-slate-900">

        {loading ? (
          <Loader />
        ) : filteredOrders.length === 0 ? (
          <Empty onCreate={openCreate} />
        ) : (

          <div className="overflow-x-auto">

            <table className="w-full text-sm">

              <thead className="bg-slate-50 dark:bg-slate-800">

                <tr>

                  <Th>Order</Th>
                  <Th>Customer</Th>
                  <Th>Items</Th>
                  <Th>Quantity</Th>
                  <Th>Amount</Th>
                  <Th>Status</Th>
                  <Th>Date</Th>
                  <Th>Created By</Th>
                  <Th>Actions</Th>

                </tr>

              </thead>


              <tbody>

                {filteredOrders.map((so) => {

                  const totalQty = (so.items || []).reduce(
                    (s, i) => s + (i.qty || 0),
                    0
                  );


                  const totalAmt = (so.items || []).reduce(
                    (s, i) => s + ((i.qty || 0) * (i.price || 0)),
                    0
                  );


                  const customerName =
                    so.customer?.companyName || so.customer?.contactPerson || "Unknown";


                  const initials =
                    customerName
                      .split(" ")
                      .map(x => x[0])
                      .join("")
                      .slice(0, 2)
                      .toUpperCase();



                  return (

                    <tr
                      key={so._id}
                      onClick={() => openView(so._id)}
                      className="transition border-t cursor-pointer hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800"
                    >


                      {/* ORDER */}
                      <Td>

                        <div>

                          <p className="font-semibold text-indigo-600">
                            {so.soNumber}
                          </p>

                          <p className="text-xs text-slate-400">
                            Sales Order
                          </p>

                        </div>

                      </Td>




                      {/* CUSTOMER */}
                      <Td>

                        <div className="flex items-center gap-3">


                          <div
                            className="flex items-center justify-center w-10 h-10 text-sm font-bold text-white rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600"
                          >
                            {initials}
                          </div>


                          <div>

                            <p className="font-semibold text-slate-800 dark:text-white">
                              {customerName}
                            </p>

                            <p className="text-xs text-slate-400">
                              Customer
                            </p>

                          </div>


                        </div>

                      </Td>





                      {/* ITEMS */}
                      <Td>

                        <div className="flex items-center gap-2">

                          <div className="p-2 text-blue-600 bg-blue-100 rounded-lg">

                            <FileText size={15} />

                          </div>


                          <span>
                            {so.items.length} items
                          </span>

                        </div>

                      </Td>





                      {/* QTY */}
                      <Td>

                        <span className="font-bold">
                          {totalQty}
                        </span>

                        <span className="ml-1 text-xs text-slate-400">
                          units
                        </span>

                      </Td>





                      {/* AMOUNT */}
                      <Td>

                        <div>

                          <p className="font-bold text-emerald-600">
                            ₹{totalAmt.toLocaleString()}
                          </p>

                          <p className="text-xs text-slate-400">
                            Order Value
                          </p>

                        </div>


                      </Td>





                      {/* STATUS */}
                      <Td>

                        <span
                          className={`
                    inline-flex
                    rounded-full
                    px-3
                    py-1
                    text-xs
                    font-semibold
                    ${statusStyle[so.status]}
                    `}
                        >

                          {so.status}

                        </span>


                      </Td>





                      {/* DATE */}
                      <Td>

                        <p className="text-slate-500">
                          {new Date(
                            so.createdAt
                          ).toLocaleDateString()}
                        </p>

                      </Td>





                      {/* USER */}
                      <Td>

                        <div className="flex items-center gap-2">

                          <div className="p-2 rounded-lg bg-slate-100">

                            <Users size={14} />

                          </div>


                          <span>
                            {so.createdBy?.name || "-"}
                          </span>

                        </div>


                      </Td>


                      {/* ACTIONS */}
                      <Td>

                        <div
                          className="flex items-center gap-2"
                          onClick={(e) => e.stopPropagation()}
                        >

                          <button
                            onClick={() => openView(so._id)}
                            title="View"
                            className="p-2 text-blue-600 transition bg-blue-100 rounded-xl hover:bg-blue-200"
                          >
                            <Eye size={15} />
                          </button>

                          <button
                            onClick={() => openEdit(so)}
                            title="Edit"
                            className="p-2 transition rounded-xl bg-amber-100 text-amber-600 hover:bg-amber-200"
                          >
                            <Pencil size={15} />
                          </button>

                          <button
                            onClick={() => deleteOrder(so)}
                            title="Delete"
                            className="p-2 text-red-600 transition bg-red-100 rounded-xl hover:bg-red-200"
                          >
                            <Trash2 size={15} />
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

      </div>

      {/* ================= CREATE / EDIT DRAWER ================= */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/50">
          <form
            onSubmit={saveOrder}
            className="flex h-full w-full max-w-2xl flex-col bg-white dark:bg-slate-900"
          >
            {/* Header */}
            <div className="flex items-center justify-between px-6 py-5 text-white bg-gradient-to-r from-indigo-700 via-violet-700 to-blue-700">
              <div>
                <h3 className="text-lg font-bold">
                  {editingId ? "Edit Sales Order" : "Create Sales Order"}
                </h3>
                <p className="mt-1 text-xs text-indigo-100">
                  Order number and totals are generated by the server.
                </p>
              </div>

              <button
                type="button"
                onClick={closeDrawer}
                className="px-3 py-1.5 text-sm rounded-xl bg-white/10 hover:bg-white/20"
              >
                Close
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 p-6 space-y-5 overflow-y-auto">

              {/* Customer */}
              <div>
                <label className="block mb-1 text-xs font-semibold text-slate-500">
                  Customer
                </label>

                <select
                  value={form.customer}
                  onChange={(e) =>
                    setForm({ ...form, customer: e.target.value })
                  }
                  className="w-full px-3 py-3 text-sm border rounded-2xl border-slate-200 bg-slate-50 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                >
                  <option value="">Select customer</option>
                  {clients.map((c) => (
                    <option key={c._id} value={c._id}>
                      {c.companyName || c.contactPerson}
                    </option>
                  ))}
                </select>
              </div>

              {/* Items */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-xs font-semibold text-slate-500">
                    Line Items
                  </label>

                  <button
                    type="button"
                    onClick={addItemRow}
                    className="flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-indigo-700 bg-indigo-100 rounded-xl hover:bg-indigo-200"
                  >
                    <Plus size={14} />
                    Add Item
                  </button>
                </div>

                <div className="space-y-3">
                  {form.items.map((item, index) => {
                    const lineTotal =
                      (Number(item.qty) || 0) * (Number(item.price) || 0);

                    return (
                      <div
                        key={index}
                        className="p-4 border rounded-2xl border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800"
                      >
                        <div className="grid gap-3 sm:grid-cols-12">

                          <div className="sm:col-span-5">
                            <label className="block mb-1 text-[11px] text-slate-500">
                              Product
                            </label>

                            <select
                              value={item.product}
                              onChange={(e) =>
                                onProductChange(index, e.target.value)
                              }
                              className="w-full px-3 py-2 text-sm bg-white border rounded-xl border-slate-200 focus:border-indigo-500 focus:outline-none dark:border-slate-600 dark:bg-slate-900 dark:text-white"
                            >
                              <option value="">Select product</option>
                              {products.map((p) => (
                                <option key={p._id} value={p._id}>
                                  {p.name}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div className="sm:col-span-2">
                            <label className="block mb-1 text-[11px] text-slate-500">
                              Qty
                            </label>

                            <input
                              type="number"
                              min="1"
                              value={item.qty}
                              onChange={(e) =>
                                setItem(index, "qty", e.target.value)
                              }
                              className="w-full px-3 py-2 text-sm bg-white border rounded-xl border-slate-200 focus:border-indigo-500 focus:outline-none dark:border-slate-600 dark:bg-slate-900 dark:text-white"
                            />
                          </div>

                          <div className="sm:col-span-3">
                            <label className="block mb-1 text-[11px] text-slate-500">
                              Unit Price
                            </label>

                            <input
                              type="number"
                              min="0"
                              value={item.price}
                              onChange={(e) =>
                                setItem(index, "price", e.target.value)
                              }
                              className="w-full px-3 py-2 text-sm bg-white border rounded-xl border-slate-200 focus:border-indigo-500 focus:outline-none dark:border-slate-600 dark:bg-slate-900 dark:text-white"
                            />
                          </div>

                          <div className="flex items-end justify-between gap-2 sm:col-span-2">
                            <div>
                              <label className="block mb-1 text-[11px] text-slate-500">
                                Line Total
                              </label>

                              <p className="py-2 text-sm font-bold text-emerald-600">
                                ₹{lineTotal.toLocaleString()}
                              </p>
                            </div>

                            {form.items.length > 1 && (
                              <button
                                type="button"
                                onClick={() => removeItemRow(index)}
                                className="p-2 mb-1 text-red-600 bg-red-100 rounded-xl hover:bg-red-200"
                              >
                                <Trash2 size={14} />
                              </button>
                            )}
                          </div>

                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Notes */}
              <div>
                <label className="block mb-1 text-xs font-semibold text-slate-500">
                  Notes
                </label>

                <textarea
                  rows={3}
                  maxLength={1000}
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  placeholder="Delivery instructions, payment terms..."
                  className="w-full px-3 py-3 text-sm border rounded-2xl border-slate-200 bg-slate-50 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
            </div>

            {/* Footer */}
            <div className="flex items-center justify-between gap-4 px-6 py-5 border-t border-slate-200 dark:border-slate-700">
              <div>
                <p className="text-xs text-slate-500">Grand Total</p>
                <p className="text-xl font-bold text-emerald-600">
                  ₹{formTotal.toLocaleString()}
                </p>
              </div>

              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={closeDrawer}
                  disabled={saving}
                  className="px-5 py-3 text-sm font-semibold border rounded-2xl border-slate-300 text-slate-700 hover:bg-slate-100 disabled:opacity-50 dark:border-slate-600 dark:text-white"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={saving}
                  className="px-6 py-3 text-sm font-semibold text-white rounded-2xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:shadow-xl disabled:opacity-50"
                >
                  {saving
                    ? "Saving..."
                    : editingId
                    ? "Update Sales Order"
                    : "Create Sales Order"}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* ================= VIEW MODAL ================= */}
      {viewSO && (
        <div className="fixed inset-0 z-50 grid p-4 bg-slate-900/50 place-items-center">
          <div className="w-full max-w-xl overflow-hidden bg-white shadow-2xl rounded-3xl dark:bg-slate-900">

            <div className="flex items-center justify-between px-6 py-5 text-white bg-gradient-to-r from-indigo-700 via-violet-700 to-blue-700">
              <div>
                <h3 className="text-lg font-bold">{viewSO.soNumber}</h3>
                <p className="mt-1 text-xs text-indigo-100">
                  {viewSO.customer?.companyName || viewSO.customer?.contactPerson || "—"} ·{" "}
                  {viewSO.createdAt
                    ? new Date(viewSO.createdAt).toLocaleDateString()
                    : "—"}
                </p>
              </div>

              <button
                onClick={() => setViewSO(null)}
                className="px-3 py-1.5 text-sm rounded-xl bg-white/10 hover:bg-white/20"
              >
                Close
              </button>
            </div>

            <div className="p-6">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-xs uppercase text-slate-500">
                    <th className="py-2 text-left">Product</th>
                    <th className="py-2 text-right">Qty</th>
                    <th className="py-2 text-right">Price</th>
                    <th className="py-2 text-right">Line Total</th>
                  </tr>
                </thead>

                <tbody>
                  {(viewSO.items || []).map((item, i) => (
                    <tr key={i} className="border-t border-slate-100">
                      <td className="py-2">{item.product?.name || "—"}</td>
                      <td className="py-2 text-right">{item.qty}</td>
                      <td className="py-2 text-right">
                        ₹{(item.price || 0).toLocaleString()}
                      </td>
                      <td className="py-2 font-semibold text-right">
                        ₹
                        {(
                          item.lineTotal ??
                          (item.qty || 0) * (item.price || 0)
                        ).toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {viewSO.notes && (
                <p className="p-3 mt-4 text-xs border rounded-xl border-slate-200 bg-slate-50 text-slate-600">
                  {viewSO.notes}
                </p>
              )}

              <div className="flex items-center justify-between pt-4 mt-4 border-t border-slate-200 dark:border-slate-700">
                <span className="px-3 py-1 text-xs font-semibold rounded-full bg-slate-100 text-slate-700">
                  {viewSO.status}
                </span>

                <div className="text-right">
                  <p className="text-xs text-slate-500">Grand Total</p>
                  <p className="text-xl font-bold text-emerald-600">
                    ₹
                    {(
                      viewSO.totalAmount ??
                      (viewSO.items || []).reduce(
                        (s, i) => s + (i.qty || 0) * (i.price || 0),
                        0
                      )
                    ).toLocaleString()}
                  </p>
                </div>
              </div>
            </div>

          </div>
        </div>
      )}
    </div>
  );
}

/* ================= PREMIUM UI PARTS ================= */

function AnimatedMetric({ value, reduceMotion }) {
  const raw = String(value);
  const match = raw.match(/^([^0-9-]*)(-?[\d,]+(?:\.\d+)?)(.*)$/);
  const target = typeof value === "number"
    ? value
    : match
      ? Number(match[2].replace(/,/g, ""))
      : null;
  const prefix = typeof value === "number" ? "" : (match?.[1] || "");
  const suffix = typeof value === "number" ? "" : (match?.[3] || "");
  const [current, setCurrent] = useState(0);

  useEffect(() => {
    if (target === null) return;

    if (reduceMotion) {
      setCurrent(target);
      return;
    }

    let frame;
    const startTime = performance.now();
    const duration = 850;

    const animate = (now) => {
      const progress = Math.min((now - startTime) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 4);
      setCurrent(target * eased);

      if (progress < 1) {
        frame = requestAnimationFrame(animate);
      }
    };

    frame = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frame);
  }, [target, reduceMotion]);

  if (target === null) return value;

  const formatted = Number.isInteger(target)
    ? Math.round(current).toLocaleString("en-IN")
    : current.toLocaleString("en-IN", { maximumFractionDigits: 2 });

  return <>{prefix}{formatted}{suffix}</>;
}

function PremiumStat({
  title,
  value,
  subtitle,
  icon: Icon,
  color = "slate",
}) {
  const shouldReduceMotion = useReducedMotion();

  const styles = {
    slate: "from-slate-500 to-slate-700",
    indigo: "from-indigo-500 to-violet-600",
    emerald: "from-emerald-500 to-green-600",
    green: "from-green-500 to-emerald-600",
    amber: "from-amber-500 to-orange-500",
    orange: "from-orange-500 to-amber-600",
    violet: "from-violet-500 to-fuchsia-600",
    blue: "from-blue-500 to-cyan-600",
    cyan: "from-cyan-500 to-sky-600",
    red: "from-red-500 to-rose-600",
  };

  return (
    <motion.div
      initial={shouldReduceMotion ? false : { opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={shouldReduceMotion ? undefined : { y: -5, scale: 1.01 }}
      transition={{ duration: 0.35, ease: "easeOut" }}
      className="group relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_8px_28px_-20px_rgba(30,41,59,.35)] transition-shadow hover:shadow-xl dark:border-slate-800 dark:bg-slate-900"
    >
      <div className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${styles[color] || styles.slate}`} />
      <div className="pointer-events-none absolute -right-10 -top-10 h-28 w-28 rounded-full bg-indigo-400/10 blur-2xl transition-all duration-500 group-hover:scale-150" />

      <div className="relative flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-500 dark:text-slate-400">
            {title}
          </p>
          <h2 className="mt-3 text-2xl font-black tracking-tight text-slate-900 tabular-nums sm:text-3xl dark:text-white">
            <AnimatedMetric value={value} reduceMotion={shouldReduceMotion} />
          </h2>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            {subtitle}
          </p>
        </div>

        <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${styles[color] || styles.slate} text-white shadow-lg transition-transform duration-300 group-hover:rotate-6 group-hover:scale-110`}>
          <Icon size={21} />
        </div>
      </div>

      <div className="relative mt-5 flex items-center gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
        <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
          Current order snapshot
        </span>
      </div>
    </motion.div>
  );
}

function Th({ children }) {

  return (

    <th className="px-6 py-5 text-left text-xs font-bold uppercase tracking-[0.18em] text-slate-500 dark:text-slate-300">

      {children}

    </th>

  );

}



function Td({ children, className = "" }) {

  return (

    <td
      className={`px-6 py-5 align-middle text-sm text-slate-700 dark:text-slate-200 ${className}`}
    >
      {children}
    </td>

  );

}



function Loader() {

  return (

    <div className="p-8 space-y-4">

      {[1, 2, 3, 4, 5].map((i) => (

        <div
          key={i}
          className="flex items-center gap-4 p-4 border rounded-2xl border-slate-200 dark:border-slate-800"
        >

          <div className="w-12 h-12 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-700" />

          <div className="flex-1 space-y-2">

            <div className="w-48 h-4 rounded animate-pulse bg-slate-200 dark:bg-slate-700" />

            <div className="h-3 rounded w-72 animate-pulse bg-slate-100 dark:bg-slate-800" />

          </div>

          <div className="h-10 w-28 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-700" />

        </div>

      ))}

    </div>

  );

}



function Empty({ onCreate }) {

  return (

    <div className="flex flex-col items-center justify-center py-24">

      <div className="flex items-center justify-center rounded-full shadow-2xl h-28 w-28 bg-gradient-to-r from-indigo-500 to-violet-600">

        <FileText
          size={52}
          className="text-white"
        />

      </div>

      <h2 className="mt-8 text-2xl font-bold text-slate-900 dark:text-white">
        No Sales Orders Available
      </h2>

      <p className="max-w-md mt-3 text-sm leading-7 text-center text-slate-500">
        No sales orders match your current search or filters.
        Create a new sales order to start tracking customer purchases,
        invoicing, fulfillment, and revenue.
      </p>

      <button
        onClick={onCreate}
        className="px-6 py-3 mt-8 font-semibold text-white transition shadow-lg rounded-2xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:-translate-y-1 hover:shadow-2xl"
      >
        Create Sales Order
      </button>

    </div>

  );

}