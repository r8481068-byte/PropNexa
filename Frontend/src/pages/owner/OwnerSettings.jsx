import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  User,
  Camera,
  Trash2,
  Save,
  Lock,
  Bell,
  ShieldAlert,
  HelpCircle,
  LogOut,
  CheckCircle2,
  AlertCircle,
  Landmark,
  FileBadge2,
  Globe,
  Phone,
  Clock,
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

const NOTIF_ITEMS = [
  { key: "inquiry", label: "Inquiry Alerts", desc: "When a buyer sends an inquiry on your listing." },
  { key: "chat", label: "Chat Messages", desc: "Real-time notifications for buyer conversations." },
  { key: "propertyApproval", label: "Property Approvals", desc: "When Admin approves your listing." },
  { key: "propertyRejection", label: "Property Rejections", desc: "When Admin rejects a listing with feedback." },
  { key: "appointments", label: "Visit Appointments", desc: "New booking requests, reschedules, and cancellations." },
  { key: "adminUpdates", label: "Admin Updates", desc: "Moderation alerts and platform notices." },
];

const FAQS = [
  {
    q: "How long does Admin property approval take?",
    a: "Every new property and every edit to an already-approved property enters Pending Review so PropNexa Admins can verify listing quality before buyers see it.",
  },
  {
    q: "How many photos and videos can I upload?",
    a: "Up to 20 photos (max 5 MB each: JPG, PNG, WEBP, AVIF) and up to 2 videos (max 50 MB each: MP4, WEBM, MOV) per listing.",
  },
  {
    q: "Are my map coordinates required?",
    a: "No. Coordinates are optional and PropNexa never inserts placeholder coordinates.",
  },
];

