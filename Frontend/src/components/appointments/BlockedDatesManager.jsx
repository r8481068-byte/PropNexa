import { useState } from "react";
import { CalendarOff, Plus, Trash2 } from "lucide-react";

const BlockedDatesManager = ({
  blockedDates = [],
  onAdd,
  onRemove,
  busy = false,
}) => {
  const [date, setDate] = useState("");
  const [reason, setReason] = useState("");
  const [allDay, setAllDay] = useState(true);
  const [startTime, setStartTime] = useState("10:00");
  const [endTime, setEndTime] = useState("13:00");

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!date) return;
    const ok = await onAdd({
      date,
      reason: reason.trim() || "Unavailable",
      allDay,
      ...(allDay ? {} : { startTime, endTime }),
    });
    if (ok) {
      setDate("");
      setReason("");
      setAllDay(true);
    }
  };

  return (
    <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5">
      <div className="flex items-center gap-2">
        <CalendarOff size={18} className="text-rose-600" />
        <h3 className="text-base font-bold text-slate-900">
          Blocked Dates & Holidays
        </h3>
      </div>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <input
          type="date"
          required
          aria-label="Date to block"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          className="rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-800"
        />
        <input
          type="text"
          maxLength={200}
          placeholder="Reason (e.g., Holiday)"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          className="rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-800"
        />
        <div className="flex items-center gap-2 text-xs font-medium text-slate-700">
          <input
            type="checkbox"
            id="block-all-day"
            checked={allDay}
            onChange={(e) => setAllDay(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-blue-700"
          />
          <label htmlFor="block-all-day">All day</label>
          {!allDay && (
            <div className="flex items-center gap-1">
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="rounded-lg border border-slate-300 px-1.5 py-1 text-xs"
              />
              <span>–</span>
              <input
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="rounded-lg border border-slate-300 px-1.5 py-1 text-xs"
              />
            </div>
          )}
        </div>
        <button
          type="submit"
          disabled={busy || !date}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:opacity-50"
        >
          <Plus size={15} />
          Block Date
        </button>
      </form>

      {blockedDates.length === 0 ? (
        <p className="rounded-xl bg-slate-50 px-4 py-4 text-center text-xs text-slate-500">
          No blocked dates configured.
        </p>
      ) : (
        <div className="divide-y divide-slate-100 rounded-xl border border-slate-100">
          {blockedDates.map((b) => (
            <div
              key={b._id}
              className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm"
            >
              <div>
                <p className="font-semibold text-slate-900">
                  {b.date}{" "}
                  <span className="ml-1 rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-semibold text-rose-700">
                    {b.allDay ? "All Day" : `${b.startTime}–${b.endTime}`}
                  </span>
                </p>
                <p className="text-xs text-slate-500">{b.reason || "Unavailable"}</p>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() => onRemove(b._id)}
                aria-label={`Remove block for ${b.date}`}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
              >
                <Trash2 size={15} />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default BlockedDatesManager;
