
import { useAuth } from "../context/AuthContext";

const BuyerDashboard = () => {
  const { user } = useAuth();

  return (
    <div className="max-w-7xl mx-auto px-4 py-12">
      <h1 className="text-3xl font-bold text-gray-900">
        Buyer Dashboard
      </h1>

      <p className="mt-3 text-gray-600">
        Welcome, {user?.name}!
      </p>

      <p className="mt-2 text-gray-500">
        Explore properties and manage your favorites.
      </p>
    </div>
  );
};

export default BuyerDashboard;
