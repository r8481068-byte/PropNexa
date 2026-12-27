import { lazy, Suspense, useEffect } from "react";
import { BrowserRouter, Routes, Route, useLocation } from "react-router-dom";

// Layout components (always needed immediately)
import Navbar from "./components/layout/Navbar";
import Footer from "./components/layout/Footer";
import CompareBar from "./components/compare/CompareBar";
import NotificationToast from "./components/notifications/NotificationToast";

// Lightweight entry & auth pages
import Home from "./pages/Home";
import Login from "./pages/Login";
import Register from "./pages/Register";

// Protected route
import ProtectedRoute from "./routes/ProtectedRoute";

// Route-level code splitting for heavy feature pages (Phase 12.2)
const Properties = lazy(() => import("./pages/Properties"));
const PropertyDetails = lazy(() => import("./pages/PropertyDetails"));
const CompareProperties = lazy(() => import("./pages/CompareProperties"));
const BuyerDashboard = lazy(() => import("./pages/buyer/BuyerDashboard"));
const BuyerFavorites = lazy(() => import("./pages/buyer/BuyerFavorites"));
const BuyerInquiries = lazy(() => import("./pages/buyer/BuyerInquiries"));
const BuyerPreferences = lazy(() => import("./pages/buyer/BuyerPreferences"));
const BuyerAppointments = lazy(() => import("./pages/BuyerAppointments"));
const OwnerDashboard = lazy(() => import("./pages/OwnerDashboard"));
const OwnerAppointments = lazy(() => import("./pages/OwnerAppointments"));
const OwnerAvailability = lazy(() => import("./pages/OwnerAvailability"));
const AdminDashboard = lazy(() => import("./pages/AdminDashboard"));
const Chat = lazy(() => import("./pages/Chat"));
const Notifications = lazy(() => import("./pages/Notifications"));
const NotificationSettings = lazy(() => import("./pages/NotificationSettings"));

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "auto" });
  }, [pathname]);
  return null;
}

function PageLoader() {
  return (
    <div className="min-h-[60vh] px-4 py-12 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl animate-pulse space-y-5">
        <div className="h-8 w-56 rounded-xl bg-slate-200" />
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-64 rounded-2xl bg-slate-200" />
          ))}
        </div>
      </div>
    </div>
  );
}

function App() {
  return (
    <BrowserRouter>
      <ScrollToTop />
      <Navbar />

      <Suspense fallback={<PageLoader />}>
        <Routes>
          {/* PUBLIC ROUTES */}
          <Route path="/" element={<Home />} />
          <Route path="/properties" element={<Properties />} />
          <Route path="/properties/:id" element={<PropertyDetails />} />
          <Route path="/compare" element={<CompareProperties />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />

          {/* BUYER PROTECTED ROUTES */}
          <Route element={<ProtectedRoute allowedRoles={["buyer"]} />}>
            <Route path="/buyer/dashboard" element={<BuyerDashboard />} />
            <Route path="/buyer/favorites" element={<BuyerFavorites />} />
            <Route path="/buyer/inquiries" element={<BuyerInquiries />} />
            <Route path="/buyer/preferences" element={<BuyerPreferences />} />
            <Route path="/my-appointments" element={<BuyerAppointments />} />
          </Route>

          {/* OWNER PROTECTED ROUTES */}
          <Route element={<ProtectedRoute allowedRoles={["owner"]} />}>
            <Route path="/owner/dashboard" element={<OwnerDashboard />} />
            <Route path="/owner/appointments" element={<OwnerAppointments />} />
            <Route path="/owner/availability" element={<OwnerAvailability />} />
          </Route>

          {/* SHARED AUTHENTICATED ROUTES (Phase 10: Chat & Notifications) */}
          <Route
            element={
              <ProtectedRoute allowedRoles={["buyer", "owner", "admin"]} />
            }
          >
            <Route path="/chat" element={<Chat />} />
            <Route path="/chat/:conversationId" element={<Chat />} />
            <Route path="/notifications" element={<Notifications />} />
            <Route
              path="/settings/notifications"
              element={<NotificationSettings />}
            />
          </Route>

          {/* ADMIN PROTECTED ROUTE */}
          <Route element={<ProtectedRoute allowedRoles={["admin"]} />}>
            <Route path="/admin/dashboard" element={<AdminDashboard />} />
          </Route>

          {/* 404 NOT FOUND */}
          <Route
            path="*"
            element={
              <div className="flex min-h-[60vh] flex-col items-center justify-center">
                <h1 className="text-5xl font-bold text-gray-800">404</h1>
                <p className="mt-3 text-gray-500">Page Not Found</p>
              </div>
            }
          />
        </Routes>
      </Suspense>

      <CompareBar />
      <NotificationToast />
      <Footer />
    </BrowserRouter>
  );
}

export default App;
