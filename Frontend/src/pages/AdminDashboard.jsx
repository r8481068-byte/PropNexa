import { lazy, Suspense, useState } from "react";
import {
  BarChart3,
  Building2,
  Calendar,
  ClipboardList,
  Flag,
  LayoutDashboard,
  Menu,
  MessageSquare,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";

const AdminOverviewTab = lazy(() => import("../components/admin/AdminOverviewTab"));
const AdminUsersTab = lazy(() => import("../components/admin/AdminUsersTab"));
const AdminPropertiesTab = lazy(() => import("../components/admin/AdminPropertiesTab"));
const AdminInquiriesTab = lazy(() => import("../components/admin/AdminInquiriesTab"));
const AdminAppointmentsTab = lazy(() => import("../components/admin/AdminAppointmentsTab"));
const AdminReportsTab = lazy(() => import("../components/admin/AdminReportsTab"));
const AdminAnalyticsTab = lazy(() => import("../components/admin/AdminAnalyticsTab"));
const AdminAuditLogsTab = lazy(() => import("../components/admin/AdminAuditLogsTab"));

const NAV_ITEMS = [
  { key: "overview", label: "Overview", icon: LayoutDashboard },
  { key: "users", label: "Users", icon: Users },
  { key: "properties", label: "Properties", icon: Building2 },
  { key: "inquiries", label: "Inquiries", icon: MessageSquare },
  { key: "appointments", label: "Appointments", icon: Calendar },
  { key: "reports", label: "Reports & Moderation", icon: Flag },
  { key: "analytics", label: "Analytics", icon: BarChart3 },
  { key: "audit-logs", label: "Audit Logs", icon: ClipboardList },
];

const AdminDashboard = () => {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState("overview");
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const selectTab = (key) => {
    setActiveTab(key);
    setSidebarOpen(false);
  };

  const renderContent = () => {
    if (activeTab === "overview") return <AdminOverviewTab onNavigateTab={selectTab} />;
    if (activeTab === "users") return <AdminUsersTab />;
    if (activeTab === "properties") return <AdminPropertiesTab />;
    if (activeTab === "inquiries") return <AdminInquiriesTab />;
    if (activeTab === "appointments") return <AdminAppointmentsTab />;
    if (activeTab === "reports") return <AdminReportsTab />;
    if (activeTab === "analytics") return <AdminAnalyticsTab />;
    return <AdminAuditLogsTab />;
  };

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Top Admin Header */}
      <div className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen((p) => !p)}
              aria-label={sidebarOpen ? "Close admin menu" : "Open admin menu"}
              className="inline-flex items-center justify-center rounded-xl border border-slate-200 p-2 text-slate-700 hover:bg-slate-100 lg:hidden"
            >
              {sidebarOpen ? <X size={18} /> : <Menu size={18} />}
            </button>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-700 text-white">
              <ShieldCheck size={20} />
            </div>
            <div>
              <h1 className="text-lg font-bold text-slate-900 sm:text-xl">
                Admin Console
              </h1>
              <p className="text-xs text-slate-500">
                Welcome, {user?.name || "Admin"} — PropNexa Platform Management
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Layout Shell */}
      <div className="mx-auto flex max-w-[1440px] gap-6 px-4 py-6 sm:px-6 lg:px-8">
        {/* Desktop Sidebar */}
        <aside className="hidden w-60 shrink-0 lg:block">
          <nav
            aria-label="Admin navigation"
            className="sticky top-24 space-y-1 rounded-2xl border border-slate-200 bg-white p-3 shadow-xs"
          >
            {NAV_ITEMS.map(({ key, label, icon: Icon }) => {
              const active = activeTab === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => selectTab(key)}
                  className={`flex w-full items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-left text-sm font-semibold transition ${
                    active
                      ? "bg-blue-700 text-white"
                      : "text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  <Icon size={17} />
                  <span className="truncate">{label}</span>
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Mobile / Tablet Drawer */}
        {sidebarOpen && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <div
              className="fixed inset-0 bg-slate-900/50"
              onClick={() => setSidebarOpen(false)}
            />
            <nav
              aria-label="Admin mobile navigation"
              className="fixed inset-y-0 left-0 z-10 w-64 space-y-1 bg-white p-4 shadow-2xl"
            >
              <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
                <span className="text-sm font-bold text-slate-900">
                  Admin Menu
                </span>
                <button
                  type="button"
                  onClick={() => setSidebarOpen(false)}
                  aria-label="Close admin menu"
                >
                  <X size={18} />
                </button>
              </div>
              {NAV_ITEMS.map(({ key, label, icon: Icon }) => {
                const active = activeTab === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => selectTab(key)}
                    className={`flex w-full items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-left text-sm font-semibold transition ${
                      active
                        ? "bg-blue-700 text-white"
                        : "text-slate-700 hover:bg-slate-100"
                    }`}
                  >
                    <Icon size={17} />
                    <span>{label}</span>
                  </button>
                );
              })}
            </nav>
          </div>
        )}

        {/* Active Module Content */}
        <main className="min-w-0 flex-1">
          <Suspense
            fallback={
              <div className="h-64 animate-pulse rounded-2xl border border-slate-200 bg-white" />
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
