
import { Link } from "react-router-dom";
import { MessageCircle, Bell, Settings, Calendar, Clock } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useSocket } from "../context/SocketContext";

const OwnerDashboard = () => {
  const { user } = useAuth();
  const { unreadMessages, unreadNotifications } = useSocket();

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

      <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Link
          to="/owner/appointments"
          className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-blue-300 hover:shadow-sm"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
              <Calendar size={20} />
            </div>
            <div>
              <p className="text-sm font-bold text-slate-900">Appointments</p>
              <p className="text-xs text-slate-500">Property visit requests</p>
            </div>
          </div>
        </Link>

        <Link
          to="/owner/availability"
          className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-blue-300 hover:shadow-sm"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
              <Clock size={20} />
            </div>
            <div>
              <p className="text-sm font-bold text-slate-900">Availability</p>
              <p className="text-xs text-slate-500">Weekly hours & holidays</p>
            </div>
          </div>
        </Link>

        <Link
          to="/chat"
          className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-blue-300 hover:shadow-sm"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
              <MessageCircle size={20} />
            </div>
            <div>
              <p className="text-sm font-bold text-slate-900">Messages</p>
              <p className="text-xs text-slate-500">Buyer conversations</p>
            </div>
          </div>
          {unreadMessages > 0 && (
            <span className="rounded-full bg-blue-700 px-2.5 py-0.5 text-xs font-bold text-white">
              {unreadMessages}
            </span>
          )}
        </Link>

        <Link
          to="/notifications"
          className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-blue-300 hover:shadow-sm"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700">
              <Bell size={20} />
            </div>
            <div>
              <p className="text-sm font-bold text-slate-900">Notifications</p>
              <p className="text-xs text-slate-500">Inquiries & approvals</p>
            </div>
          </div>
          {unreadNotifications > 0 && (
            <span className="rounded-full bg-red-600 px-2.5 py-0.5 text-xs font-bold text-white">
              {unreadNotifications}
            </span>
          )}
        </Link>

        <Link
          to="/settings/notifications"
          className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-blue-300 hover:shadow-sm"
        >
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
            <Settings size={20} />
          </div>
          <div>
            <p className="text-sm font-bold text-slate-900">Alert Settings</p>
            <p className="text-xs text-slate-500">Notification preferences</p>
          </div>
        </Link>
      </div>
    </div>
  );
};

export default OwnerDashboard;
