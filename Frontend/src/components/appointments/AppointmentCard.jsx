import {
  Calendar,
  Clock,
  MapPin,
  ImageOff,
  User,
  Eye,
} from "lucide-react";
import {
  APPOINTMENT_STATUS_META,
  formatDateLabel,
  formatTime12h,
} from "./appointmentUtils";
import { formatLocation } from "../buyer/propertyFormatters";

const AppointmentCard = ({
  appointment,
  perspective = "buyer", // buyer | owner | admin
  onViewDetails,
  actions = null,
}) => {
  const prop = appointment.property;
  const imgUrl = prop?.images?.[0]?.url;
  const meta =
    APPOINTMENT_STATUS_META[appointment.status] ||
    APPOINTMENT_STATUS_META.pending;

  const counterpart =
    perspective === "buyer" ? appointment.owner : appointment.buyer;

  return (
    <article className="overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs transition hover:border-blue-200 sm:p-5">
      <div className="flex flex-col gap-4 sm:flex-row">
        {/* Thumbnail */}
        <div className="h-32 w-full shrink-0 overflow-hidden rounded-xl bg-slate-100 sm:h-24 sm:w-32">
          {imgUrl ? (
            <img
              src={imgUrl}
              alt={prop?.title || "Property"}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-slate-400">
              <ImageOff size={22} />
            </div>
          )}
        </div>

        {/* Details */}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <h3 className="truncate text-base font-bold text-slate-900">
                {prop?.title || "Property Listing"}
              </h3>
              {prop && (
                <p className="mt-0.5 flex items-center gap-1 truncate text-xs text-slate-500">
                  <MapPin size={12} className="shrink-0 text-blue-600" />
                  {formatLocation(prop)}
                </p>
              )}
            </div>

            <span
              className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${meta.badge}`}
            >
              {meta.label}
            </span>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-700">
            <span className="inline-flex items-center gap-1 font-semibold">
              <Calendar size={13} className="text-blue-600" />
              {formatDateLabel(appointment.appointmentDate)}
            </span>
            <span className="inline-flex items-center gap-1 font-semibold">
              <Clock size={13} className="text-blue-600" />
              {formatTime12h(appointment.startTime)} –{" "}
              {formatTime12h(appointment.endTime)}
            </span>
            <span className="inline-flex items-center gap-1 text-slate-600">
              <User size={13} className="text-slate-400" />
              {perspective === "buyer" ? "Owner:" : "Buyer:"}{" "}
              <strong className="font-semibold">
                {counterpart?.name || "User"}
              </strong>
            </span>
          </div>

          {appointment.pendingReschedule && (
            <p className="mt-2 rounded-lg border border-indigo-100 bg-indigo-50 px-3 py-1.5 text-[11px] font-medium text-indigo-800">
              Proposed new time:{" "}
              {formatDateLabel(appointment.pendingReschedule.proposedDate)} at{" "}
              {formatTime12h(appointment.pendingReschedule.proposedStartTime)} (
              requested by {appointment.pendingReschedule.requestedByRole})
            </p>
          )}

          {appointment.buyerMessage && (
            <p className="mt-2 line-clamp-2 rounded-lg bg-slate-50 px-3 py-1.5 text-xs text-slate-600">
              “{appointment.buyerMessage}”
            </p>
          )}

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => onViewDetails?.(appointment)}
              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:underline"
            >
              <Eye size={13} />
              View Details
            </button>

            <div className="flex flex-wrap items-center gap-2">{actions}</div>
          </div>
        </div>
      </div>
    </article>
  );
};

export default AppointmentCard;
