import { BrowserRouter as Router, Routes, Route, Navigate } from "react-router-dom";
import { Suspense, lazy } from "react";
import { Toaster } from "react-hot-toast";
import ProtectedRoute from "./components/ProtectedRoute";

/* ================== LAYOUT ================== */
import DashboardLayout from "./pages/DashboardLayout";

/* ================== AUTH ================== */
import Login from "./pages/Login";

/* ================== LAZY LOAD MODULES ================== */
/* Core CRM */
const DashboardPage = lazy(() => import("./pages/DashboardPage"));
const Clients = lazy(() => import("./pages/Clients"));
const Products = lazy(() => import("./pages/Products"));
const Leads = lazy(() => import("./pages/Leads"));
const Users = lazy(() => import("./pages/Users"));
const AuditLogs = lazy(() => import("./pages/AuditLogs"));

/* ================== AUTOMATION ================== */

const Automations = lazy(
  () => import("./pages/Automation/Automations")
);

const AutomationBuilder = lazy(
  () => import("./pages/Automation/AutomationBuilder")
);

const AutomationDetails = lazy(
  () => import("./pages/Automation/AutomationDetails")
);

const AutomationTemplates = lazy(
  () => import("./pages/Automation/AutomationTemplates")
);


/* AI Tools */
const AIContentGenerator = lazy(() => import("./pages/AIContentGenerator"));
const AISEOTool = lazy(() => import("./pages/AISEOTool"));
const AIEmailGenerator = lazy(() => import("./pages/AIEmailGenerator"));
const AICustomerCommunication = lazy(() => import("./pages/AICustomerCommunication"));
const AISalesRecommendations = lazy(() => import("./pages/AISalesRecommendations"));

/* Billing */
const InvoiceList = lazy(() => import("./pages/InvoiceList"));
const CreateInvoice = lazy(() => import("./pages/CreateInvoice"));
const ViewInvoice = lazy(() => import("./pages/ViewInvoice"));
const InvoiceAnalytics = lazy(() => import("./pages/InvoiceAnalytics"));

/* Salesforce */
const SalesforceModule = lazy(() => import("./pages/SalesforceModule"));
const SalesforceDashboard = lazy(() => import("./pages/SalesforceDashboard"));
const LeadsTab = lazy(() => import("./components/LeadsTab"));
const OpportunitiesTab = lazy(() => import("./components/OpportunitiesTab"));
const ActivitiesTab = lazy(() => import("./components/ActivitiesTab"));

/* ERP / Stocks */
const StockProducts = lazy(() => import("./pages/Stcoks/Products"));
const Warehouses = lazy(() => import("./pages/Stcoks/Warehouses"));
const Vendors = lazy(() => import("./pages/Stcoks/Vendors"));
const PurchaseOrders = lazy(() => import("./pages/Stcoks/PurchaseOrders"));
const SalesOrders = lazy(() => import("./pages/Stcoks/SalesOrders"));
const Inventory = lazy(() => import("./pages/Stcoks/Inventory"));
const StockAdjustment = lazy(() => import("./pages/Stcoks/StockAdjustment"));
const WarehouseTransfer = lazy(() => import("./pages/Stcoks/WarehouseTransfer"));

/* HR */
const HR = lazy(() => import("./pages/HR"));

/* Integrations */
const MetaIntegration = lazy(() => import("./pages/Integrations/MetaIntegration"));
const WhatsAppIntegration = lazy(() => import("./pages/Integrations/WhatsAppIntegration"));
const InstagramInbox = lazy(() => import("./pages/Integrations/InstagramInbox"));
const EmailIntegration = lazy(() => import("./pages/Integrations/EmailIntegration"));
const ShopifyIntegration = lazy(() => import("./pages/Integrations/ShopifyIntegration"));
const ShopifyReturn = lazy(() => import("./pages/Integrations/ShopifyReturn"));
const WhatsAppMobileSignup = lazy(() => import("./pages/Integrations/WhatsAppMobileSignup"));

/* Public Legal Pages (no authentication required) */
const PrivacyPolicy = lazy(() =>
  import("./pages/LegalPages").then((m) => ({ default: m.PrivacyPolicy }))
);
const TermsOfService = lazy(() =>
  import("./pages/LegalPages").then((m) => ({ default: m.TermsOfService }))
);
const DataDeletion = lazy(() =>
  import("./pages/LegalPages").then((m) => ({ default: m.DataDeletion }))
);

/* Info / Settings */
const WhyReadyTech = lazy(() => import("./pages/WhyReadyTech"));
const ContactPage = lazy(() => import("./pages/ContactPage"));
const SettingsPage = lazy(() => import("./pages/SettingsPage"));
const Notifications = lazy(() => import("./pages/Notifications"));
const ProfilePage = lazy(() => import("./pages/ProfilePage"));

/* ================== LOADER ================== */
const Loader = () => (
  <div className="flex items-center justify-center h-screen text-lg font-semibold">
    Loading ReadyTech CRM...
  </div>
);

