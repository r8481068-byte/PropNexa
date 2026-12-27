import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Calendar,
  List,
  RefreshCw,
  AlertCircle,
  Search,
  Settings,
  CheckCircle2,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import {
  confirmAppointment,
  getOwnerAppointments,
} from "../services/appointmentService";
import { getMyAvailability } from "../services/availabilityService";
import AppointmentCard from "../components/appointments/AppointmentCard";
import AppointmentDetailsModal from "../components/appointments/AppointmentDetailsModal";
import AppointmentCalendar from "../components/appointments/AppointmentCalendar";

const TABS = [
  { key: "", label: "All Appointments" },
  { key: "pending_group", label: "Pending Requests" },
  { key: "confirmed", label: "Confirmed" },
  { key: "completed", label: "Completed" },
  { key: "cancelled_group", label: "Cancelled / Rejected" },
];

const OwnerAppointments = () => {
  const { user } = useAuth();
  const currentUserId = user?._id || user?.id || "";

  const [appointments, setAppointments] = useState([]);
  const [blockedDates, setBlockedDates] = useState([]);
  const [stats, setStats] = useState({
    total: 0,
    pending: 0,
    confirmed: 0,
    completed: 0,
    cancelled: 0,
  });
  const [tab, setTab] = useState("");
  const [viewMode, setViewMode] = useState("list");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  const [selected, setSelected] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [apptRes, availRes] = await Promise.all([
        getOwnerAppointments({
          status: tab || undefined,
          search: search.trim() || undefined,
          limit: viewMode === "calendar" ? 100 : 20,
          sort: "date_asc",
        }),
        getMyAvailability().catch(() => null),
      ]);
      setAppointments(apptRes.appointments || []);
      if (apptRes.stats) setStats(apptRes.stats);
      if (availRes?.availability?.blockedDates) {
        setBlockedDates(availRes.availability.blockedDates);
      }
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to load owner appointments."
      );
    } finally {
      setLoading(false);
    }
  }, [tab, search, viewMode]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleQuickAccept = async (appt) => {
    if (!window.confirm(`Confirm visit on ${appt.appointmentDate} at ${appt.startTime}?`)) {
      return;
    }
    setFeedback("");
    setError("");
    try {
      await confirmAppointment(appt._id);
      setFeedback("Appointment confirmed and buyer notified!");
      loadData();
    } catch (err) {
      setError(err.response?.data?.message || "Failed to confirm appointment.");
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 pb-16">
      <section className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
                <Calendar size={13} />
                Owner Schedule
              </span>
              <h1 className="mt-3 text-3xl font-bold tracking-tight text-slate-900">
                Appointment Management
              </h1>
              <p className="mt-1.5 text-sm text-slate-600">
                Review visit requests, confirm tours, propose reschedules, and track outcomes.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Link
                to="/owner/availability"
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100"
              >
                <Settings size={15} />
                Manage Availability
              </Link>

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

          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-5">
            {[
              { label: "Total Appointments", value: stats.total, tone: "text-slate-900" },
              { label: "Pending Requests", value: stats.pending, tone: "text-amber-700" },
              { label: "Confirmed", value: stats.confirmed, tone: "text-emerald-700" },
              { label: "Completed Visits", value: stats.completed, tone: "text-blue-700" },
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
        {feedback && (
          <div className="mb-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
            <CheckCircle2 size={16} />
            <span>{feedback}</span>
          </div>
        )}
        {error && (
          <div className="mb-4 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
            <AlertCircle size={16} />
            <span>{error}</span>
          </div>
        )}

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
              placeholder="Search buyer or property..."
              className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs text-slate-800 focus:border-blue-600 focus:outline-none"
            />
          </div>
        </div>

        {viewMode === "calendar" ? (
          <AppointmentCalendar
            appointments={appointments}
            blockedDates={blockedDates}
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
              No Appointment Requests
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              When buyers book visits on your listings, requests will appear here.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {appointments.map((appt) => (
              <AppointmentCard
                key={appt._id}
                appointment={appt}
                perspective="owner"
                onViewDetails={(a) => setSelected(a)}
                actions={
                  appt.status === "pending" ? (
                    <button
                      type="button"
                      onClick={() => handleQuickAccept(appt)}
                      className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                    >
                      Accept
                    </button>
                  ) : null
                }
              />
            ))}
          </div>
        )}
      </div>

      {selected && (
        <AppointmentDetailsModal
          appointment={selected}
          currentUserId={currentUserId}
          perspective="owner"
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

export default OwnerAppointments;
