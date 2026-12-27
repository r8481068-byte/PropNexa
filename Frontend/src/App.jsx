
import { useEffect } from "react";
import { BrowserRouter, Routes, Route, useLocation } from "react-router-dom";

// Layout components
import Navbar from "./components/layout/Navbar";
import Footer from "./components/layout/Footer";

// Public pages
import Home from "./pages/Home";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Properties from "./pages/Properties";
import PropertyDetails from "./pages/PropertyDetails";
import CompareProperties from "./pages/CompareProperties";
import CompareBar from "./components/compare/CompareBar";
import NotificationToast from "./components/notifications/NotificationToast";
import Chat from "./pages/Chat";
import Notifications from "./pages/Notifications";
import NotificationSettings from "./pages/NotificationSettings";
import BuyerAppointments from "./pages/BuyerAppointments";
import OwnerAppointments from "./pages/OwnerAppointments";
import OwnerAvailability from "./pages/OwnerAvailability";

// Protected route
import ProtectedRoute from "./routes/ProtectedRoute";

// Dashboard pages
import BuyerDashboard from "./pages/buyer/BuyerDashboard";
import BuyerFavorites from "./pages/buyer/BuyerFavorites";
import BuyerInquiries from "./pages/buyer/BuyerInquiries";
import BuyerPreferences from "./pages/buyer/BuyerPreferences";
import OwnerDashboard from "./pages/OwnerDashboard";
import AdminDashboard from "./pages/AdminDashboard";

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "auto" });
  }, [pathname]);
  return null;
}

function App() {
  return (
    <BrowserRouter>
      <ScrollToTop />
      <Navbar />

      <Routes>
        {/*  PUBLIC ROUTES  */}

        <Route path="/" element={<Home />} />

        <Route path="/properties" element={<Properties />} />

        <Route path="/properties/:id" element={<PropertyDetails />} />

        <Route path="/compare" element={<CompareProperties />} />

        <Route path="/login" element={<Login />} />

        <Route path="/register" element={<Register />} />


        {/* BUYER PROTECTED ROUTES */}

        <Route
          element={<ProtectedRoute allowedRoles={["buyer"]} />}
        >
          <Route
            path="/buyer/dashboard"
            element={<BuyerDashboard />}
          />
          <Route
            path="/buyer/favorites"
            element={<BuyerFavorites />}
          />
          <Route
            path="/buyer/inquiries"
            element={<BuyerInquiries />}
          />
          <Route
            path="/buyer/preferences"
            element={<BuyerPreferences />}
          />
          <Route
            path="/my-appointments"
            element={<BuyerAppointments />}
          />
        </Route>


        {/*  OWNER PROTECTED ROUTE */}

        <Route
          element={<ProtectedRoute allowedRoles={["owner"]} />}
        >
          <Route
            path="/owner/dashboard"
            element={<OwnerDashboard />}
          />
          <Route
            path="/owner/appointments"
            element={<OwnerAppointments />}
          />
          <Route
            path="/owner/availability"
            element={<OwnerAvailability />}
          />
        </Route>


        {/* SHARED AUTHENTICATED ROUTES (Phase 10: Chat & Notifications) */}

        <Route
          element={<ProtectedRoute allowedRoles={["buyer", "owner", "admin"]} />}
        >
          <Route path="/chat" element={<Chat />} />
          <Route path="/chat/:conversationId" element={<Chat />} />
          <Route path="/notifications" element={<Notifications />} />
          <Route
            path="/settings/notifications"
            element={<NotificationSettings />}
          />
        </Route>


        {/* ADMIN PROTECTED ROUTE  */}

        <Route
          element={<ProtectedRoute allowedRoles={["admin"]} />}
        >
          <Route
            path="/admin/dashboard"
            element={<AdminDashboard />}
          />
        </Route>


        {/*404 NOT FOUND */}

        <Route
          path="*"
          element={
            <div className="min-h-[60vh] flex flex-col items-center justify-center">
              <h1 className="text-5xl font-bold text-gray-800">
                404
              </h1>

              <p className="text-gray-500 mt-3">
                Page Not Found
              </p>
            </div>
          }
        />

      </Routes>

      <CompareBar />
      <NotificationToast />
      <Footer />
    </BrowserRouter>
  );
}

export default App;
