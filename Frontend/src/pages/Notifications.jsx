import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Bell,
  CheckCheck,
  Trash2,
  RefreshCw,
  Settings,
  AlertCircle,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useSocket } from "../context/SocketContext";
import {
  clearAllNotifications,
  deleteNotification,
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from "../services/notificationService";
import NotificationItem from "../components/notifications/NotificationItem";
import {
  CATEGORY_LABELS,
  getNotificationTargetPath,
} from "../components/notifications/notificationUtils";

const Notifications = () => {
  const { user } = useAuth();
  const { socket, unreadNotifications, setUnreadNotifications } = useSocket();
  const navigate = useNavigate();

  const [notifications, setNotifications] = useState([]);
  const [pagination, setPagination] = useState({
    currentPage: 1,
    totalPages: 0,
    totalItems: 0,
  });
  const [readFilter, setReadFilter] = useState("all"); // all | unread
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  const fetchList = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = { page, limit: 15 };
      if (readFilter === "unread") params.isRead = "false";
      if (categoryFilter !== "all") params.category = categoryFilter;

      const data = await getNotifications(params);
      setNotifications(data.notifications || []);
      setPagination(
        data.pagination || { currentPage: 1, totalPages: 0, totalItems: 0 }
      );
      if (typeof data.unreadCount === "number") {
        setUnreadNotifications(data.unreadCount);
      }
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to load notifications. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }, [page, readFilter, categoryFilter, setUnreadNotifications]);

  useEffect(() => {
    fetchList();
  }, [fetchList]);

  // Real-time updates on page 1
  useEffect(() => {
    if (!socket) return;
    const onNew = (payload) => {
      if (!payload?.notification) return;
      if (page !== 1) return;
      if (
        categoryFilter !== "all" &&
        payload.notification.category !== categoryFilter
      ) {
        return;
      }
      setNotifications((prev) => {
        if (prev.some((n) => n._id === payload.notification._id)) return prev;
        return [payload.notification, ...prev].slice(0, 15);
      });
    };
    const onRead = (payload) => {
      if (!payload?.notificationId) return;
      setNotifications((prev) =>
        prev.map((n) =>
          n._id === payload.notificationId ? { ...n, isRead: true } : n
        )
      );
    };
    const onReadAll = () => {
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    };

    socket.on("notification:new", onNew);
    socket.on("notification:read", onRead);
    socket.on("notification:read-all", onReadAll);
    return () => {
      socket.off("notification:new", onNew);
      socket.off("notification:read", onRead);
      socket.off("notification:read-all", onReadAll);
    };
  }, [socket, page, categoryFilter]);

  const handleMarkRead = async (id) => {
    setFeedback("");
    try {
      const res = await markNotificationRead(id);
      setNotifications((prev) =>
        prev.map((n) => (n._id === id ? { ...n, isRead: true } : n))
      );
      if (typeof res.unreadCount === "number") {
        setUnreadNotifications(res.unreadCount);
      }
    } catch (err) {
      setError(err.response?.data?.message || "Failed to mark as read.");
    }
  };

  const handleOpenItem = async (notif) => {
    if (!notif.isRead) {
      await handleMarkRead(notif._id);
    }
    navigate(getNotificationTargetPath(notif, user?.role));
  };

  const handleMarkAll = async () => {
    setBusy(true);
    setFeedback("");
    try {
      await markAllNotificationsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadNotifications(0);
      setFeedback("All notifications marked as read.");
    } catch (err) {
      setError(
        err.response?.data?.message || "Failed to mark notifications as read."
      );
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (id) => {
    setFeedback("");
    try {
      const res = await deleteNotification(id);
      setNotifications((prev) => prev.filter((n) => n._id !== id));
      setPagination((prev) => ({
        ...prev,
        totalItems: Math.max(0, (prev.totalItems || 1) - 1),
      }));
      if (typeof res.unreadCount === "number") {
        setUnreadNotifications(res.unreadCount);
      }
    } catch (err) {
      setError(err.response?.data?.message || "Failed to delete notification.");
    }
  };

  const handleClearAll = async () => {
    if (!window.confirm("Clear all notifications permanently?")) return;
    setBusy(true);
    setFeedback("");
    try {
      await clearAllNotifications();
      setNotifications([]);
      setPagination({ currentPage: 1, totalPages: 0, totalItems: 0 });
      setUnreadNotifications(0);
      setFeedback("All notifications cleared.");
    } catch (err) {
      setError(
        err.response?.data?.message || "Failed to clear notifications."
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 pb-16">
      <section className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
          {(user?.role === "owner" || user?.role === "buyer") && (
            <Link
              to={
                user?.role === "owner"
                  ? "/owner/properties"
                  : "/buyer/dashboard"
              }
              className="mb-3 inline-flex items-center gap-1.5 text-sm font-semibold text-[#B59A70] hover:underline"
            >
              <ArrowLeft size={15} />
              {user?.role === "owner"
                ? "Back to My Properties"
                : "Back to Dashboard"}
            </Link>
          )}
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
                <Bell size={13} />
                Notification Center
              </span>
              <h1 className="mt-3 text-3xl font-bold tracking-tight text-slate-900">
                Notifications
              </h1>
              <p className="mt-1.5 text-sm text-slate-600">
                {unreadNotifications > 0
                  ? `You have ${unreadNotifications} unread notification${
                      unreadNotifications === 1 ? "" : "s"
                    }.`
                  : "You are all caught up on your alerts and updates."}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={fetchList}
                disabled={loading}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 disabled:opacity-50"
              >
                <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
                Refresh
              </button>
              <Link
                to="/settings/notifications"
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-100"
              >
                <Settings size={15} />
                Preferences
              </Link>
            </div>
          </div>

          {/* Filters & Bulk Actions */}
          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setReadFilter("all");
                  setPage(1);
                }}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  readFilter === "all"
                    ? "bg-blue-700 text-white"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                All
              </button>
              <button
                type="button"
                onClick={() => {
                  setReadFilter("unread");
                  setPage(1);
                }}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  readFilter === "unread"
                    ? "bg-blue-700 text-white"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                Unread ({unreadNotifications})
              </button>

              <select
                aria-label="Filter notifications by category"
                value={categoryFilter}
                onChange={(e) => {
                  setCategoryFilter(e.target.value);
                  setPage(1);
                }}
                className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 focus:border-blue-600 focus:outline-none"
              >
                {Object.entries(CATEGORY_LABELS).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {unreadNotifications > 0 && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleMarkAll}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 transition hover:bg-blue-100 disabled:opacity-50"
                >
                  <CheckCheck size={14} />
                  Mark all read
                </button>
              )}
              {notifications.length > 0 && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleClearAll}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 transition hover:bg-red-100 disabled:opacity-50"
                >
                  <Trash2 size={14} />
                  Clear all
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-5xl px-4 pt-8 sm:px-6 lg:px-8">
        {feedback && (
          <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
            {feedback}
          </div>
        )}

        {error && (
          <div className="mb-4 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
            <AlertCircle size={16} className="shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className="h-24 animate-pulse rounded-2xl border border-slate-200 bg-white"
              />
            ))}
          </div>
        ) : notifications.length === 0 ? (
          <div className="flex flex-col items-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
              <Bell size={26} />
            </div>
            <h2 className="mt-4 text-lg font-semibold text-slate-900">
              No Notifications Found
            </h2>
            <p className="mt-1.5 max-w-md text-sm text-slate-500">
              {readFilter === "unread" || categoryFilter !== "all"
                ? "Try clearing your filters to view all notifications."
                : "New inquiries, real-time messages, and property status updates will appear here."}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {notifications.map((item) => (
              <NotificationItem
                key={item._id}
                notification={item}
                onOpen={handleOpenItem}
                onMarkRead={handleMarkRead}
                onDelete={handleDelete}
              />
            ))}
          </div>
        )}

        {pagination.totalPages > 1 && (
          <div className="mt-8 flex items-center justify-between gap-3">
            <p className="text-xs text-slate-500">
              Page {pagination.currentPage} of {pagination.totalPages} (
              {pagination.totalItems} total)
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-40"
              >
                <ChevronLeft size={14} />
                Prev
              </button>
              <button
                type="button"
                disabled={page >= pagination.totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-40"
              >
                Next
                <ChevronRight size={14} />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default Notifications;