export default function App() {
  return (
    <Router>
      {/* Renders every react-hot-toast success/error message app-wide */}
      <Toaster position="top-right" toastOptions={{ duration: 4000, style: { fontSize: "14px" } }} />
      <Suspense fallback={<Loader />}>
        <Routes>

          {/* ================= PUBLIC ROUTES ================= */}
          <Route path="/login" element={<Login />} />

          {/* Legal pages – publicly accessible, no login required */}
          <Route path="/privacy-policy" element={<PrivacyPolicy />} />
          <Route path="/terms" element={<TermsOfService />} />
          <Route path="/data-deletion" element={<DataDeletion />} />

          {/* Shopify redirects land here (public); finishing still needs the admin's login */}
          <Route path="/shopify/return" element={<ShopifyReturn />} />

          {/* WhatsApp Embedded Signup hand-off for the mobile app (public; returns to the app) */}
          <Route path="/whatsapp/mobile-signup" element={<WhatsAppMobileSignup />} />

          {/* ================= PROTECTED AREA ================= */}
          <Route
            path="/"
            element={
              <ProtectedRoute>
                <DashboardLayout />
              </ProtectedRoute>
            }
          >
            {/* Default Redirect */}
            <Route index element={<Navigate to="dashboard" replace />} />

            {/* ======================================================
                          CORE CRM MODULE
            ====================================================== */}
            <Route path="dashboard" element={<DashboardPage />} />
            <Route path="clients" element={<Clients />} />
            <Route path="products" element={<Products />} />
            <Route path="leads" element={<Leads />} />
            <Route path="users" element={<Users />} />
            <Route path="auditlogs" element={<AuditLogs />} />
            <Route path="ai/content-generator" element={<AIContentGenerator />} />
            <Route path="ai/seo-tool" element={<AISEOTool />} />
            <Route path="ai/email-generator" element={<AIEmailGenerator />} />
            <Route path="ai/customer-communication" element={<AICustomerCommunication />} />
            <Route path="ai/sales-recommendations" element={<AISalesRecommendations />} />

{/* ======================================================
              AUTOMATION MODULE
====================================================== */}

<Route path="automations">

  



{/* /automations */}
  <Route
    index
    element={<Automations />}
  />

  {/* /automations/create */}
  <Route
    path="create"
    element={<AutomationBuilder />}
  />

  {/* /automations/templates */}
  <Route
    path="templates"
    element={<AutomationTemplates />}
  />

  {/* /automations/:id */}
  <Route
    path=":id"
    element={<AutomationDetails />}
  />

  {/* /automations/:id/edit */}
  <Route
    path=":id/edit"
    element={<AutomationBuilder />}
  />

</Route>

            {/* ======================================================
                          BILLING MODULE
            ====================================================== */}
            <Route path="invoices">
              <Route index element={<InvoiceList />} />
              <Route path="create" element={<CreateInvoice />} />
              <Route path="analytics" element={<InvoiceAnalytics />} />
              <Route path=":id" element={<ViewInvoice />} />
            </Route>

            {/* ======================================================
                          SALESFORCE MODULE
            ====================================================== */}
            <Route path="salesforce" element={<SalesforceModule />}>
              <Route index element={<Navigate to="dashboard" replace />} />
              <Route path="dashboard" element={<SalesforceDashboard />} />
              <Route path="leads" element={<LeadsTab />} />
              <Route path="opportunities" element={<OpportunitiesTab />} />
              <Route path="activities" element={<ActivitiesTab />} />
            </Route>

            {/* ======================================================
                          ERP / STOCKS MODULE
            ====================================================== */}
            <Route path="stocks">
              <Route index element={<Navigate to="products" replace />} />
              <Route path="products" element={<StockProducts />} />
              <Route path="warehouses" element={<Warehouses />} />
              <Route path="vendors" element={<Vendors />} />
              <Route path="purchase-orders" element={<PurchaseOrders />} />
              <Route path="sales-orders" element={<SalesOrders />} />
              <Route path="inventory" element={<Inventory />} />
              <Route path="stock-adjustment" element={<StockAdjustment />} />
              <Route path="warehouse-transfer" element={<WarehouseTransfer />} />
            </Route>

            {/* ======================================================
                          HR MODULE
            ====================================================== */}
            <Route path="hr" element={<HR />} />

            {/* ======================================================
                          INTEGRATIONS MODULE
            ====================================================== */}
            <Route path="integrations/meta" element={<MetaIntegration />} />
            <Route path="integrations/whatsapp" element={<WhatsAppIntegration />} />
            <Route path="integrations/instagram" element={<InstagramInbox />} />
            <Route path="integrations/email" element={<EmailIntegration />} />
            <Route path="integrations/shopify" element={<ShopifyIntegration />} />

            {/* ======================================================
                          SETTINGS & INFO
            ====================================================== */}
            <Route path="why-readytech" element={<WhyReadyTech />} />
            <Route path="contact" element={<ContactPage />} />
            <Route path="settings" element={<SettingsPage />} />
            <Route path="notifications" element={<Notifications />} />
            <Route path="profile" element={<ProfilePage />} />

          </Route>

          {/* ================= FALLBACK ================= */}
          <Route path="*" element={<Navigate to="/login" replace />} />

        </Routes>
      </Suspense>
    </Router>
  );
}
