
import { BrowserRouter, Routes, Route } from "react-router-dom";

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

// Protected route
import ProtectedRoute from "./routes/ProtectedRoute";

// Dashboard pages
import BuyerDashboard from "./pages/buyer/BuyerDashboard";
import BuyerFavorites from "./pages/buyer/BuyerFavorites";
import BuyerInquiries from "./pages/buyer/BuyerInquiries";
import BuyerPreferences from "./pages/buyer/BuyerPreferences";
import OwnerDashboard from "./pages/OwnerDashboard";
import AdminDashboard from "./pages/AdminDashboard";

function App() {
  return (
    <BrowserRouter>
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
        </Route>


        {/*  OWNER PROTECTED ROUTE */}

        <Route
          element={<ProtectedRoute allowedRoles={["owner"]} />}
        >
          <Route
            path="/owner/dashboard"
            element={<OwnerDashboard />}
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
      <Footer />
    </BrowserRouter>
  );
}

export default App;
