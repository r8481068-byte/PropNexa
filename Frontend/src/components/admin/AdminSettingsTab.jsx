import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  User,
  Camera,
  Trash2,
  Save,
  Lock,
  Bell,
  Mail,
  ShieldCheck,
  ShieldAlert,
  HelpCircle,
  LogOut,
  CheckCircle2,
  AlertCircle,
  Clock,
  Image as ImageIcon,
  RotateCcw,
  Phone,
  LockKeyhole,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import {
  updateUserProfile,
  uploadProfilePhoto,
  removeProfilePhoto,
  changeUserPassword,
} from "../../services/userService";
import {
  getNotificationPreferences,
  updateNotificationPreferences,
} from "../../services/notificationService";
import {
  ADMIN_BANNER_ALLOWED_TYPES,
  ADMIN_BANNER_MAX_BYTES,
  getDefaultAdminBanner,
  isCustomAdminBannerSaved,
  resetAdminBannerLocal,
  saveAdminBannerLocal,
} from "../../utils/adminBannerStorage";

const ADMIN_NOTIF_ITEMS = [
  {
    key: "propertyApproval",
    label: "Pending Property Approvals",
    desc: "Alerts related to listing approval workflows.",
  },
  {
    key: "propertyRejection",
    label: "Property Rejections",
    desc: "Alerts related to rejected property moderation events.",
  },
  {
    key: "inquiry",
    label: "New Inquiries",
    desc: "Platform inquiry alerts and status updates.",
  },
  {
    key: "adminUpdates",
    label: "Admin & Moderation Alerts",
    desc: "Reports, moderation notices, and platform updates.",
  },
  {
    key: "chat",
    label: "Chat Alerts",
    desc: "In-app notifications for chat messages.",
  },
  {
    key: "appointments",
    label: "Visit Appointment Updates",
    desc: "Updates related to scheduled property visits.",
  },
];

const ADMIN_FAQS = [
  {
    q: "How do I approve or reject a pending property?",
    a: "Open the Properties tab in the Admin sidebar, filter by Pending, inspect the listing details, and use Approve or Reject (with a required reason). Changes propagate immediately to Buyers and Owners.",
  },
  {
    q: "Why does the Dashboard Banner say browser-local only?",
    a: "The current backend does not yet include a global site-settings storage endpoint. Custom banners save safely inside your browser for preview and local use without faking server-side persistence.",
  },
  {
    q: "Can an Admin account be deleted from Settings?",
    a: "No. Account deletion is intentionally disabled for Admin accounts to protect audit logs and moderation integrity.",
  },
];

