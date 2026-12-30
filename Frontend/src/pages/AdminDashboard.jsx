import { lazy, Suspense, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  BarChart3,
  Building2,
  Calendar,
  ClipboardList,
  Flag,
  LayoutDashboard,
  Menu,
  MessageSquare,
  Scale,
  Search,
  Settings,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import PropNexaLogo from "../components/common/PropNexaLogo";
import { getSavedAdminBanner } from "../utils/adminBannerStorage";

const AdminOverviewTab = lazy(() => import("../components/admin/AdminOverviewTab"));
const AdminUsersTab = lazy(() => import("../components/admin/AdminUsersTab"));
const AdminPropertiesTab = lazy(() => import("../components/admin/AdminPropertiesTab"));
const AdminInquiriesTab = lazy(() => import("../components/admin/AdminInquiriesTab"));
const AdminAppointmentsTab = lazy(() => import("../components/admin/AdminAppointmentsTab"));
const AdminReportsTab = lazy(() => import("../components/admin/AdminReportsTab"));
const AdminAnalyticsTab = lazy(() => import("../components/admin/AdminAnalyticsTab"));
const AdminAuditLogsTab = lazy(() => import("../components/admin/AdminAuditLogsTab"));
const AdminSettingsTab = lazy(() => import("../components/admin/AdminSettingsTab"));

const NAV_ITEMS = [
  { key: "overview", label: "Dashboard", icon: LayoutDashboard },
  { key: "users", label: "Users", icon: Users },
  { key: "owners", label: "Owners", icon: UserCheck },
  { key: "properties", label: "Properties", icon: Building2 },
  { key: "compare", label: "Compare Properties", icon: Scale, to: "/compare" },
  { key: "inquiries", label: "Inquiries", icon: MessageSquare },
  { key: "appointments", label: "Appointments", icon: Calendar },
  { key: "reports", label: "Reports & Moderation", icon: Flag },
  { key: "analytics", label: "Analytics", icon: BarChart3 },
  { key: "audit-logs", label: "Audit Logs", icon: ClipboardList },
  { key: "settings", label: "Settings", icon: Settings },
];

const VALID_TABS = new Set(
  NAV_ITEMS.filter((item) => !item.to).map((item) => item.key)
);

const getInitials = (name = "") => {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "A";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

const AdminDashboard = () => {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = searchParams.get("tab");
  const [activeTab, setActiveTab] = useState(
    initialTab && VALID_TABS.has(initialTab) ? initialTab : "overview"
  );
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [bannerUrl, setBannerUrl] = useState(() => getSavedAdminBanner());

  const selectTab = (key) => {
    const next = VALID_TABS.has(key) ? key : "overview";
    setActiveTab(next);
    setSidebarOpen(false);
    const params = new URLSearchParams(searchParams);
    if (next === "overview") {
      params.delete("tab");
    } else {
      params.set("tab", next);
    }
    setSearchParams(params, { replace: true });
  };

  const renderContent = () => {
    if (activeTab === "overview") {
      return (
        <AdminOverviewTab
          onNavigateTab={selectTab}
          bannerUrl={bannerUrl}
        />
      );
    }
    if (activeTab === "users") return <AdminUsersTab key="buyers" variant="buyer" />;
    if (activeTab === "owners") return <AdminUsersTab key="owners" variant="owner" />;
    if (activeTab === "properties") return <AdminPropertiesTab />;
    if (activeTab === "inquiries") return <AdminInquiriesTab />;
    if (activeTab === "appointments") return <AdminAppointmentsTab />;
    if (activeTab === "reports") return <AdminReportsTab />;
    if (activeTab === "analytics") return <AdminAnalyticsTab />;
    if (activeTab === "settings") {
      return (
        <AdminSettingsTab
          bannerUrl={bannerUrl}
          onBannerChange={setBannerUrl}
        />
      );
    }
    return <AdminAuditLogsTab />;
  };

  const activeMeta = NAV_ITEMS.find((i) => i.key === activeTab) || NAV_ITEMS[0];

  const renderSidebarInner = (isMobile = false) => (
    <div className="flex h-full flex-col bg-[#252525] text-[#FFFFFF]">
      {/* Sidebar Brand */}
      <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
        <button
          type="button"
          onClick={() => selectTab("overview")}
          className="flex items-center text-left"
        >
          <PropNexaLogo
            tone="dark"
            markSize={36}
            subtitle="Admin Console"
            wordmarkClassName="text-lg"
          />
        </button>

        {isMobile && (
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close admin menu"
            className="rounded-lg p-1 text-white/70 hover:bg-white/10 hover:text-white"
          >
            <X size={18} />
          </button>
        )}
      </div>

      {/* Nav Items */}
      <nav
        aria-label={isMobile ? "Admin mobile navigation" : "Admin navigation"}
        className="flex-1 space-y-1 overflow-y-auto px-3 py-3"
      >
        {NAV_ITEMS.map(({ key, label, icon: Icon, to }) => {
          if (to) {
            return (
              <Link
                key={key}
                to={to}
                onClick={() => setSidebarOpen(false)}
                className="flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-left text-sm font-medium text-white/75 transition hover:bg-white/8 hover:text-white"
              >
                <Icon size={17} className="shrink-0" />
                <span className="truncate">{label}</span>
              </Link>
            );
          }
          const active = activeTab === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => selectTab(key)}
              className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-left text-sm font-medium transition ${
                active
                  ? "bg-[#B59A70] text-white shadow-sm"
                  : "text-white/75 hover:bg-white/8 hover:text-white"
              }`}
            >
              <Icon size={17} className="shrink-0" />
              <span className="truncate">{label}</span>
            </button>
          );
        })}

        {/* Property Search shortcut — opens existing public Explore Properties page at /properties */}
        <div className="pt-2">
          <Link
            to="/properties"
            onClick={() => setSidebarOpen(false)}
            className="flex w-full items-center gap-3 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2.5 text-left text-sm font-semibold text-white transition hover:border-[#B59A70] hover:text-[#B59A70]"
          >
            <Search size={16} className="shrink-0" />
            <span className="truncate">Property Search</span>
          </Link>
        </div>
      </nav>

      {/* Bottom Admin Identity (Logout removed from sidebar per specification) */}
      <div className="border-t border-white/10 px-4 py-3">
        <div className="flex items-center gap-2.5 p-1">
          {user?.profileImage?.url ? (
            <img
              src={user.profileImage.url}
              alt={user?.name || "Admin"}
              className="h-8 w-8 shrink-0 rounded-full border border-[#B59A70]/60 object-cover"
            />
          ) : (
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#B59A70] text-xs font-bold text-white">
              {getInitials(user?.name)}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold text-white">
              {user?.name || "Admin"}
            </p>
            <p className="text-[10px] uppercase tracking-wider text-white/55">
              Administrator
            </p>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-[calc(100vh-68px)] bg-[#F7F5F0]">
      {/* Desktop Sticky Charcoal Sidebar */}
      <aside className="hidden w-64 shrink-0 lg:block">
        <div className="sticky top-[68px] h-[calc(100vh-68px)]">
          {renderSidebarInner(false)}
        </div>
      </aside>

      {/* Mobile / Tablet Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="fixed inset-0 bg-[#252525]/60 backdrop-blur-xs"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="fixed inset-y-0 left-0 z-10 w-64 shadow-2xl">
            {renderSidebarInner(true)}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="min-w-0 flex-1">
        {/* Clean Admin Sub-Header (account/settings pill removed per specification) */}
        <div className="border-b border-[#E9E5DE] bg-[#FFFFFF] px-4 py-3 sm:px-6 lg:px-8">
          <div className="mx-auto flex max-w-[1400px] items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open admin menu"
              className="inline-flex shrink-0 items-center justify-center rounded-xl border border-[#E9E5DE] bg-[#F7F5F0] p-2 text-[#252525] hover:border-[#B59A70] lg:hidden"
            >
              <Menu size={18} />
            </button>
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#B59A70]">
                PropNexa Admin
              </p>
              <h1 className="truncate font-display text-lg font-bold text-[#252525] sm:text-xl">
                {activeMeta.label}
              </h1>
            </div>
          </div>
        </div>

        {/* Active Module Content */}
        <main className="mx-auto max-w-[1400px] px-4 py-6 sm:px-6 lg:px-8">
          <Suspense
            fallback={
              <div className="h-64 animate-pulse rounded-2xl border border-[#E9E5DE] bg-[#FFFFFF]" />
            }
          >
            {renderContent()}
          </Suspense>
        </main>
      </div>
    </div>
  );
};

export default AdminDashboard;
