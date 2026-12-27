import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  X,
  Calendar,
  Clock,
  MapPin,
  CheckCircle2,
  XCircle,
  MessageCircle,
  ExternalLink,
  AlertCircle,
  History,
  RefreshCw,
} from "lucide-react";
import {
  confirmAppointment,
  rejectAppointment,
  cancelAppointment,
  requestReschedule,
  respondToReschedule,
  updateAppointmentOutcome,
} from "../../services/appointmentService";
import { getPropertySlots } from "../../services/availabilityService";
import { createOrGetConversation } from "../../services/chatService";
import AvailableSlots from "./AvailableSlots";
import {
  APPOINTMENT_STATUS_META,
  formatDateLabel,
  formatTime12h,
} from "./appointmentUtils";
import { formatLocation } from "../buyer/propertyFormatters";

const AppointmentDetailsModal = ({
  appointment,
  currentUserId,
  perspective = "buyer", // buyer | owner | admin
  onClose,
  onUpdated,
}) => {
  const navigate = useNavigate();
  const [actionMode, setActionMode] = useState(null); // reject | cancel | reschedule | null
  const [reason, setReason] = useState("");
  const [proposedDate, setProposedDate] = useState(
    appointment?.appointmentDate || ""
  );
  const [slots, setSlots] = useState([]);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [slotsReason, setSlotsReason] = useState("");
  const [selectedSlot, setSelectedSlot] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    if (actionMode !== "reschedule" || !proposedDate || !appointment?.property?._id) {
      return;
    }
    let active = true;
    setSlotsLoading(true);
    setSelectedSlot(null);
    setSlotsReason("");

    getPropertySlots(appointment.property._id, proposedDate, appointment._id)
      .then((d) => {
        if (!active) return;
        setSlots(d.slots || []);
        setSlotsReason(d.reason || "");
      })
      .catch((err) => {
        if (!active) return;
        setSlots([]);
        setError(err.response?.data?.message || "Failed to load available slots.");
      })
      .finally(() => {
        if (active) setSlotsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [actionMode, proposedDate, appointment?.property?._id, appointment?._id]);

  if (!appointment) return null;

  const meta =
    APPOINTMENT_STATUS_META[appointment.status] ||
    APPOINTMENT_STATUS_META.pending;
  const prop = appointment.property;
  const isOwner = perspective === "owner";
  const isBuyer = perspective === "buyer";
  const isAdmin = perspective === "admin";
  const status = appointment.status;
  const pendingResch = appointment.pendingReschedule;
  const canRespondReschedule =
    status === "reschedule_requested" &&
    pendingResch &&
    String(pendingResch.requestedBy) !== String(currentUserId) &&
    !isAdmin;

  const runAction = async (fn, msg) => {
    setBusy(true);
    setError("");
    setSuccess("");
    try {
      const res = await fn();
      setSuccess(msg);
      setActionMode(null);
      setReason("");
      onUpdated?.(res.appointment);
    } catch (err) {
      setError(err.response?.data?.message || "Action failed. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const handleOpenChat = async () => {
    if (appointment.conversation?._id) {
      navigate(`/chat/${appointment.conversation._id}`);
      onClose();
      return;
    }
    try {
      const res = await createOrGetConversation({
        propertyId: prop?._id,
        inquiryId: appointment.inquiry?._id || undefined,
        recipientId: isOwner ? appointment.buyer?._id : undefined,
      });
      if (res.conversation?._id) {
        navigate(`/chat/${res.conversation._id}`);
        onClose();
      }
    } catch (err) {
      setError(err.response?.data?.message || "Unable to open chat.");
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Appointment Details"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4"
    >
      <div
        className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs"
        onClick={() => !busy && onClose()}
      />

      <div className="relative z-10 flex max-h-[92vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-2 border-b border-slate-100 px-5 py-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-bold text-slate-900">
                Appointment Details
              </h2>
              <span
                className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${meta.badge}`}
              >
                {meta.label}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              In-Person Property Visit · {appointment.timezone}
            </p>
          </div>
          <button
            type="button"
            aria-label="Close details"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
          >
            <X size={18} />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4 text-sm">
          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
              <AlertCircle size={15} className="mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}
          {success && (
            <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800">
              <CheckCircle2 size={15} className="mt-0.5 shrink-0" />
              <span>{success}</span>
            </div>
          )}

          {/* Property & Schedule Card */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="font-bold text-slate-900">
                  {prop?.title || "Property Listing"}
                </p>
                {prop && (
                  <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-600">
                    <MapPin size={12} className="text-blue-600" />
                    {formatLocation(prop)}
                  </p>
                )}
              </div>
              {prop?._id && prop.status === "approved" && (
                <Link
                  to={`/properties/${prop._id}`}
                  className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-blue-700 hover:underline"
                >
                  View
                  <ExternalLink size={12} />
                </Link>
              )}
            </div>

            <div className="mt-3 flex flex-wrap gap-4 border-t border-slate-200 pt-3 text-xs font-semibold text-slate-800">
              <span className="inline-flex items-center gap-1.5">
                <Calendar size={14} className="text-blue-700" />
                {formatDateLabel(appointment.appointmentDate)}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Clock size={14} className="text-blue-700" />
                {formatTime12h(appointment.startTime)} –{" "}
                {formatTime12h(appointment.endTime)}
              </span>
            </div>
          </div>

          {/* Participants */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-slate-200 p-3 text-xs">
              <p className="font-semibold uppercase text-slate-400">Buyer</p>
              <p className="mt-1 font-bold text-slate-900">
                {appointment.buyer?.name || "Buyer"}
              </p>
              {isAdmin && appointment.buyer?.email && (
                <p className="text-slate-500">{appointment.buyer.email}</p>
              )}
            </div>
            <div className="rounded-xl border border-slate-200 p-3 text-xs">
              <p className="font-semibold uppercase text-slate-400">Owner</p>
              <p className="mt-1 font-bold text-slate-900">
                {appointment.owner?.name || "Owner"}
              </p>
              {isAdmin && appointment.owner?.email && (
                <p className="text-slate-500">{appointment.owner.email}</p>
              )}
            </div>
          </div>

          {appointment.buyerMessage && (
            <div className="rounded-xl bg-slate-50 p-3 text-xs text-slate-700">
              <p className="font-semibold text-slate-500">Buyer Message</p>
              <p className="mt-1">{appointment.buyerMessage}</p>
            </div>
          )}

          {appointment.rejectionReason && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800">
              <p className="font-semibold">Rejection Reason</p>
              <p className="mt-1">{appointment.rejectionReason}</p>
            </div>
          )}

          {appointment.cancellationReason && (
            <div className="rounded-xl border border-slate-200 bg-slate-100 p-3 text-xs text-slate-700">
              <p className="font-semibold">Cancellation Reason</p>
              <p className="mt-1">{appointment.cancellationReason}</p>
            </div>
          )}

          {pendingResch && (
            <div className="rounded-xl border border-indigo-200 bg-indigo-50 p-3.5 text-xs text-indigo-900">
              <p className="font-bold">Pending Reschedule Proposal</p>
              <p className="mt-1">
                Requested by <strong className="capitalize">{pendingResch.requestedByRole}</strong>:{" "}
                <strong>{formatDateLabel(pendingResch.proposedDate)}</strong> at{" "}
                <strong>
                  {formatTime12h(pendingResch.proposedStartTime)} –{" "}
                  {formatTime12h(pendingResch.proposedEndTime)}
                </strong>
              </p>
              {pendingResch.reason && <p className="mt-1">Reason: {pendingResch.reason}</p>}
              {canRespondReschedule && (
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      runAction(
                        () =>
                          respondToReschedule(appointment._id, {
                            decision: "accept",
                            reason: "Accepted new time",
                          }),
                        "Reschedule accepted and appointment confirmed!"
                      )
                    }
                    className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                  >
                    Accept New Time
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      runAction(
                        () =>
                          respondToReschedule(appointment._id, {
                            decision: "reject",
                            reason: "Proposed slot does not work",
                          }),
                        "Reschedule proposal declined."
                      )
                    }
                    className="rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
                  >
                    Decline Proposal
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Reschedule History */}
          {Array.isArray(appointment.rescheduleHistory) &&
            appointment.rescheduleHistory.length > 0 && (
              <div className="rounded-xl border border-slate-200 p-3.5">
                <p className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
                  <History size={14} className="text-blue-600" />
                  Reschedule History ({appointment.rescheduleHistory.length})
                </p>
                <div className="mt-2 space-y-2 text-[11px] text-slate-600">
                  {appointment.rescheduleHistory.map((h, i) => (
                    <div
                      key={h._id || i}
                      className="rounded-lg bg-slate-50 px-3 py-2"
                    >
                      <span className="font-semibold capitalize text-slate-800">
                        {h.action}
                      </span>{" "}
                      by <span className="capitalize">{h.requestedByRole}</span>:{" "}
                      {h.previousDate} {formatTime12h(h.previousStartTime)} →{" "}
                      <strong>
                        {h.proposedDate} {formatTime12h(h.proposedStartTime)}
                      </strong>
                      {h.reason && <p className="mt-0.5 text-slate-500">“{h.reason}”</p>}
                    </div>
                  ))}
                </div>
              </div>
            )}

          {/* Inline Action Forms */}
          {(actionMode === "reject" || actionMode === "cancel") && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-2">
              <label className="block text-xs font-bold text-slate-700">
                {actionMode === "reject"
                  ? "Rejection Reason (required)"
                  : "Cancellation Reason (required)"}
              </label>
              <textarea
                rows={2}
                maxLength={500}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Provide a brief, clear reason..."
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs focus:border-blue-600 focus:outline-none"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setActionMode(null);
                    setReason("");
                  }}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700"
                >
                  Back
                </button>
                <button
                  type="button"
                  disabled={busy || !reason.trim()}
                  onClick={() =>
                    actionMode === "reject"
                      ? runAction(
                          () => rejectAppointment(appointment._id, reason.trim()),
                          "Appointment rejected."
                        )
                      : runAction(
                          () => cancelAppointment(appointment._id, reason.trim()),
                          "Appointment cancelled."
                        )
                  }
                  className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50"
                >
                  {actionMode === "reject" ? "Confirm Reject" : "Confirm Cancel"}
                </button>
              </div>
            </div>
          )}

          {actionMode === "reschedule" && (
            <div className="rounded-xl border border-indigo-200 bg-indigo-50/50 p-3.5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-bold text-indigo-900">
                  {isOwner ? "Propose New Date & Time" : "Request Reschedule"}
                </p>
                <input
                  type="date"
                  value={proposedDate}
                  onChange={(e) => setProposedDate(e.target.value)}
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs"
                />
              </div>
              <AvailableSlots
                slots={slots}
                selectedTime={selectedSlot?.startTime || ""}
                onSelect={(s) => setSelectedSlot(s)}
                loading={slotsLoading}
                emptyReason={slotsReason}
              />
              <input
                type="text"
                maxLength={500}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Optional reason for rescheduling..."
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setActionMode(null)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700"
                >
                  Back
                </button>
                <button
                  type="button"
                  disabled={busy || !selectedSlot}
                  onClick={() =>
                    runAction(
                      () =>
                        requestReschedule(appointment._id, {
                          proposedDate,
                          proposedStartTime: selectedSlot.startTime,
                          reason: reason.trim(),
                        }),
                      "Reschedule request sent."
                    )
                  }
                  className="rounded-lg bg-blue-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
                >
                  Send Proposal
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-slate-50 px-5 py-3">
          {!isAdmin ? (
            <button
              type="button"
              onClick={handleOpenChat}
              className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-white px-3.5 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-50"
            >
              <MessageCircle size={14} />
              Open Chat
            </button>
          ) : (
            <span className="text-[11px] font-medium text-slate-500">
              Read-only admin view
            </span>
          )}

          {!isAdmin && !actionMode && (
            <div className="flex flex-wrap items-center gap-2">
              {isOwner && status === "pending" && (
                <>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      if (window.confirm("Confirm this property visit request?")) {
                        runAction(
                          () => confirmAppointment(appointment._id),
                          "Appointment confirmed!"
                        );
                      }
                    }}
                    className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                  >
                    <CheckCircle2 size={14} />
                    Accept
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      setError("");
                      setActionMode("reject");
                    }}
                    className="inline-flex items-center gap-1 rounded-xl border border-red-200 bg-white px-3.5 py-2 text-xs font-semibold text-red-700 hover:bg-red-50"
                  >
                    <XCircle size={14} />
                    Reject
                  </button>
                </>
              )}

              {isOwner && status === "confirmed" && (
                <>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      if (window.confirm("Mark this visit as completed?")) {
                        runAction(
                          () => updateAppointmentOutcome(appointment._id, "completed"),
                          "Marked as completed!"
                        );
                      }
                    }}
                    className="rounded-xl bg-blue-700 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
                  >
                    Mark Completed
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      if (window.confirm("Mark this visit as no-show?")) {
                        runAction(
                          () => updateAppointmentOutcome(appointment._id, "no_show"),
                          "Marked as no-show."
                        );
                      }
                    }}
                    className="rounded-xl border border-rose-200 bg-white px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                  >
                    No-Show
                  </button>
                </>
              )}

              {(isBuyer || isOwner) &&
                ["pending", "confirmed"].includes(status) && (
                  <>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        setError("");
                        setActionMode("reschedule");
                      }}
                      className="inline-flex items-center gap-1 rounded-xl border border-indigo-200 bg-white px-3 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-50"
                    >
                      <RefreshCw size={13} />
                      Reschedule
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        setError("");
                        setActionMode("cancel");
                      }}
                      className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                    >
                      Cancel Visit
                    </button>
                  </>
                )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default AppointmentDetailsModal;
