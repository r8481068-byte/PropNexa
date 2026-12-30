import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { io } from "socket.io-client";
import { useAuth } from "./AuthContext";
import { getUnreadNotificationCount } from "../services/notificationService";
import { getUnreadMessagesCount } from "../services/chatService";

const SocketContext = createContext(null);

const resolveSocketUrl = () => {
  const configured = import.meta.env.VITE_API_URL;
  if (configured && typeof configured === "string" && configured.trim()) {
    return configured.trim().replace(/\/api\/?$/i, "");
  }
  if (import.meta.env.PROD && typeof window !== "undefined") {
    console.warn(
      "VITE_API_URL is not configured for production build; falling back to current origin for Socket.IO."
    );
    return window.location.origin;
  }
  return "http://localhost:5000";
};

export const SocketProvider = ({ children }) => {
  const { isAuthenticated, accessToken, user } = useAuth();
  const currentUserId = user?._id || user?.id || null;
  const [socket, setSocket] = useState(null);
  const [connected, setConnected] = useState(false);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [unreadMessages, setUnreadMessages] = useState(0);
  const [onlineUserIds, setOnlineUserIds] = useState(() => new Set());
  const [recentNotification, setRecentNotification] = useState(null);
  const toastTimerRef = useRef(null);

  const refreshCounts = useCallback(async () => {
    if (!isAuthenticated || !accessToken) {
      setUnreadNotifications(0);
      setUnreadMessages(0);
      return;
    }

    try {
      const [notifRes, msgRes] = await Promise.allSettled([
        getUnreadNotificationCount(),
        getUnreadMessagesCount(),
      ]);
      if (notifRes.status === "fulfilled") {
        setUnreadNotifications(Number(notifRes.value?.unreadCount) || 0);
      }
      if (msgRes.status === "fulfilled") {
        setUnreadMessages(Number(msgRes.value?.unreadCount) || 0);
      }
    } catch {
      // Non-blocking count refresh failure
    }
  }, [isAuthenticated, accessToken]);

  useEffect(() => {
    if (!isAuthenticated || !accessToken || !currentUserId) {
      setSocket((prev) => {
        if (prev) prev.disconnect();
        return null;
      });
      setConnected(false);
      setUnreadNotifications(0);
      setUnreadMessages(0);
      setOnlineUserIds(new Set());
      setRecentNotification(null);
      return;
    }

    refreshCounts();

    const instance = io(resolveSocketUrl(), {
      auth: { token: accessToken },
      withCredentials: true,
      transports: ["websocket", "polling"],
      reconnection: true,
      reconnectionAttempts: 10,
      reconnectionDelay: 1500,
    });

    const handleConnect = () => {
      setConnected(true);
      refreshCounts();
    };

    const handleDisconnect = () => {
      setConnected(false);
    };

    const handlePresenceSnapshot = (payload) => {
      if (Array.isArray(payload?.onlineUserIds)) {
        setOnlineUserIds(new Set(payload.onlineUserIds.map(String)));
      }
    };

    const handleUserOnline = (payload) => {
      if (!payload?.userId) return;
      setOnlineUserIds((prev) => {
        const next = new Set(prev);
        next.add(String(payload.userId));
        return next;
      });
    };

    const handleUserOffline = (payload) => {
      if (!payload?.userId) return;
      setOnlineUserIds((prev) => {
        const next = new Set(prev);
        next.delete(String(payload.userId));
        return next;
      });
    };

    const handleNotificationNew = (payload) => {
      if (typeof payload?.unreadCount === "number") {
        setUnreadNotifications(payload.unreadCount);
      } else {
        setUnreadNotifications((prev) => prev + 1);
      }

      if (payload?.notification) {
        setRecentNotification(payload.notification);
        if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
        toastTimerRef.current = setTimeout(() => {
          setRecentNotification(null);
        }, 4500);
      }
    };

    const handleNotificationCount = (payload) => {
      if (typeof payload?.unreadCount === "number") {
        setUnreadNotifications(payload.unreadCount);
      }
    };

    const handleMessageNew = (payload) => {
      if (typeof payload?.totalUnreadMessages === "number") {
        setUnreadMessages(payload.totalUnreadMessages);
      }
    };

    const handleConversationUpdated = (payload) => {
      if (typeof payload?.totalUnreadMessages === "number") {
        setUnreadMessages(payload.totalUnreadMessages);
      }
    };

    instance.on("connect", handleConnect);
    instance.on("disconnect", handleDisconnect);
    instance.on("presence:snapshot", handlePresenceSnapshot);
    instance.on("user:online", handleUserOnline);
    instance.on("user:offline", handleUserOffline);
    instance.on("notification:new", handleNotificationNew);
    instance.on("notification:count", handleNotificationCount);
    instance.on("notification:read", handleNotificationCount);
    instance.on("notification:read-all", () => setUnreadNotifications(0));
    instance.on("message:new", handleMessageNew);
    instance.on("conversation:updated", handleConversationUpdated);

    setSocket(instance);

    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      instance.removeAllListeners();
      instance.disconnect();
      setSocket(null);
      setConnected(false);
    };
  }, [isAuthenticated, accessToken, currentUserId, refreshCounts]);

  const dismissToast = useCallback(() => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setRecentNotification(null);
  }, []);

  const isUserOnline = useCallback(
    (uid) => Boolean(uid && onlineUserIds.has(String(uid))),
    [onlineUserIds]
  );

  return (
    <SocketContext.Provider
      value={{
        socket,
        connected,
        unreadNotifications,
        setUnreadNotifications,
        unreadMessages,
        setUnreadMessages,
        onlineUserIds,
        isUserOnline,
        refreshCounts,
        recentNotification,
        dismissToast,
      }}
    >
      {children}
    </SocketContext.Provider>
  );
};

export const useSocket = () => {
  const ctx = useContext(SocketContext);
  if (!ctx) {
    throw new Error("useSocket must be used inside SocketProvider");
  }
  return ctx;
};

export default SocketContext;
