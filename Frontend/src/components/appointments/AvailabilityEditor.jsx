import { Plus, Trash2 } from "lucide-react";
import { WEEKDAY_NAMES } from "./appointmentUtils";

const AvailabilityEditor = ({
  schedule = [],
  onChange,
}) => {
  const updateDay = (dayOfWeek, patch) => {
    const next = schedule.map((day) =>
      day.dayOfWeek === dayOfWeek ? { ...day, ...patch } : day
    );
    onChange(next);
  };

  const addWindow = (dayOfWeek) => {
    const target = schedule.find((d) => d.dayOfWeek === dayOfWeek);
    if (!target) return;
    updateDay(dayOfWeek, {
      enabled: true,
      windows: [...(target.windows || []), { start: "10:00", end: "13:00" }],
    });
  };

  const updateWindow = (dayOfWeek, idx, field, value) => {
    const target = schedule.find((d) => d.dayOfWeek === dayOfWeek);
    if (!target) return;
    const windows = (target.windows || []).map((w, i) =>
      i === idx ? { ...w, [field]: value } : w
    );
    updateDay(dayOfWeek, { windows });
  };

  const removeWindow = (dayOfWeek, idx) => {
    const target = schedule.find((d) => d.dayOfWeek === dayOfWeek);
    if (!target) return;
    const windows = (target.windows || []).filter((_, i) => i !== idx);
    updateDay(dayOfWeek, { windows });
  };

  return (
    <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white">
      {schedule.map((day) => (
        <div
          key={day.dayOfWeek}
          className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:justify-between"
        >
          <div className="flex w-36 shrink-0 items-center gap-3">
            <input
              type="checkbox"
              id={`day-${day.dayOfWeek}`}
              checked={Boolean(day.enabled)}
              onChange={(e) => updateDay(day.dayOfWeek, { enabled: e.target.checked })}
              className="h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
            />
            <label
              htmlFor={`day-${day.dayOfWeek}`}
              className={`text-sm font-semibold ${
                day.enabled ? "text-slate-900" : "text-slate-400"
              }`}
            >
              {WEEKDAY_NAMES[day.dayOfWeek]}
            </label>
          </div>

          <div className="min-w-0 flex-1 space-y-2">
            {!day.enabled ? (
              <p className="text-xs italic text-slate-400">Unavailable</p>
            ) : (
              <>
                {(day.windows || []).map((win, idx) => (
                  <div
                    key={idx}
                    className="flex flex-wrap items-center gap-2"
                  >
                    <input
                      type="time"
                      aria-label={`${WEEKDAY_NAMES[day.dayOfWeek]} start time`}
                      value={win.start}
                      onChange={(e) =>
                        updateWindow(day.dayOfWeek, idx, "start", e.target.value)
                      }
                      className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-medium text-slate-800"
                    />
                    <span className="text-xs text-slate-400">to</span>
                    <input
                      type="time"
                      aria-label={`${WEEKDAY_NAMES[day.dayOfWeek]} end time`}
                      value={win.end}
                      onChange={(e) =>
                        updateWindow(day.dayOfWeek, idx, "end", e.target.value)
                      }
                      className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-medium text-slate-800"
                    />
                    <button
                      type="button"
                      onClick={() => removeWindow(day.dayOfWeek, idx)}
                      aria-label="Remove window"
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}

                <button
                  type="button"
                  onClick={() => addWindow(day.dayOfWeek)}
                  className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-blue-700 hover:bg-blue-50"
                >
                  <Plus size={13} />
                  Add Time Window
                </button>
              </>
            )}
          </div>
        </div>
      ))}
    </div>
  );
};

export default AvailabilityEditor;
