import {
  Bell,
  Calendar,
  CheckCircle2,
  XCircle,
  MessageSquare,
  Mail,
  ShieldAlert,
} from "lucide-react";

export const CATEGORY_LABELS = {
  all: "All",
  appointments: "Appointments",
  inquiry: "Inquiries",
  chat: "Chat",
  propertyApproval: "Approvals",
  propertyRejection: "Rejections",
  adminUpdates: "Admin Updates",
};

export const getNotificationVisual = (type) => {
  switch (type) {
    case "property_approved":
      return {
        Icon: CheckCircle2,
        bg: "bg-emerald-50 text-emerald-700 border-emerald-200",
      };
    case "property_rejected":
      return {
        Icon: XCircle,
        bg: "bg-red-50 text-red-700 border-red-200",
      };
    case "property_removed":
      return {
        Icon: ShieldAlert,
        bg: "bg-amber-50 text-amber-800 border-amber-200",
      };
    case "chat_message":
      return {
        Icon: MessageSquare,
        bg: "bg-blue-50 text-blue-700 border-blue-200",
      };
    case "inquiry_new":
    case "inquiry_status":
      return {
        Icon: Mail,
        bg: "bg-indigo-50 text-indigo-700 border-indigo-200",
      };
    case "appointment_confirmed":
    case "appointment_reschedule_accepted":
    case "appointment_completed":
      return {
        Icon: Calendar,
        bg: "bg-emerald-50 text-emerald-700 border-emerald-200",
      };
    case "appointment_rejected":
    case "appointment_cancelled":
    case "appointment_no_show":
    case "appointment_reschedule_rejected":
      return {
        Icon: Calendar,
        bg: "bg-red-50 text-red-700 border-red-200",
      };
    case "appointment_requested":
    case "appointment_reschedule_requested":
    case "appointment_reschedule_proposed":
    case "appointment_reminder":
      return {
        Icon: Calendar,
        bg: "bg-blue-50 text-blue-700 border-blue-200",
      };
    default:
      return {
        Icon: Bell,
        bg: "bg-slate-100 text-slate-700 border-slate-200",
      };
  }
};

export const getNotificationTargetPath = (notification, role) => {
  if (!notification) return "/notifications";
  if (notification.relatedConversation) {
    const convId =
      typeof notification.relatedConversation === "object"
        ? notification.relatedConversation._id
        : notification.relatedConversation;
    if (convId) return `/chat/${convId}`;
  }
  if (notification.type === "chat_message") return "/chat";
  if (notification.category === "appointments") {
    if (role === "owner") return "/owner/appointments";
    if (role === "buyer") return "/my-appointments";
    return "/admin/dashboard";
  }
  if (notification.type === "inquiry_status" && role === "buyer") {
    return "/buyer/inquiries";
  }
  if (notification.type === "inquiry_new" && role === "owner") {
    return "/owner/dashboard";
  }
  if (notification.relatedProperty) {
    const propId =
      typeof notification.relatedProperty === "object"
        ? notification.relatedProperty._id
        : notification.relatedProperty;
    if (propId && notification.type === "property_approved") {
      return `/properties/${propId}`;
    }
  }
  return "/notifications";
};

export const formatRelativeTime = (dateValue) => {
  if (!dateValue) return "";
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) return "";
  const diffSec = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diffSec < 60) return "Just now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d ago`;
  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: diffDay > 365 ? "numeric" : undefined,
  });
};
