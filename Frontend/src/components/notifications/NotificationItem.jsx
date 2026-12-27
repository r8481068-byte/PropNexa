import { Check, Trash2 } from "lucide-react";
import {
  formatRelativeTime,
  getNotificationVisual,
} from "./notificationUtils";

const NotificationItem = ({
  notification,
  onOpen,
  onMarkRead,
  onDelete,
  compact = false,
}) => {
  const { Icon, bg } = getNotificationVisual(notification.type);
  const unread = !notification.isRead;

  return (
    <div
      className={`group flex items-start gap-3 transition ${
        compact ? "px-4 py-3" : "rounded-2xl border p-4 sm:p-5"
      } ${
        unread
          ? compact
            ? "bg-blue-50/60 hover:bg-blue-50"
            : "border-blue-200 bg-blue-50/50"
          : compact
            ? "bg-white hover:bg-slate-50"
            : "border-slate-200 bg-white hover:border-slate-300"
      }`}
    >
      <div
        className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${bg}`}
      >
        <Icon size={17} />
      </div>

      <button
        type="button"
        onClick={() => onOpen?.(notification)}
        className="min-w-0 flex-1 text-left"
      >
        <div className="flex items-start justify-between gap-2">
          <p
            className={`text-sm leading-snug ${
              unread
                ? "font-semibold text-slate-900"
                : "font-medium text-slate-700"
            }`}
          >
            {notification.title}
          </p>
          {unread && (
            <span
              className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-blue-600"
              aria-label="Unread"
            />
          )}
        </div>

        <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-slate-600">
          {notification.message}
        </p>

        <p className="mt-1.5 text-[11px] font-medium text-slate-400">
          {formatRelativeTime(notification.createdAt)}
        </p>
      </button>

      {!compact && (
        <div className="flex shrink-0 items-center gap-1">
          {unread && onMarkRead && (
            <button
              type="button"
              onClick={() => onMarkRead(notification._id)}
              title="Mark as read"
              aria-label="Mark as read"
              className="rounded-lg p-1.5 text-slate-500 transition hover:bg-blue-100 hover:text-blue-700"
            >
              <Check size={15} />
            </button>
          )}
          {onDelete && (
            <button
              type="button"
              onClick={() => onDelete(notification._id)}
              title="Delete notification"
              aria-label="Delete notification"
              className="rounded-lg p-1.5 text-slate-400 transition hover:bg-red-50 hover:text-red-600"
            >
              <Trash2 size={15} />
            </button>
          )}
        </div>
      )}
    </div>
  );
};

export default NotificationItem;
