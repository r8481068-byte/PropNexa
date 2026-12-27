import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Calendar,
  CheckCircle2,
  MapPin,
  X,
  AlertCircle,
  ImageOff,
  Clock,
  ArrowRight,
} from "lucide-react";
import {
  getPropertyBookableDates,
  getPropertySlots,
} from "../../services/availabilityService";
import { bookAppointment } from "../../services/appointmentService";
import AvailableSlots from "./AvailableSlots";
import {
  formatDateLabel,
  formatShortDate,
  formatTime12h,
} from "./appointmentUtils";
import { formatLocation, formatPrice } from "../buyer/propertyFormatters";

const BookingModal = ({ property, isOpen, onClose, onBooked }) => {
  const [dates, setDates] = useState([]);
  const [timezone, setTimezone] = useState("Asia/Kolkata");
  const [selectedDate, setSelectedDate] = useState("");
  const [slots, setSlots] = useState([]);
  const [slotsReason, setSlotsReason] = useState("");
  const [selectedSlot, setSelectedSlot] = useState(null);
  const [buyerMessage, setBuyerMessage] = useState("");

  const [loadingDates, setLoadingDates] = useState(true);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [confirmation, setConfirmation] = useState(null);

  useEffect(() => {
    if (!isOpen || !property?._id) return;
    let active = true;
    setLoadingDates(true);
    setError("");
    setConfirmation(null);
    setSelectedSlot(null);
    setBuyerMessage("");

    getPropertyBookableDates(property._id, 21)
      .then((data) => {
        if (!active) return;
        const list = data.dates || [];
        setDates(list);
        setTimezone(data.timezone || "Asia/Kolkata");
        const firstEnabled = list.find((d) => d.enabled)?.date || list[0]?.date || "";
        setSelectedDate(firstEnabled);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err.response?.data?.message || "Unable to load available visit dates."
        );
      })
      .finally(() => {
        if (active) setLoadingDates(false);
      });

    return () => {
      active = false;
    };
  }, [isOpen, property?._id]);

  useEffect(() => {
    if (!isOpen || !property?._id || !selectedDate) return;
    let active = true;
    setLoadingSlots(true);
    setSelectedSlot(null);
    setSlotsReason("");
    setError("");

    getPropertySlots(property._id, selectedDate)
      .then((data) => {
        if (!active) return;
        setSlots(data.slots || []);
        setSlotsReason(data.reason || "");
        if (data.timezone) setTimezone(data.timezone);
      })
      .catch((err) => {
        if (!active) return;
        setSlots([]);
        setError(err.response?.data?.message || "Failed to load time slots.");
      })
      .finally(() => {
        if (active) setLoadingSlots(false);
      });

    return () => {
      active = false;
    };
  }, [isOpen, property?._id, selectedDate]);

  if (!isOpen || !property) return null;

  const imgUrl = property.images?.[0]?.url;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedDate || !selectedSlot) {
      setError("Please select an available date and time slot.");
      return;
    }

    setSubmitting(true);
    setError("");
    try {
      const res = await bookAppointment({
        propertyId: property._id,
        appointmentDate: selectedDate,
        startTime: selectedSlot.startTime,
        visitType: "in_person",
        buyerMessage: buyerMessage.trim(),
      });
      setConfirmation(res.appointment);
      onBooked?.(res.appointment);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Could not submit booking request. Please try another slot."
      );
      // Refresh slots after conflict
      if (err.response?.status === 409) {
        getPropertySlots(property._id, selectedDate)
          .then((d) => setSlots(d.slots || []))
          .catch(() => {});
        setSelectedSlot(null);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Schedule a Property Visit"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4"
    >
      <div
        className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs"
        onClick={() => !submitting && onClose()}
      />

      <div className="relative z-10 flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
              <Calendar size={18} />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 sm:text-lg">
                Schedule a Property Visit
              </h2>
              <p className="text-xs text-slate-500">
                Timezone: {timezone} · In-person tour
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close booking modal"
            disabled={submitting}
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
          >
            <X size={18} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4">
          {/* Property Summary */}
          <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
            <div className="h-14 w-16 shrink-0 overflow-hidden rounded-lg bg-slate-200">
              {imgUrl ? (
                <img
                  src={imgUrl}
                  alt={property.title}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-slate-400">
                  <ImageOff size={18} />
                </div>
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-bold text-slate-900">
                {property.title}
              </p>
              <p className="mt-0.5 flex items-center gap-1 truncate text-xs text-slate-600">
                <MapPin size={12} className="shrink-0 text-blue-600" />
                {formatLocation(property)}
              </p>
              <p className="mt-0.5 text-xs font-bold text-blue-700">
                {formatPrice(property.price, property.listingType)}
              </p>
            </div>
          </div>

          {confirmation ? (
            <div className="mt-6 space-y-5 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-6 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
                <CheckCircle2 size={26} />
              </div>
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  Visit Request Submitted!
                </h3>
                <p className="mt-1 text-sm text-slate-600">
                  Your request is currently{" "}
                  <strong className="text-amber-700">pending confirmation</strong>{" "}
                  from the property owner. You will receive a real-time
                  notification once they respond.
                </p>
              </div>
              <div className="mx-auto max-w-sm rounded-xl border border-emerald-200 bg-white p-4 text-left text-xs text-slate-700">
                <p>
                  <strong>Date:</strong>{" "}
                  {formatDateLabel(confirmation.appointmentDate)}
                </p>
                <p className="mt-1">
                  <strong>Time:</strong>{" "}
                  {formatTime12h(confirmation.startTime)} –{" "}
                  {formatTime12h(confirmation.endTime)} ({confirmation.timezone})
                </p>
                <p className="mt-1">
                  <strong>Visit Type:</strong> In-Person Visit
                </p>
                <p className="mt-1">
                  <strong>Status:</strong>{" "}
                  <span className="font-semibold text-amber-700">
                    Pending Confirmation
                  </span>
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-3">
                <Link
                  to="/my-appointments"
                  onClick={onClose}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800"
                >
                  View My Appointments
                  <ArrowRight size={15} />
                </Link>
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Done
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="mt-5 space-y-5">
              {error && (
                <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
                  <AlertCircle size={15} className="mt-0.5 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {/* Visit Type */}
              <div>
                <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
                  Visit Type
                </p>
                <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <div className="flex items-center justify-between rounded-xl border-2 border-blue-700 bg-blue-50/70 px-3.5 py-2.5">
                    <span className="text-xs font-bold text-blue-900">
                      In-Person Property Visit
                    </span>
                    <CheckCircle2 size={16} className="text-blue-700" />
                  </div>
                  <div
                    className="flex cursor-not-allowed items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 opacity-60"
                    title="Virtual video tours require external video integration"
                  >
                    <span className="text-xs font-medium text-slate-500">
                      Virtual Tour (Coming Soon)
                    </span>
                  </div>
                </div>
              </div>

              {/* Date Picker Strip */}
              <div>
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
                    Select Date
                  </p>
                  <input
                    type="date"
                    aria-label="Pick a specific date"
                    value={selectedDate}
                    onChange={(e) => setSelectedDate(e.target.value)}
                    className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 focus:border-blue-600 focus:outline-none"
                  />
                </div>

                {loadingDates ? (
                  <div className="mt-2 flex gap-2 overflow-hidden">
                    {[1, 2, 3, 4, 5].map((i) => (
                      <div
                        key={i}
                        className="h-16 w-16 shrink-0 animate-pulse rounded-xl bg-slate-100"
                      />
                    ))}
                  </div>
                ) : (
                  <div className="mt-2 flex gap-2 overflow-x-auto pb-1">
                    {dates.slice(0, 14).map((d) => {
                      const info = formatShortDate(d.date);
                      const isActive = selectedDate === d.date;
                      return (
                        <button
                          key={d.date}
                          type="button"
                          onClick={() => setSelectedDate(d.date)}
                          className={`flex w-16 shrink-0 flex-col items-center rounded-xl border py-2 text-center transition ${
                            isActive
                              ? "border-blue-700 bg-blue-700 text-white"
                              : d.enabled
                                ? "border-slate-200 bg-white text-slate-800 hover:border-blue-400"
                                : "border-slate-100 bg-slate-100 text-slate-400"
                          }`}
                        >
                          <span className="text-[10px] font-semibold uppercase">
                            {info.weekday}
                          </span>
                          <span className="text-base font-bold leading-tight">
                            {info.day}
                          </span>
                          <span className="text-[10px]">{info.month}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Time Slots */}
              <div>
                <p className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">
                  Available Time Slots
                </p>
                <AvailableSlots
                  slots={slots}
                  selectedTime={selectedSlot?.startTime || ""}
                  onSelect={(slot) => setSelectedSlot(slot)}
                  loading={loadingSlots}
                  emptyReason={slotsReason}
                />
              </div>

              {/* Optional Message */}
              <div>
                <label
                  htmlFor="booking-message"
                  className="block text-xs font-bold uppercase tracking-wide text-slate-500"
                >
                  Optional Message to Owner
                </label>
                <textarea
                  id="booking-message"
                  rows={2}
                  maxLength={500}
                  value={buyerMessage}
                  onChange={(e) => setBuyerMessage(e.target.value)}
                  placeholder="Share preferred parking details, questions, or who is accompanying you..."
                  className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-800 focus:border-blue-600 focus:outline-none"
                />
              </div>

              {/* Booking Summary */}
              {selectedDate && selectedSlot && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-blue-200 bg-blue-50/70 px-4 py-3 text-xs text-blue-900">
                  <span className="inline-flex items-center gap-1.5 font-semibold">
                    <Clock size={14} className="text-blue-700" />
                    {formatDateLabel(selectedDate)} ·{" "}
                    {formatTime12h(selectedSlot.startTime)} –{" "}
                    {formatTime12h(selectedSlot.endTime)}
                  </span>
                  <span className="font-medium text-blue-700">
                    Pending owner approval
                  </span>
                </div>
              )}

              {/* Actions */}
              <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={onClose}
                  className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting || !selectedSlot}
                  className="rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {submitting ? "Submitting..." : "Confirm Booking Request"}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};

export default BookingModal;