const getInitials = (name = "") => {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "A";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

const AdminSettingsTab = ({ bannerUrl, onBannerChange }) => {
  const { user, updateUser, logout } = useAuth();
  const navigate = useNavigate();
  const photoInputRef = useRef(null);
  const bannerInputRef = useRef(null);

  // Profile
  const [profile, setProfile] = useState({
    name: user?.name || "",
    phone: user?.phone || "",
    address: user?.address || "",
  });
  const [savingProfile, setSavingProfile] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  // Password
  const [pwForm, setPwForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [savingPassword, setSavingPassword] = useState(false);

  // Notifications
  const [notifPrefs, setNotifPrefs] = useState({
    inquiry: true,
    chat: true,
    propertyApproval: true,
    propertyRejection: true,
    adminUpdates: true,
    appointments: true,
  });
  const [notifLoading, setNotifLoading] = useState(true);
  const [savingNotifs, setSavingNotifs] = useState(false);

  // Banner preview state
  const [pendingBannerDataUrl, setPendingBannerDataUrl] = useState("");
  const [hasCustomBanner, setHasCustomBanner] = useState(() =>
    isCustomAdminBannerSaved()
  );

  // Feedback banner
  const [banner, setBanner] = useState({ type: "", text: "" });

  useEffect(() => {
    let active = true;
    const loadNotifs = async () => {
      try {
        const data = await getNotificationPreferences();
        if (!active) return;
        const p = data.preferences || {};
        setNotifPrefs({
          inquiry: p.inquiry !== false,
          chat: p.chat !== false,
          propertyApproval: p.propertyApproval !== false,
          propertyRejection: p.propertyRejection !== false,
          adminUpdates: p.adminUpdates !== false,
          appointments: p.appointments !== false,
        });
      } catch {
        // Leave safe defaults
      } finally {
        if (active) setNotifLoading(false);
      }
    };
    loadNotifs();
    return () => {
      active = false;
    };
  }, []);

  const showMsg = (type, text) => {
    setBanner({ type, text });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    setBanner({ type: "", text: "" });
    try {
      const data = await updateUserProfile({
        name: profile.name.trim(),
        phone: profile.phone.trim(),
        address: profile.address.trim(),
      });
      if (data.user) updateUser(data.user);
      showMsg("success", "Admin profile updated successfully.");
    } catch (err) {
      showMsg(
        "error",
        err.response?.data?.message || "Failed to update profile."
      );
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePhotoUpload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      showMsg("error", "Profile photo must be 5 MB or smaller.");
      return;
    }

    setUploadingPhoto(true);
    setBanner({ type: "", text: "" });
    try {
      const data = await uploadProfilePhoto(file);
      if (data.user) updateUser(data.user);
      showMsg("success", "Admin profile photo updated successfully.");
    } catch (err) {
      showMsg(
        "error",
        err.response?.data?.message || "Failed to upload profile photo."
      );
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleRemovePhoto = async () => {
    setUploadingPhoto(true);
    setBanner({ type: "", text: "" });
    try {
      const data = await removeProfilePhoto();
      if (data.user) updateUser(data.user);
      showMsg("success", "Profile photo removed.");
    } catch (err) {
      showMsg(
        "error",
        err.response?.data?.message || "Failed to remove profile photo."
      );
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (pwForm.newPassword.length < 8) {
      showMsg("error", "New password must be at least 8 characters long.");
      return;
    }
    if (pwForm.newPassword !== pwForm.confirmPassword) {
      showMsg("error", "New password and confirmation do not match.");
      return;
    }

    setSavingPassword(true);
    setBanner({ type: "", text: "" });
    try {
      await changeUserPassword(pwForm);
      setPwForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
      showMsg("success", "Password updated successfully.");
    } catch (err) {
      showMsg(
        "error",
        err.response?.data?.message || "Failed to change password."
      );
    } finally {
      setSavingPassword(false);
    }
  };

  const handleSaveNotifs = async () => {
    setSavingNotifs(true);
    setBanner({ type: "", text: "" });
    try {
      const data = await updateNotificationPreferences(notifPrefs);
      const p = data.preferences || notifPrefs;
      setNotifPrefs({
        inquiry: p.inquiry !== false,
        chat: p.chat !== false,
        propertyApproval: p.propertyApproval !== false,
        propertyRejection: p.propertyRejection !== false,
        adminUpdates: p.adminUpdates !== false,
        appointments: p.appointments !== false,
      });
      showMsg("success", "Notification preferences saved.");
    } catch (err) {
      showMsg(
        "error",
        err.response?.data?.message ||
          "Failed to save notification preferences."
      );
    } finally {
      setSavingNotifs(false);
    }
  };

  // Banner handlers (honest browser-local storage until backend supports global appearance API)
  const handleBannerSelect = (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    if (!ADMIN_BANNER_ALLOWED_TYPES.includes(file.type)) {
      showMsg("error", "Banner image must be JPG, PNG, WEBP, or AVIF.");
      return;
    }
    if (file.size > ADMIN_BANNER_MAX_BYTES) {
      showMsg("error", "Banner image must be 5 MB or smaller.");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setPendingBannerDataUrl(reader.result);
        setBanner({ type: "", text: "" });
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveBanner = () => {
    if (!pendingBannerDataUrl) return;
    const result = saveAdminBannerLocal(pendingBannerDataUrl);
    if (!result.ok) {
      showMsg("error", result.error);
      return;
    }
    onBannerChange?.(pendingBannerDataUrl);
    setPendingBannerDataUrl("");
    setHasCustomBanner(true);
    showMsg(
      "success",
      "Dashboard banner saved locally in this browser. Server-side persistence across devices is not yet supported by the backend."
    );
  };

  const handleRestoreDefaultBanner = () => {
    const def = resetAdminBannerLocal();
    setPendingBannerDataUrl("");
    setHasCustomBanner(false);
    onBannerChange?.(def);
    showMsg("success", "Default luxury real estate banner restored.");
  };

  const handleLogout = async () => {
    await logout();
    navigate("/login");
  };

  const displayBannerPreview =
    pendingBannerDataUrl || bannerUrl || getDefaultAdminBanner();

  return (
    <div className="mx-auto max-w-4xl space-y-6 pb-8">
      <div>
        <h2 className="font-display text-2xl font-bold text-[#252525]">
          Admin Settings
        </h2>
        <p className="text-xs text-[#777777]">
          Manage your profile, password, notification alerts, security overview, and dashboard banner.
        </p>
      </div>

      {banner.text && (
        <div
          className={`flex items-center gap-2.5 rounded-xl border px-4 py-3 text-sm ${
            banner.type === "error"
              ? "border-rose-200 bg-rose-50 text-rose-800"
              : "border-emerald-200 bg-emerald-50 text-emerald-800"
          }`}
        >
          {banner.type === "error" ? (
            <AlertCircle size={16} className="shrink-0" />
          ) : (
            <CheckCircle2 size={16} className="shrink-0" />
          )}
          <span>{banner.text}</span>
        </div>
      )}

      {/* A, B, D. Admin Profile, Personal Info & Profile Photo */}
      <section className="rounded-2xl border border-[#E9E5DE] bg-[#FFFFFF] p-6">
        <div className="flex items-center gap-2 border-b border-[#E9E5DE] pb-3.5">
          <User size={18} className="text-[#B59A70]" />
          <h3 className="font-display text-xl font-bold text-[#252525]">
            Admin Profile &amp; Personal Information
          </h3>
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-5">
          {user?.profileImage?.url ? (
            <img
              src={user.profileImage.url}
              alt={user?.name || "Admin"}
              className="h-20 w-20 rounded-full border border-[#E9E5DE] object-cover"
            />
          ) : (
            <div className="flex h-20 w-20 items-center justify-center rounded-full border border-[#E9E5DE] bg-[#252525] font-display text-xl font-bold text-[#B59A70]">
              {getInitials(user?.name)}
            </div>
          )}

          <div className="space-y-2">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={uploadingPhoto}
                onClick={() => photoInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#252525] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#B59A70] disabled:opacity-50"
              >
                <Camera size={14} />
                {uploadingPhoto ? "Uploading..." : "Upload / Change Photo"}
              </button>
              {user?.profileImage?.url && (
                <button
                  type="button"
                  disabled={uploadingPhoto}
                  onClick={handleRemovePhoto}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#E9E5DE] px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                >
                  <Trash2 size={14} /> Remove
                </button>
              )}
              <input
                ref={photoInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/avif"
                className="hidden"
                onChange={handlePhotoUpload}
              />
            </div>
            <p className="text-[11px] text-[#777777]">
              JPG, PNG, WEBP or AVIF · Max 5 MB
            </p>
          </div>
        </div>

        <form
          onSubmit={handleSaveProfile}
          className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2"
        >
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#777777]">
              Full Name
            </label>
            <input
              type="text"
              required
              minLength={2}
              maxLength={50}
              value={profile.name}
              onChange={(e) =>
                setProfile((p) => ({ ...p, name: e.target.value }))
              }
              className="w-full rounded-xl border border-[#E9E5DE] px-4 py-2.5 text-sm focus:border-[#B59A70] focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#777777]">
              Email (Read-Only)
            </label>
            <input
              type="email"
              readOnly
              value={user?.email || ""}
              className="w-full cursor-not-allowed rounded-xl border border-[#E9E5DE] bg-[#F7F5F0] px-4 py-2.5 text-sm text-[#777777]"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#777777]">
              Phone Number
            </label>
            <input
              type="text"
              maxLength={25}
              value={profile.phone}
              onChange={(e) =>
                setProfile((p) => ({ ...p, phone: e.target.value }))
              }
              className="w-full rounded-xl border border-[#E9E5DE] px-4 py-2.5 text-sm focus:border-[#B59A70] focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#777777]">
              Account Role &amp; Status
            </label>
            <div className="flex items-center gap-2 rounded-xl border border-[#E9E5DE] bg-[#F7F5F0] px-4 py-2.5 text-sm text-[#252525]">
              <span className="font-semibold capitalize">{user?.role || "admin"}</span>
              <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                {user?.isVerified ? "Verified" : "Active"}
              </span>
            </div>
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#777777]">
              Address
            </label>
            <input
              type="text"
              maxLength={300}
              value={profile.address}
              onChange={(e) =>
                setProfile((p) => ({ ...p, address: e.target.value }))
              }
              className="w-full rounded-xl border border-[#E9E5DE] px-4 py-2.5 text-sm focus:border-[#B59A70] focus:outline-none"
            />
          </div>
          <div className="flex justify-end sm:col-span-2">
            <button
              type="submit"
              disabled={savingProfile}
              className="inline-flex items-center gap-2 rounded-xl bg-[#252525] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#B59A70] disabled:opacity-50"
            >
              <Save size={15} />
              {savingProfile ? "Saving..." : "Save Profile"}
            </button>
          </div>
        </form>
      </section>

      {/* J. Dashboard Appearance / Banner Settings */}
      <section className="rounded-2xl border border-[#E9E5DE] bg-[#FFFFFF] p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E9E5DE] pb-3.5">
          <div className="flex items-center gap-2">
            <ImageIcon size={18} className="text-[#B59A70]" />
            <h3 className="font-display text-xl font-bold text-[#252525]">
              Dashboard Appearance / Banner Settings
            </h3>
          </div>
          <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-amber-800">
            Browser-Local Only
          </span>
        </div>

        <p className="mt-3 text-xs leading-relaxed text-[#777777]">
          Preview and customize your Admin Dashboard welcome banner using a local image (JPG, PNG, WEBP, AVIF · max 5 MB). Note: server-side banner persistence across devices is not yet supported by the backend, so changes are saved locally in this browser.
        </p>

        <div className="relative mt-4 h-44 overflow-hidden rounded-2xl border border-[#E9E5DE] bg-[#252525]">
          <img
            src={displayBannerPreview}
            alt="Dashboard banner preview"
            className="h-full w-full object-cover opacity-70"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#252525]/85 via-[#252525]/45 to-transparent" />
          <div className="absolute inset-y-0 left-5 flex flex-col justify-center">
            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#B59A70]">
              {pendingBannerDataUrl ? "Unsaved Preview" : hasCustomBanner ? "Custom Local Banner" : "Default Banner"}
            </p>
            <p className="font-display text-2xl font-bold text-white">
              Welcome, Admin!
            </p>
            <p className="text-xs text-white/80">
              Manage your platform efficiently with powerful insights.
            </p>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => bannerInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E9E5DE] bg-[#F7F5F0] px-4 py-2 text-xs font-semibold text-[#252525] transition hover:border-[#B59A70]"
          >
            <Camera size={14} className="text-[#B59A70]" />
            {pendingBannerDataUrl ? "Change Selected Banner" : "Upload New Banner"}
          </button>

          {pendingBannerDataUrl && (
            <button
              type="button"
              onClick={handleSaveBanner}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#B59A70] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#252525]"
            >
              <Save size={14} /> Save Banner
            </button>
          )}

          {(hasCustomBanner || pendingBannerDataUrl) && (
            <button
              type="button"
              onClick={handleRestoreDefaultBanner}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E9E5DE] px-4 py-2 text-xs font-semibold text-[#777777] hover:border-[#B59A70] hover:text-[#252525]"
            >
              <RotateCcw size={14} /> Restore Default Banner
            </button>
          )}

          <input
            ref={bannerInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/avif"
            className="hidden"
            onChange={handleBannerSelect}
          />
        </div>
      </section>

      {/* C. Change Password */}
      <section className="rounded-2xl border border-[#E9E5DE] bg-[#FFFFFF] p-6">
        <div className="flex items-center gap-2 border-b border-[#E9E5DE] pb-3.5">
          <Lock size={18} className="text-[#B59A70]" />
          <h3 className="font-display text-xl font-bold text-[#252525]">
            Change Password
          </h3>
        </div>

        <form
          onSubmit={handleChangePassword}
          className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3"
        >
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#777777]">
              Current Password
            </label>
            <input
              type="password"
              required
              value={pwForm.currentPassword}
              onChange={(e) =>
                setPwForm((p) => ({ ...p, currentPassword: e.target.value }))
              }
              className="w-full rounded-xl border border-[#E9E5DE] px-4 py-2.5 text-sm focus:border-[#B59A70] focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#777777]">
              New Password
            </label>
            <input
              type="password"
              required
              minLength={8}
              value={pwForm.newPassword}
              onChange={(e) =>
                setPwForm((p) => ({ ...p, newPassword: e.target.value }))
              }
              className="w-full rounded-xl border border-[#E9E5DE] px-4 py-2.5 text-sm focus:border-[#B59A70] focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#777777]">
              Confirm Password
            </label>
            <input
              type="password"
              required
              minLength={8}
              value={pwForm.confirmPassword}
              onChange={(e) =>
                setPwForm((p) => ({ ...p, confirmPassword: e.target.value }))
              }
              className="w-full rounded-xl border border-[#E9E5DE] px-4 py-2.5 text-sm focus:border-[#B59A70] focus:outline-none"
            />
          </div>
          <div className="flex justify-end sm:col-span-3">
            <button
              type="submit"
              disabled={savingPassword}
              className="inline-flex items-center gap-2 rounded-xl bg-[#252525] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#B59A70] disabled:opacity-50"
            >
              <Lock size={15} />
              {savingPassword ? "Updating..." : "Update Password"}
            </button>
          </div>
        </form>
      </section>

      {/* F. Notification Preferences */}
      <section className="rounded-2xl border border-[#E9E5DE] bg-[#FFFFFF] p-6">
        <div className="flex items-center gap-2 border-b border-[#E9E5DE] pb-3.5">
          <Bell size={18} className="text-[#B59A70]" />
          <h3 className="font-display text-xl font-bold text-[#252525]">
            Notification Preferences
          </h3>
        </div>

        {notifLoading ? (
          <div className="mt-4 space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-12 animate-pulse rounded-xl bg-[#F7F5F0]" />
            ))}
          </div>
        ) : (
          <div className="mt-3 divide-y divide-[#E9E5DE]">
            {ADMIN_NOTIF_ITEMS.map(({ key, label, desc }) => {
              const enabled = Boolean(notifPrefs[key]);
              return (
                <div
                  key={key}
                  className="flex items-center justify-between gap-4 py-3.5"
                >
                  <div>
                    <p className="text-sm font-semibold text-[#252525]">{label}</p>
                    <p className="text-xs text-[#777777]">{desc}</p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={enabled}
                    aria-label={label}
                    onClick={() =>
                      setNotifPrefs((prev) => ({ ...prev, [key]: !prev[key] }))
                    }
                    className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition ${
                      enabled ? "bg-[#B59A70]" : "bg-[#E9E5DE]"
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-2xs transition ${
                        enabled ? "translate-x-6" : "translate-x-1"
                      }`}
                    />
                  </button>
                </div>
              );
            })}
          </div>
        )}

        <div className="mt-4 flex justify-end">
          <button
            type="button"
            disabled={notifLoading || savingNotifs}
            onClick={handleSaveNotifs}
            className="inline-flex items-center gap-2 rounded-xl bg-[#252525] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#B59A70] disabled:opacity-50"
          >
            <Save size={15} />
            {savingNotifs ? "Saving..." : "Save Notification Preferences"}
          </button>
        </div>
      </section>

      {/* E, H, I. Coming Soon Sections (no fake toggles) */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {[
          {
            title: "Email Preferences",
            icon: Mail,
            text: "Account security, platform, and moderation email preferences will be configurable once SMTP delivery is connected.",
          },
          {
            title: "Two-Factor Authentication",
            icon: LockKeyhole,
            text: "2FA is not currently implemented in the authentication backend. Rely on a strong unique password in the meantime.",
          },
          {
            title: "Privacy Settings",
            icon: ShieldAlert,
            text: "Admin contact details are never exposed publicly. Additional privacy controls are planned for a future release.",
          },
        ].map(({ title, icon: Icon, text }) => (
          <div
            key={title}
            className="rounded-2xl border border-[#E9E5DE] bg-[#F7F5F0] p-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Icon size={16} className="text-[#B59A70]" />
                <h4 className="text-sm font-bold text-[#252525]">{title}</h4>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full border border-[#E9E5DE] bg-[#FFFFFF] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#777777]">
                <Clock size={10} /> Coming Soon
              </span>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-[#777777]">{text}</p>
          </div>
        ))}
      </section>

      {/* G. Security & Login Sessions */}
      <section className="rounded-2xl border border-[#E9E5DE] bg-[#FFFFFF] p-6">
        <div className="flex items-center gap-2 border-b border-[#E9E5DE] pb-3.5">
          <ShieldCheck size={18} className="text-[#B59A70]" />
          <h3 className="font-display text-xl font-bold text-[#252525]">
            Security &amp; Login Session
          </h3>
        </div>
        <div className="mt-4 grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
          <div className="rounded-xl bg-[#F7F5F0] p-3.5">
            <p className="text-[#777777]">Active Session Role</p>
            <p className="mt-1 font-semibold capitalize text-[#252525]">
              {user?.role || "admin"} (Protected by JWT + RBAC)
            </p>
          </div>
          <div className="rounded-xl bg-[#F7F5F0] p-3.5">
            <p className="text-[#777777]">Credential Safety</p>
            <p className="mt-1 font-semibold text-[#252525]">
              Tokens and passwords are never displayed in the UI.
            </p>
          </div>
        </div>
      </section>

      {/* K. Help & Support */}
      <section className="rounded-2xl border border-[#E9E5DE] bg-[#FFFFFF] p-6">
        <div className="flex items-center gap-2 border-b border-[#E9E5DE] pb-3.5">
          <HelpCircle size={18} className="text-[#B59A70]" />
          <h3 className="font-display text-xl font-bold text-[#252525]">
            Help &amp; Support
          </h3>
        </div>
        <div className="mt-4 space-y-3">
          {ADMIN_FAQS.map((item) => (
            <div
              key={item.q}
              className="rounded-xl border border-[#E9E5DE] bg-[#F7F5F0]/60 p-4"
            >
              <p className="text-sm font-semibold text-[#252525]">{item.q}</p>
              <p className="mt-1 text-xs leading-relaxed text-[#777777]">
                {item.a}
              </p>
            </div>
          ))}
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E9E5DE] bg-[#F2EEE6] px-4 py-3 text-xs text-[#252525]">
          <span className="inline-flex items-center gap-2 font-semibold">
            <Phone size={14} className="text-[#B59A70]" />
            PropNexa Support Helpline: 8102718380
          </span>
          <span className="text-[#777777]">Mon–Sat · 9:30 AM – 6:30 PM IST</span>
        </div>
      </section>

      {/* L. Account Session (No account deletion per requirement) */}
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#E9E5DE] bg-[#F7F5F0] p-6">
        <div>
          <h3 className="text-sm font-bold text-[#252525]">Account Session</h3>
          <p className="mt-0.5 text-xs text-[#777777]">
            Securely sign out from your Admin session on this device.
          </p>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="inline-flex items-center gap-2 rounded-xl border border-rose-200 bg-[#FFFFFF] px-5 py-2.5 text-sm font-semibold text-rose-700 transition hover:bg-rose-50"
        >
          <LogOut size={16} />
          Logout
        </button>
      </section>
    </div>
  );
};

export default AdminSettingsTab;
