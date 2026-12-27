import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Calendar,
  List,
  RefreshCw,
  AlertCircle,
  Search,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { getMyAppointments } from "../services/appointmentService";
import AppointmentCard from "../components/appointments/AppointmentCard";
import AppointmentDetailsModal from "../components/appointments/AppointmentDetailsModal";
import AppointmentCalendar from "../components/appointments/AppointmentCalendar";

const TABS = [
  { key: "", label: "All" },
  { key: "upcoming", label: "Upcoming" },
  { key: "pending_group", label: "Pending" },
  { key: "completed", label: "Completed" },
  { key: "cancelled_group", label: "Cancelled / Rejected" },
];

const BuyerAppointments = () => {
  const { user } = useAuth();
  const currentUserId = user?._id || user?.id || "";

  const [appointments, setAppointments] = useState([]);
  const [stats, setStats] = useState({
    total: 0,
    pending: 0,
    upcoming: 0,
    completed: 0,
    cancelled: 0,
  });
  const [tab, setTab] = useState("");
  const [viewMode, setViewMode] = useState("list"); // list | calendar
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await getMyAppointments({
        status: tab || undefined,
        search: search.trim() || undefined,
        limit: viewMode === "calendar" ? 100 : 20,
        sort: "date_asc",
      });
      setAppointments(data.appointments || []);
      if (data.stats) setStats(data.stats);
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to load your appointments."
      );
    } finally {
      setLoading(false);
    }
  }, [tab, search, viewMode]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  return (
    <div className="min-h-screen bg-slate-50 pb-16">
      <section className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
                <Calendar size={13} />
                Property Visits
              </span>
              <h1 className="mt-3 text-3xl font-bold tracking-tight text-slate-900">
                My Appointments
              </h1>
              <p className="mt-1.5 text-sm text-slate-600">
                Track scheduled property tours, reschedule visits, or manage cancellations.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setViewMode("list")}
                  className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 ${
                    viewMode === "list"
                      ? "bg-white text-blue-700 shadow-2xs"
                      : "text-slate-600"
                  }`}
                >
                  <List size={14} />
                  List
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("calendar")}
                  className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 ${
                    viewMode === "calendar"
                      ? "bg-white text-blue-700 shadow-2xs"
                      : "text-slate-600"
                  }`}
                >
                  <Calendar size={14} />
                  Calendar
                </button>
              </div>

              <button
                type="button"
                onClick={loadData}
                disabled={loading}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100"
              >
                <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
                Refresh
              </button>
            </div>
          </div>

          {/* Real DB Stats */}
          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-5">
            {[
              { label: "Total", value: stats.total, tone: "text-slate-900" },
              { label: "Upcoming", value: stats.upcoming, tone: "text-emerald-700" },
              { label: "Pending", value: stats.pending, tone: "text-amber-700" },
              { label: "Completed", value: stats.completed, tone: "text-blue-700" },
              { label: "Cancelled", value: stats.cancelled, tone: "text-slate-600" },
            ].map((card) => (
              <div
                key={card.label}
                className="rounded-2xl border border-slate-200 bg-slate-50 p-4"
              >
                <p className="text-xs font-semibold text-slate-500">
                  {card.label}
                </p>
                <p className={`mt-1 text-2xl font-bold ${card.tone}`}>
                  {card.value}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-4 pt-6 sm:px-6 lg:px-8">
        {/* Filters */}
        <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-1.5">
            {TABS.map((t) => (
              <button
                key={t.key || "all"}
                type="button"
                onClick={() => setTab(t.key)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  tab === t.key
                    ? "bg-blue-700 text-white"
                    : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64">
            <Search
              size={14}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search property or city..."
              className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs text-slate-800 focus:border-blue-600 focus:outline-none"
            />
          </div>
        </div>

        {error && (
          <div className="mb-4 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
            <AlertCircle size={16} />
            <span>{error}</span>
          </div>
        )}

        {viewMode === "calendar" ? (
          <AppointmentCalendar
            appointments={appointments}
            onSelectAppointment={(appt) => setSelected(appt)}
          />
        ) : loading ? (
          <div className="space-y-4">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-32 animate-pulse rounded-2xl border border-slate-200 bg-white"
              />
            ))}
          </div>
        ) : appointments.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
            <Calendar size={30} className="mx-auto text-blue-600" />
            <h2 className="mt-3 text-lg font-bold text-slate-900">
              No Appointments Found
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Open any approved property listing to schedule an in-person visit.
            </p>
            <Link
              to="/properties"
              className="mt-5 inline-flex rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800"
            >
              Browse Properties
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {appointments.map((appt) => (
              <AppointmentCard
                key={appt._id}
                appointment={appt}
                perspective="buyer"
                onViewDetails={(a) => setSelected(a)}
              />
            ))}
          </div>
        )}
      </div>

      {selected && (
        <AppointmentDetailsModal
          appointment={selected}
          currentUserId={currentUserId}
          perspective="buyer"
          onClose={() => setSelected(null)}
          onUpdated={(updated) => {
            setSelected(updated);
            loadData();
          }}
        />
      )}
    </div>
  );
};

export default BuyerAppointments;
