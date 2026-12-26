
import { useAuth } from "../context/AuthContext";

const OwnerDashboard = () => {
  const { user } = useAuth();

  return (
    <div className="max-w-7xl mx-auto px-4 py-12">
      <h1 className="text-3xl font-bold text-gray-900">
        Owner Dashboard
      </h1>

      <p className="mt-3 text-gray-600">
        Welcome, {user?.name}!
      </p>

      <p className="mt-2 text-gray-500">
        Manage your property listings here.
      </p>
    </div>
  );
};

export default OwnerDashboard;
