import { Link } from "react-router-dom";
import { Bell, CheckCheck, Settings } from "lucide-react";
import NotificationItem from "./NotificationItem";

const NotificationDropdown = ({
  notifications,
  loading,
  error,
  unreadCount,
  onOpenItem,
  onMarkAllRead,
  onClose,
}) => {
  return (
    <div
      role="dialog"
      aria-label="Notifications"
      className="fixed inset-x-3 top-16 z-50 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-96"
    >
      <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-4 py-3">
        <div className="flex items-center gap-2">
          <h3 className="text-sm font-bold text-slate-900">Notifications</h3>
          {unreadCount > 0 && (
            <span className="rounded-full bg-blue-100 px-2 py-0.5 text-[11px] font-semibold text-blue-700">
              {unreadCount} new
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={onMarkAllRead}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-blue-700 transition hover:bg-blue-50"
            >
              <CheckCheck size={13} />
              Mark all
            </button>
          )}
          <Link
            to="/settings/notifications"
            onClick={onClose}
            title="Notification Settings"
            aria-label="Notification Settings"
            className="rounded-lg p-1 text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
          >
            <Settings size={15} />
          </Link>
        </div>
      </div>

      <div className="max-h-96 divide-y divide-slate-100 overflow-y-auto">
        {loading ? (
          <div className="space-y-3 p-4">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-14 animate-pulse rounded-xl bg-slate-100"
              />
            ))}
          </div>
        ) : error ? (
          <p className="px-4 py-6 text-center text-xs font-medium text-red-600">
            {error}
          </p>
        ) : notifications.length === 0 ? (
          <div className="flex flex-col items-center px-4 py-10 text-center">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
              <Bell size={20} />
            </div>
            <p className="mt-3 text-sm font-semibold text-slate-700">
              You are all caught up
            </p>
            <p className="mt-1 text-xs text-slate-500">
              New inquiries, messages, and listing updates will appear here.
            </p>
          </div>
        ) : (
          notifications.map((notif) => (
            <NotificationItem
              key={notif._id}
              notification={notif}
              onOpen={onOpenItem}
              compact
            />
          ))
        )}
      </div>

      <div className="border-t border-slate-100 bg-slate-50 px-4 py-2.5 text-center">
        <Link
          to="/notifications"
          onClick={onClose}
          className="text-xs font-semibold text-blue-700 hover:underline"
        >
          View all notifications
        </Link>
      </div>
    </div>
  );
};

export default NotificationDropdown;
