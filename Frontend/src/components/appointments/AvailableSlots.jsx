import { Clock } from "lucide-react";
import { formatTime12h } from "./appointmentUtils";

const AvailableSlots = ({
  slots = [],
  selectedTime = "",
  onSelect,
  loading = false,
  emptyReason = "",
}) => {
  if (loading) {
    return (
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <div
            key={i}
            className="h-11 animate-pulse rounded-xl border border-slate-200 bg-slate-100"
          />
        ))}
      </div>
    );
  }

  if (!slots.length) {
    return (
      <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-6 text-center">
        <Clock size={20} className="mx-auto text-slate-400" />
        <p className="mt-2 text-xs font-medium text-slate-600">
          {emptyReason || "No time slots available for this date."}
        </p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
      {slots.map((slot) => {
        const selected = selectedTime === slot.startTime;
        const disabled = !slot.available;
        return (
          <button
            key={slot.startTime}
            type="button"
            disabled={disabled}
            onClick={() => onSelect?.(slot)}
            title={disabled ? slot.unavailableReason || "Unavailable" : `Select ${formatTime12h(slot.startTime)}`}
            className={`flex flex-col items-center justify-center rounded-xl border px-3 py-2.5 text-xs font-semibold transition ${
              selected
                ? "border-blue-700 bg-blue-700 text-white shadow-xs"
                : disabled
                  ? "cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400 line-through"
                  : "border-slate-200 bg-white text-slate-800 hover:border-blue-400 hover:bg-blue-50"
            }`}
          >
            <span>{formatTime12h(slot.startTime)}</span>
            {disabled && slot.unavailableReason && (
              <span className="mt-0.5 text-[10px] font-normal no-underline">
                {slot.unavailableReason === "Already booked"
                  ? "Booked"
                  : slot.unavailableReason === "Daily limit reached"
                    ? "Full"
                    : "Unavailable"}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
};

export default AvailableSlots;
