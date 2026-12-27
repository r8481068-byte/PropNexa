import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Bell } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useSocket } from "../../context/SocketContext";
import {
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from "../../services/notificationService";
import NotificationDropdown from "./NotificationDropdown";
import { getNotificationTargetPath } from "./notificationUtils";

const NotificationBell = () => {
  const { user, isAuthenticated } = useAuth();
  const {
    unreadNotifications,
    setUnreadNotifications,
    socket,
  } = useSocket();
  const navigate = useNavigate();

  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const containerRef = useRef(null);

  const loadLatest = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await getNotifications({ page: 1, limit: 8 });
      setItems(data.notifications || []);
      if (typeof data.unreadCount === "number") {
        setUnreadNotifications(data.unreadCount);
      }
    } catch (err) {
      setError(
        err.response?.data?.message || "Failed to load notifications."
      );
    } finally {
      setLoading(false);
    }
  }, [setUnreadNotifications]);

  // Close on outside click
  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const handleEsc = (e) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, [open]);

  // Real-time update inside dropdown when open
  useEffect(() => {
    if (!socket) return;
    const onNew = (payload) => {
      if (!payload?.notification) return;
      setItems((prev) => {
        if (prev.some((n) => n._id === payload.notification._id)) return prev;
        return [payload.notification, ...prev].slice(0, 8);
      });
    };
    const onRead = (payload) => {
      if (!payload?.notificationId) return;
      setItems((prev) =>
        prev.map((n) =>
          n._id === payload.notificationId ? { ...n, isRead: true } : n
        )
      );
    };
    const onReadAll = () => {
      setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
    };

    socket.on("notification:new", onNew);
    socket.on("notification:read", onRead);
    socket.on("notification:read-all", onReadAll);
    return () => {
      socket.off("notification:new", onNew);
      socket.off("notification:read", onRead);
      socket.off("notification:read-all", onReadAll);
    };
  }, [socket]);

  if (!isAuthenticated) return null;

  const handleToggle = () => {
    const next = !open;
    setOpen(next);
    if (next) loadLatest();
  };

  const handleOpenItem = async (notif) => {
    setOpen(false);
    if (!notif.isRead) {
      try {
        const res = await markNotificationRead(notif._id);
        setItems((prev) =>
          prev.map((n) => (n._id === notif._id ? { ...n, isRead: true } : n))
        );
        if (typeof res.unreadCount === "number") {
          setUnreadNotifications(res.unreadCount);
        }
      } catch {
        // Navigate even if read sync fails transiently
      }
    }
    navigate(getNotificationTargetPath(notif, user?.role));
  };

  const handleMarkAll = async () => {
    try {
      await markAllNotificationsRead();
      setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadNotifications(0);
    } catch {
      setError("Unable to mark all notifications as read.");
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={handleToggle}
        aria-label="Notifications"
        aria-expanded={open}
        className="relative inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 transition hover:bg-slate-100 hover:text-blue-700"
      >
        <Bell size={18} />
        {unreadNotifications > 0 && (
          <span className="absolute -right-1 -top-1 flex min-w-[18px] items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold leading-[18px] text-white shadow-xs">
            {unreadNotifications > 99 ? "99+" : unreadNotifications}
          </span>
        )}
      </button>

      {open && (
        <NotificationDropdown
          notifications={items}
          loading={loading}
          error={error}
          unreadCount={unreadNotifications}
          onOpenItem={handleOpenItem}
          onMarkAllRead={handleMarkAll}
          onClose={() => setOpen(false)}
        />
      )}
    </div>
  );
};

export default NotificationBell;
