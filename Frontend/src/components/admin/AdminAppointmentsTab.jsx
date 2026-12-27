import { useCallback, useEffect, useState } from "react";
import { Calendar, RefreshCw, Search, AlertCircle } from "lucide-react";
import { getAdminAppointments } from "../../services/appointmentService";
import {
  APPOINTMENT_STATUS_META,
  formatDateLabel,
  formatTime12h,
} from "../appointments/appointmentUtils";
import AppointmentDetailsModal from "../appointments/AppointmentDetailsModal";

const AdminAppointmentsTab = () => {
  const [appointments, setAppointments] = useState([]);
  const [stats, setStats] = useState({ total: 0, pending: 0, confirmed: 0, completed: 0, cancelled: 0 });
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await getAdminAppointments({
        search: search.trim() || undefined,
        status: status || undefined,
        limit: 25,
        sort: "date_desc",
      });
      setAppointments(data.appointments || []);
      if (data.stats) setStats(data.stats);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load appointments.");
    } finally {
      setLoading(false);
    }
  }, [search, status]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            Appointments (Read-Only)
          </h2>
          <p className="text-xs text-slate-500">
            Inspect scheduled property visits and reschedule history across the platform.
          </p>
        </div>
        <button
          type="button"
          onClick={loadData}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
          Refresh
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {[
          { label: "Total", value: stats.total },
          { label: "Pending", value: stats.pending },
          { label: "Confirmed", value: stats.confirmed },
          { label: "Completed", value: stats.completed },
          { label: "Cancelled", value: stats.cancelled },
        ].map((s) => (
          <div
            key={s.label}
            className="rounded-xl border border-slate-200 bg-white p-3.5"
          >
            <p className="text-[11px] font-semibold text-slate-500">{s.label}</p>
            <p className="mt-1 text-xl font-bold text-slate-900">{s.value}</p>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4">
        <div className="relative flex-1 min-w-[200px]">
          <Search
            size={14}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search property, buyer, or owner..."
            className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-3 text-xs"
          />
        </div>
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700"
        >
          <option value="">All Statuses</option>
          {Object.entries(APPOINTMENT_STATUS_META).map(([k, v]) => (
            <option key={k} value={k}>
              {v.label}
            </option>
          ))}
        </select>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
          <AlertCircle size={15} />
          <span>{error}</span>
        </div>
      )}

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-12 animate-pulse rounded-xl bg-slate-100" />
            ))}
          </div>
        ) : appointments.length === 0 ? (
          <div className="flex flex-col items-center py-12 text-center">
            <Calendar size={24} className="text-slate-400" />
            <p className="mt-2 text-sm font-semibold text-slate-700">
              No appointments found
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
              <thead className="bg-slate-50 font-bold uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Property</th>
                  <th className="px-4 py-3">Buyer</th>
                  <th className="px-4 py-3">Owner</th>
                  <th className="px-4 py-3">Date & Time</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {appointments.map((appt) => {
                  const meta =
                    APPOINTMENT_STATUS_META[appt.status] ||
                    APPOINTMENT_STATUS_META.pending;
                  return (
                    <tr key={appt._id} className="hover:bg-slate-50">
                      <td className="max-w-[200px] truncate px-4 py-3 font-semibold text-slate-900">
                        {appt.property?.title || "Listing"}
                      </td>
                      <td className="px-4 py-3 text-slate-700">
                        {appt.buyer?.name || "Buyer"}
                      </td>
                      <td className="px-4 py-3 text-slate-700">
                        {appt.owner?.name || "Owner"}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-slate-700">
                        {formatDateLabel(appt.appointmentDate)} ·{" "}
                        {formatTime12h(appt.startTime)}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${meta.badge}`}
                        >
                          {meta.label}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => setSelected(appt)}
                          className="font-semibold text-blue-700 hover:underline"
                        >
                          Inspect
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {selected && (
        <AppointmentDetailsModal
          appointment={selected}
          perspective="admin"
          onClose={() => setSelected(null)}
        />
      )}
    </div>
  );
};

export default AdminAppointmentsTab;