const getInitials = (name = "") => {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "O";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

const OwnerSettings = () => {
  const { user, updateUser, logout } = useAuth();
  const navigate = useNavigate();
  const photoInputRef = useRef(null);

  // Personal Info (synced smoothly when user context changes)
  const [profile, setProfile] = useState({
    name: user?.name || "",
    phone: user?.phone || "",
    address: user?.address || "",
  });
  const [savingProfile, setSavingProfile] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  // Change Password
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

  // Feedback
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
        // Leave defaults silently if unavailable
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
      showMsg("success", "Personal information updated successfully.");
    } catch (err) {
      showMsg("error", err.response?.data?.message || "Failed to update profile.");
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
      showMsg("success", "Profile photo updated successfully.");
    } catch (err) {
      showMsg("error", err.response?.data?.message || "Failed to upload profile photo.");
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
      showMsg("error", err.response?.data?.message || "Failed to remove profile photo.");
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
      showMsg("error", err.response?.data?.message || "Failed to change password.");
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
      showMsg("error", err.response?.data?.message || "Failed to save notification preferences.");
    } finally {
      setSavingNotifs(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate("/login");
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="border-b border-[#E9E5DE] pb-5">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#B59A70]">
          Account &amp; Preferences
        </p>
        <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-[#252525]">
          Owner Settings
        </h1>
        <p className="mt-1 text-sm text-[#777777]">
          Manage your personal details, profile photo, password, and notification preferences.
        </p>
      </div>

      {banner.text && (
        <div
          className={`mt-5 flex items-center gap-2.5 rounded-xl border px-4 py-3 text-sm ${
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

      <div className="mt-6 space-y-6">
        {/* 1. Profile Photo & Account Info */}
        <section className="rounded-2xl border border-[#E9E5DE] bg-[#FFFFFF] p-6">
          <div className="flex items-center gap-2 border-b border-[#E9E5DE] pb-3.5">
            <User size={18} className="text-[#B59A70]" />
            <h2 className="font-display text-xl font-bold text-[#252525]">
              Profile Photo &amp; Personal Info
            </h2>
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-5">
            {user?.profileImage?.url ? (
              <img
                src={user.profileImage.url}
                alt={user?.name || "Owner profile"}
                className="h-20 w-20 rounded-full border border-[#E9E5DE] object-cover"
              />
            ) : (
              <div className="flex h-20 w-20 items-center justify-center rounded-full border border-[#E9E5DE] bg-[#F2EEE6] font-display text-xl font-bold text-[#252525]">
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
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#E9E5DE] px-3.5 py-2 text-xs font-semibold text-rose-700 hover:border-rose-300 hover:bg-rose-50 disabled:opacity-50"
                  >
                    <Trash2 size={14} />
                    Remove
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
                JPG, PNG, WEBP, or AVIF · Max 5 MB · Stored securely via Cloudinary.
              </p>
            </div>
          </div>

          <form onSubmit={handleSaveProfile} className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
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
                onChange={(e) => setProfile((p) => ({ ...p, name: e.target.value }))}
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
                onChange={(e) => setProfile((p) => ({ ...p, phone: e.target.value }))}
                placeholder="e.g., +91 9876543210"
                className="w-full rounded-xl border border-[#E9E5DE] px-4 py-2.5 text-sm focus:border-[#B59A70] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#777777]">
                Account Role / Status
              </label>
              <div className="flex items-center gap-2 rounded-xl border border-[#E9E5DE] bg-[#F7F5F0] px-4 py-2.5 text-sm text-[#252525]">
                <span className="capitalize font-semibold">{user?.role || "owner"}</span>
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
                onChange={(e) => setProfile((p) => ({ ...p, address: e.target.value }))}
                placeholder="Your contact or office address"
                className="w-full rounded-xl border border-[#E9E5DE] px-4 py-2.5 text-sm focus:border-[#B59A70] focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2 flex justify-end pt-2">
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

        {/* 2. Change Password */}
        <section className="rounded-2xl border border-[#E9E5DE] bg-[#FFFFFF] p-6">
          <div className="flex items-center gap-2 border-b border-[#E9E5DE] pb-3.5">
            <Lock size={18} className="text-[#B59A70]" />
            <h2 className="font-display text-xl font-bold text-[#252525]">
              Change Password
            </h2>
          </div>

          <form onSubmit={handleChangePassword} className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#777777]">
                Current Password
              </label>
              <input
                type="password"
                required
                value={pwForm.currentPassword}
                onChange={(e) => setPwForm((p) => ({ ...p, currentPassword: e.target.value }))}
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
                onChange={(e) => setPwForm((p) => ({ ...p, newPassword: e.target.value }))}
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
                onChange={(e) => setPwForm((p) => ({ ...p, confirmPassword: e.target.value }))}
                className="w-full rounded-xl border border-[#E9E5DE] px-4 py-2.5 text-sm focus:border-[#B59A70] focus:outline-none"
              />
            </div>
            <div className="sm:col-span-3 flex justify-end pt-1">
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

        {/* 3. Notification Preferences (reuses existing backend API) */}
        <section className="rounded-2xl border border-[#E9E5DE] bg-[#FFFFFF] p-6">
          <div className="flex items-center gap-2 border-b border-[#E9E5DE] pb-3.5">
            <Bell size={18} className="text-[#B59A70]" />
            <h2 className="font-display text-xl font-bold text-[#252525]">
              Notification Preferences
            </h2>
          </div>

          {notifLoading ? (
            <div className="mt-4 space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-12 animate-pulse rounded-xl bg-[#F7F5F0]" />
              ))}
            </div>
          ) : (
            <div className="mt-3 divide-y divide-[#E9E5DE]">
              {NOTIF_ITEMS.map(({ key, label, desc }) => {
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
              {savingNotifs ? "Saving..." : "Save Alert Preferences"}
            </button>
          </div>
        </section>

        {/* 4. Clearly Labelled Future Features (No Fake Forms or Insecure Storage) */}
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {[
            {
              title: "KYC Verification",
              icon: FileBadge2,
              text: "Government ID upload and Admin verification workflow will be introduced in a future update.",
            },
            {
              title: "Bank & Payout Details",
              icon: Landmark,
              text: "Encrypted payout bank storage is intentionally unavailable until payment processing is integrated.",
            },
            {
              title: "Privacy Controls",
              icon: ShieldAlert,
              text: "Fine-grained contact visibility controls are planned for an upcoming release. Your email and phone are never exposed publicly on listing cards.",
            },
            {
              title: "Language Preferences",
              icon: Globe,
              text: "PropNexa currently operates in English (India). Multi-language support is planned for a future release.",
            },
          ].map(({ title, icon: Icon, text }) => (
            <div
              key={title}
              className="rounded-2xl border border-[#E9E5DE] bg-[#F7F5F0] p-5"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Icon size={17} className="text-[#B59A70]" />
                  <h3 className="text-sm font-bold text-[#252525]">{title}</h3>
                </div>
                <span className="inline-flex items-center gap-1 rounded-full border border-[#E9E5DE] bg-[#FFFFFF] px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#777777]">
                  <Clock size={10} /> Coming Soon
                </span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-[#777777]">{text}</p>
            </div>
          ))}
        </section>

        {/* 5. Help & Support */}
        <section className="rounded-2xl border border-[#E9E5DE] bg-[#FFFFFF] p-6">
          <div className="flex items-center gap-2 border-b border-[#E9E5DE] pb-3.5">
            <HelpCircle size={18} className="text-[#B59A70]" />
            <h2 className="font-display text-xl font-bold text-[#252525]">
              Help &amp; Support
            </h2>
          </div>

          <div className="mt-4 space-y-3">
            {FAQS.map((item) => (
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

        {/* 6. Account Session & Logout */}
        <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#E9E5DE] bg-[#F7F5F0] p-6">
          <div>
            <h2 className="text-sm font-bold text-[#252525]">Account Session</h2>
            <p className="mt-0.5 text-xs text-[#777777]">
              Sign out cleanly from your Owner session on this device. Account deletion requests are handled via Support to protect active listings and inquiries.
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
    </div>
  );
};

export default OwnerSettings;
