import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import {
  APPOINTMENT_STATUS_META,
  WEEKDAY_SHORT,
  formatTime12h,
} from "./appointmentUtils";

const toDateStr = (dt) =>
  `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;

const AppointmentCalendar = ({
  appointments = [],
  blockedDates = [],
  onSelectAppointment,
}) => {
  const [view, setView] = useState("month"); // month | week | day
  const [cursor, setCursor] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  });
  const [statusFilter, setStatusFilter] = useState("all");

  const filtered = useMemo(() => {
    if (statusFilter === "all") return appointments;
    return appointments.filter((a) => a.status === statusFilter);
  }, [appointments, statusFilter]);

  const byDate = useMemo(() => {
    const map = new Map();
    for (const appt of filtered) {
      const key = appt.appointmentDate;
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(appt);
    }
    for (const arr of map.values()) {
      arr.sort((a, b) => (a.startTime || "").localeCompare(b.startTime || ""));
    }
    return map;
  }, [filtered]);

  const blockedSet = useMemo(
    () => new Set((blockedDates || []).filter((b) => b.allDay).map((b) => b.date)),
    [blockedDates]
  );

  const navigatePeriod = (dir) => {
    setCursor((prev) => {
      const d = new Date(prev);
      if (view === "month") d.setMonth(d.getMonth() + dir);
      else if (view === "week") d.setDate(d.getDate() + dir * 7);
      else d.setDate(d.getDate() + dir);
      return d;
    });
  };

  const monthDays = useMemo(() => {
    const first = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
    const startOffset = first.getDay();
    const start = new Date(first);
    start.setDate(first.getDate() - startOffset);
    return Array.from({ length: 42 }, (_, idx) => {
      const dt = new Date(start);
      dt.setDate(start.getDate() + idx);
      return dt;
    });
  }, [cursor]);

  const weekDays = useMemo(() => {
    const start = new Date(cursor);
    start.setDate(cursor.getDate() - cursor.getDay());
    return Array.from({ length: 7 }, (_, idx) => {
      const dt = new Date(start);
      dt.setDate(start.getDate() + idx);
      return dt;
    });
  }, [cursor]);

  const todayStr = toDateStr(new Date());

  const headerTitle =
    view === "month"
      ? cursor.toLocaleDateString("en-IN", { month: "long", year: "numeric" })
      : view === "week"
        ? `${weekDays[0].toLocaleDateString("en-IN", { day: "numeric", month: "short" })} – ${weekDays[6].toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}`
        : cursor.toLocaleDateString("en-IN", {
            weekday: "long",
            day: "numeric",
            month: "long",
            year: "numeric",
          });

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3 sm:px-5">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => navigatePeriod(-1)}
            aria-label="Previous period"
            className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100"
          >
            <ChevronLeft size={16} />
          </button>
          <h3 className="min-w-[160px] text-center text-sm font-bold text-slate-900 sm:text-base">
            {headerTitle}
          </h3>
          <button
            type="button"
            onClick={() => navigatePeriod(1)}
            aria-label="Next period"
            className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100"
          >
            <ChevronRight size={16} />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter calendar by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700"
          >
            <option value="all">All Statuses</option>
            {Object.entries(APPOINTMENT_STATUS_META).map(([k, v]) => (
              <option key={k} value={k}>
                {v.label}
              </option>
            ))}
          </select>

          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-xs font-semibold">
            {["day", "week", "month"].map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setView(mode)}
                className={`rounded-md px-2.5 py-1 capitalize transition ${
                  view === mode
                    ? "bg-white text-blue-700 shadow-2xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {mode}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Month View */}
      {view === "month" && (
        <div className="overflow-x-auto">
          <div className="min-w-[560px]">
            <div className="grid grid-cols-7 border-b border-slate-100 bg-slate-50 text-center text-[11px] font-bold uppercase text-slate-500">
              {WEEKDAY_SHORT.map((d) => (
                <div key={d} className="py-2">
                  {d}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7 divide-x divide-y divide-slate-100">
              {monthDays.map((dt) => {
                const dStr = toDateStr(dt);
                const inMonth = dt.getMonth() === cursor.getMonth();
                const isToday = dStr === todayStr;
                const isBlocked = blockedSet.has(dStr);
                const items = byDate.get(dStr) || [];

                return (
                  <div
                    key={dStr}
                    className={`min-h-[84px] p-1.5 ${
                      !inMonth
                        ? "bg-slate-50/70 text-slate-400"
                        : isBlocked
                          ? "bg-rose-50/60"
                          : "bg-white"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-bold ${
                          isToday
                            ? "bg-blue-700 text-white"
                            : inMonth
                              ? "text-slate-800"
                              : "text-slate-400"
                        }`}
                      >
                        {dt.getDate()}
                      </span>
                      {isBlocked && (
                        <span className="rounded bg-rose-100 px-1 text-[9px] font-semibold text-rose-700">
                          Blocked
                        </span>
                      )}
                    </div>

                    <div className="mt-1 space-y-1">
                      {items.slice(0, 2).map((appt) => {
                        const meta =
                          APPOINTMENT_STATUS_META[appt.status] ||
                          APPOINTMENT_STATUS_META.pending;
                        return (
                          <button
                            key={appt._id}
                            type="button"
                            onClick={() => onSelectAppointment?.(appt)}
                            className={`flex w-full items-center gap-1 truncate rounded px-1.5 py-0.5 text-left text-[10px] font-semibold ${meta.badge}`}
                          >
                            <span
                              className={`h-1.5 w-1.5 shrink-0 rounded-full ${meta.dot}`}
                            />
                            <span className="truncate">
                              {formatTime12h(appt.startTime)}{" "}
                              {appt.property?.title || "Visit"}
                            </span>
                          </button>
                        );
                      })}
                      {items.length > 2 && (
                        <button
                          type="button"
                          onClick={() => {
                            setCursor(dt);
                            setView("day");
                          }}
                          className="text-[10px] font-semibold text-blue-700 hover:underline"
                        >
                          +{items.length - 2} more
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Week View */}
      {view === "week" && (
        <div className="grid grid-cols-1 divide-y divide-slate-100 md:grid-cols-7 md:divide-x md:divide-y-0">
          {weekDays.map((dt) => {
            const dStr = toDateStr(dt);
            const isBlocked = blockedSet.has(dStr);
            const items = byDate.get(dStr) || [];
            return (
              <div
                key={dStr}
                className={`min-h-[140px] p-3 ${isBlocked ? "bg-rose-50/50" : "bg-white"}`}
              >
                <p
                  className={`text-xs font-bold ${
                    dStr === todayStr ? "text-blue-700" : "text-slate-800"
                  }`}
                >
                  {WEEKDAY_SHORT[dt.getDay()]} {dt.getDate()}
                </p>
                {isBlocked && (
                  <p className="mt-1 text-[10px] font-semibold text-rose-700">
                    Unavailable
                  </p>
                )}
                <div className="mt-2 space-y-1.5">
                  {items.length === 0 ? (
                    <p className="text-[11px] text-slate-400">No visits</p>
                  ) : (
                    items.map((appt) => {
                      const meta =
                        APPOINTMENT_STATUS_META[appt.status] ||
                        APPOINTMENT_STATUS_META.pending;
                      return (
                        <button
                          key={appt._id}
                          type="button"
                          onClick={() => onSelectAppointment?.(appt)}
                          className={`block w-full rounded-lg border p-2 text-left text-[11px] ${meta.badge}`}
                        >
                          <p className="font-bold">
                            {formatTime12h(appt.startTime)}
                          </p>
                          <p className="truncate">
                            {appt.property?.title || "Visit"}
                          </p>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Day View */}
      {view === "day" && (
        <div className="p-4 sm:p-5">
          {blockedSet.has(toDateStr(cursor)) && (
            <div className="mb-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-semibold text-rose-700">
              This date is marked as unavailable.
            </div>
          )}
          {(byDate.get(toDateStr(cursor)) || []).length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-500">
              No appointments scheduled on this day.
            </p>
          ) : (
            <div className="space-y-2.5">
              {(byDate.get(toDateStr(cursor)) || []).map((appt) => {
                const meta =
                  APPOINTMENT_STATUS_META[appt.status] ||
                  APPOINTMENT_STATUS_META.pending;
                return (
                  <button
                    key={appt._id}
                    type="button"
                    onClick={() => onSelectAppointment?.(appt)}
                    className="flex w-full flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white p-3.5 text-left transition hover:border-blue-300"
                  >
                    <div>
                      <p className="text-sm font-bold text-slate-900">
                        {formatTime12h(appt.startTime)} –{" "}
                        {formatTime12h(appt.endTime)} ·{" "}
                        {appt.property?.title || "Property Visit"}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        Buyer: {appt.buyer?.name || "Buyer"} · Owner:{" "}
                        {appt.owner?.name || "Owner"}
                      </p>
                    </div>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${meta.badge}`}
                    >
                      {meta.label}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-3 border-t border-slate-100 bg-slate-50 px-4 py-2.5 text-[11px] text-slate-600">
        {["pending", "confirmed", "completed", "cancelled"].map((st) => (
          <span key={st} className="inline-flex items-center gap-1.5">
            <span
              className={`h-2 w-2 rounded-full ${APPOINTMENT_STATUS_META[st].dot}`}
            />
            {APPOINTMENT_STATUS_META[st].label}
          </span>
        ))}
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-rose-400" />
          Blocked Date
        </span>
      </div>
    </div>
  );
};

export default AppointmentCalendar;
