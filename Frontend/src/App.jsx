import { lazy, Suspense, useEffect } from "react";
import { BrowserRouter, Routes, Route, useLocation } from "react-router-dom";

// Layout components (always needed immediately)
import Navbar from "./components/layout/Navbar";
import Footer from "./components/layout/Footer";
import RoleDashboardShell from "./components/layout/RoleDashboardShell";
import CompareBar from "./components/compare/CompareBar";
import NotificationToast from "./components/notifications/NotificationToast";

// Lightweight entry & auth pages
import Home from "./pages/Home";
import Login from "./pages/Login";
import Register from "./pages/Register";

// Protected route
import ProtectedRoute from "./routes/ProtectedRoute";

// Route-level code splitting for feature pages (Phase 12.2 + Luxury Minimalist)
const About = lazy(() => import("./pages/About"));
const AgentServices = lazy(() => import("./pages/AgentServices"));
const FeaturedProjectDetails = lazy(() => import("./pages/FeaturedProjectDetails"));
const PropertyGallery = lazy(() => import("./pages/PropertyGallery"));
const Properties = lazy(() => import("./pages/Properties"));
const PropertyDetails = lazy(() => import("./pages/PropertyDetails"));
const CompareProperties = lazy(() => import("./pages/CompareProperties"));
const BuyerDashboard = lazy(() => import("./pages/buyer/BuyerDashboard"));
const BuyerFavorites = lazy(() => import("./pages/buyer/BuyerFavorites"));
const BuyerInquiries = lazy(() => import("./pages/buyer/BuyerInquiries"));
const BuyerPreferences = lazy(() => import("./pages/buyer/BuyerPreferences"));
const BuyerSettings = lazy(() => import("./pages/buyer/BuyerSettings"));
const BuyerAppointments = lazy(() => import("./pages/BuyerAppointments"));
const OwnerDashboard = lazy(() => import("./pages/OwnerDashboard"));
const OwnerMyProperties = lazy(() => import("./pages/owner/OwnerMyProperties"));
const OwnerPropertyForm = lazy(() => import("./pages/owner/OwnerPropertyForm"));
const OwnerInquiries = lazy(() => import("./pages/owner/OwnerInquiries"));
const OwnerSettings = lazy(() => import("./pages/owner/OwnerSettings"));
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
    <div className="min-h-[60vh] bg-[#FFFFFF] px-4 py-12 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl animate-pulse space-y-5">
        <div className="h-8 w-56 rounded-xl bg-[#F2EEE6]" />
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-64 rounded-2xl bg-[#F2EEE6]" />
          ))}
        </div>
      </div>
    </div>
  );
}

function App() {
  return (
    <BrowserRouter>
      <div className="min-h-screen bg-[#FFFFFF] text-[#252525]">
        <ScrollToTop />
        <Navbar />

        <div className="lux-shell">
          <Suspense fallback={<PageLoader />}>
            <Routes>
              {/* PUBLIC ROUTES */}
              <Route path="/" element={<Home />} />
              <Route path="/about" element={<About />} />
              <Route path="/agent-services" element={<AgentServices />} />
              <Route
                path="/featured-projects/:slug"
                element={<FeaturedProjectDetails />}
              />
              <Route path="/gallery" element={<PropertyGallery />} />
              <Route path="/properties" element={<Properties />} />
              <Route path="/properties/:id" element={<PropertyDetails />} />
              <Route path="/compare" element={<CompareProperties />} />
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />

              {/* BUYER PROTECTED ROUTES (with Luxury Minimalist Buyer Sidebar) */}
              <Route element={<ProtectedRoute allowedRoles={["buyer"]} />}>
                <Route
                  path="/buyer/dashboard"
                  element={
                    <RoleDashboardShell role="buyer">
                      <BuyerDashboard />
                    </RoleDashboardShell>
                  }
                />
                <Route
                  path="/buyer/favorites"
                  element={
                    <RoleDashboardShell role="buyer">
                      <BuyerFavorites />
                    </RoleDashboardShell>
                  }
                />
                <Route
                  path="/buyer/inquiries"
                  element={
                    <RoleDashboardShell role="buyer">
                      <BuyerInquiries />
                    </RoleDashboardShell>
                  }
                />
                <Route
                  path="/buyer/preferences"
                  element={
                    <RoleDashboardShell role="buyer">
                      <BuyerPreferences />
                    </RoleDashboardShell>
                  }
                />
                <Route
                  path="/buyer/settings"
                  element={
                    <RoleDashboardShell role="buyer">
                      <BuyerSettings />
                    </RoleDashboardShell>
                  }
                />
                <Route
                  path="/my-appointments"
                  element={
                    <RoleDashboardShell role="buyer">
                      <BuyerAppointments />
                    </RoleDashboardShell>
                  }
                />
              </Route>

              {/* OWNER PROTECTED ROUTES (with Luxury Minimalist Owner Sidebar) */}
              <Route element={<ProtectedRoute allowedRoles={["owner"]} />}>
                <Route
                  path="/owner/dashboard"
                  element={
                    <RoleDashboardShell role="owner">
                      <OwnerDashboard />
                    </RoleDashboardShell>
                  }
                />
                <Route
                  path="/owner/properties"
                  element={
                    <RoleDashboardShell role="owner">
                      <OwnerMyProperties />
                    </RoleDashboardShell>
                  }
                />
                <Route
                  path="/owner/add-property"
                  element={
                    <RoleDashboardShell role="owner">
                      <OwnerPropertyForm />
                    </RoleDashboardShell>
                  }
                />
                <Route
                  path="/owner/properties/:id/edit"
                  element={
                    <RoleDashboardShell role="owner">
                      <OwnerPropertyForm />
                    </RoleDashboardShell>
                  }
                />
                <Route
                  path="/owner/inquiries"
                  element={
                    <RoleDashboardShell role="owner">
                      <OwnerInquiries />
                    </RoleDashboardShell>
                  }
                />
                <Route
                  path="/owner/favorites"
                  element={
                    <RoleDashboardShell role="owner">
                      <BuyerFavorites />
                    </RoleDashboardShell>
                  }
                />
                <Route
                  path="/owner/settings"
                  element={
                    <RoleDashboardShell role="owner">
                      <OwnerSettings />
                    </RoleDashboardShell>
                  }
                />
                <Route
                  path="/owner/appointments"
                  element={
                    <RoleDashboardShell role="owner">
                      <OwnerAppointments />
                    </RoleDashboardShell>
                  }
                />
                <Route
                  path="/owner/availability"
                  element={
                    <RoleDashboardShell role="owner">
                      <OwnerAvailability />
                    </RoleDashboardShell>
                  }
                />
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

              {/* ADMIN PROTECTED ROUTE (existing Admin sidebar & modules completely untouched) */}
              <Route element={<ProtectedRoute allowedRoles={["admin"]} />}>
                <Route path="/admin/dashboard" element={<AdminDashboard />} />
              </Route>

              {/* 404 NOT FOUND */}
              <Route
                path="*"
                element={
                  <div className="flex min-h-[60vh] flex-col items-center justify-center bg-[#FFFFFF]">
                    <h1 className="font-display text-6xl font-bold text-[#B59A70]">
                      404
                    </h1>
                    <p className="mt-3 text-[#777777]">Page Not Found</p>
                  </div>
                }
              />
            </Routes>
          </Suspense>
        </div>

        <CompareBar />
        <NotificationToast />
        <Footer />
      </div>
    </BrowserRouter>
  );
}

export default App;
