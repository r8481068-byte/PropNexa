import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeft,
  Bell,
  Save,
  AlertCircle,
  CheckCircle2,
  Mail,
  MessageSquare,
  ShieldCheck,
  XCircle,
  ShieldAlert,
  Calendar,
} from "lucide-react";
import {
  getNotificationPreferences,
  updateNotificationPreferences,
} from "../services/notificationService";

const PREF_ITEMS = [
  {
    key: "inquiry",
    label: "Inquiry Notifications",
    description:
      "Receive alerts when a buyer submits an inquiry or an owner updates your inquiry status.",
    Icon: Mail,
  },
  {
    key: "chat",
    label: "Chat Message Notifications",
    description:
      "Receive in-app and real-time notifications when someone sends you a chat message. Messages are always saved even if muted.",
    Icon: MessageSquare,
  },
  {
    key: "propertyApproval",
    label: "Property Approval Alerts",
    description:
      "Get notified as soon as an administrator approves one of your property listings.",
    Icon: ShieldCheck,
  },
  {
    key: "propertyRejection",
    label: "Property Rejection Alerts",
    description:
      "Get notified when an administrator rejects a listing along with the moderation reason.",
    Icon: XCircle,
  },
  {
    key: "adminUpdates",
    label: "Admin & Moderation Updates",
    description:
      "Receive alerts about listing removals and important administrative updates.",
    Icon: ShieldAlert,
  },
  {
    key: "appointments",
    label: "Property Visit & Appointment Alerts",
    description:
      "Receive real-time alerts for booking requests, confirmations, rejections, reschedules, cancellations, and visit reminders.",
    Icon: Calendar,
  },
];

const NotificationSettings = () => {
  const [prefs, setPrefs] = useState({
    inquiry: true,
    chat: true,
    propertyApproval: true,
    propertyRejection: true,
    adminUpdates: true,
    appointments: true,
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const data = await getNotificationPreferences();
        if (!active) return;
        const loaded = data.preferences || {};
        setPrefs({
          inquiry: loaded.inquiry !== false,
          chat: loaded.chat !== false,
          propertyApproval: loaded.propertyApproval !== false,
          propertyRejection: loaded.propertyRejection !== false,
          adminUpdates: loaded.adminUpdates !== false,
          appointments: loaded.appointments !== false,
        });
      } catch (err) {
        if (!active) return;
        setError(
          err.response?.data?.message ||
            "Unable to load notification preferences."
        );
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, []);

  const handleToggle = (key) => {
    setSuccess("");
    setError("");
    setPrefs((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleSave = async () => {
    setSaving(true);
    setError("");
    setSuccess("");
    try {
      const data = await updateNotificationPreferences(prefs);
      const updated = data.preferences || prefs;
      setPrefs({
        inquiry: updated.inquiry !== false,
        chat: updated.chat !== false,
        propertyApproval: updated.propertyApproval !== false,
        propertyRejection: updated.propertyRejection !== false,
        adminUpdates: updated.adminUpdates !== false,
        appointments: updated.appointments !== false,
      });
      setSuccess("Notification preferences saved successfully.");
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Failed to save notification preferences."
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 pb-16">
      <section className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 lg:px-8">
          <Link
            to="/notifications"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-700 hover:underline"
          >
            <ArrowLeft size={15} />
            Back to Notifications
          </Link>

          <div className="mt-4 flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
              <Bell size={20} />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                Notification Preferences
              </h1>
              <p className="text-sm text-slate-600">
                Choose which real-time and in-app alerts you want to receive.
              </p>
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-3xl px-4 pt-8 sm:px-6 lg:px-8">
        {error && (
          <div className="mb-5 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
            <AlertCircle size={16} className="shrink-0" />
            <span>{error}</span>
          </div>
        )}
        {success && (
          <div className="mb-5 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
            <CheckCircle2 size={16} className="shrink-0" />
            <span>{success}</span>
          </div>
        )}

        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          {loading ? (
            <div className="space-y-4 p-6">
              {[1, 2, 3, 4, 5].map((i) => (
                <div
                  key={i}
                  className="h-16 animate-pulse rounded-xl bg-slate-100"
                />
              ))}
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {PREF_ITEMS.map(({ key, label, description, Icon }) => {
                const enabled = Boolean(prefs[key]);
                return (
                  <div
                    key={key}
                    className="flex items-start justify-between gap-4 p-5 sm:items-center"
                  >
                    <div className="flex items-start gap-3.5">
                      <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
                        <Icon size={17} />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900">
                          {label}
                        </p>
                        <p className="mt-0.5 text-xs leading-relaxed text-slate-500">
                          {description}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      role="switch"
                      aria-checked={enabled}
                      aria-label={label}
                      onClick={() => handleToggle(key)}
                      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-blue-600 focus:ring-offset-2 ${
                        enabled ? "bg-blue-700" : "bg-slate-300"
                      }`}
                    >
                      <span
                        className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition-transform ${
                          enabled ? "translate-x-6" : "translate-x-1"
                        }`}
                      />
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-slate-50 px-5 py-4">
            <p className="text-xs text-slate-500">
              Muting a category never disables inquiries, messages, or
              moderation workflows.
            </p>
            <button
              type="button"
              disabled={loading || saving}
              onClick={handleSave}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-800 disabled:opacity-50"
            >
              <Save size={15} />
              {saving ? "Saving..." : "Save Preferences"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default NotificationSettings;
