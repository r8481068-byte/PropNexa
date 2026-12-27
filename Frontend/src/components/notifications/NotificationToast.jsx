import { useNavigate } from "react-router-dom";
import { X } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useSocket } from "../../context/SocketContext";
import {
  getNotificationTargetPath,
  getNotificationVisual,
} from "./notificationUtils";

const NotificationToast = () => {
  const { user, isAuthenticated } = useAuth();
  const { recentNotification, dismissToast } = useSocket();
  const navigate = useNavigate();

  if (!isAuthenticated || !recentNotification) return null;

  const { Icon, bg } = getNotificationVisual(recentNotification.type);

  const handleClick = () => {
    const target = getNotificationTargetPath(recentNotification, user?.role);
    dismissToast();
    navigate(target);
  };

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 right-4 z-[60] w-[calc(100vw-2rem)] max-w-sm rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xl sm:bottom-6 sm:right-6"
    >
      <div className="flex items-start gap-3">
        <div
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${bg}`}
        >
          <Icon size={17} />
        </div>
        <button
          type="button"
          onClick={handleClick}
          className="min-w-0 flex-1 text-left"
        >
          <p className="truncate text-sm font-semibold text-slate-900">
            {recentNotification.title}
          </p>
          <p className="mt-0.5 line-clamp-2 text-xs text-slate-600">
            {recentNotification.message}
          </p>
        </button>
        <button
          type="button"
          onClick={dismissToast}
          aria-label="Dismiss notification"
          className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
        >
          <X size={15} />
        </button>
      </div>
    </div>
  );
};

export default NotificationToast;
