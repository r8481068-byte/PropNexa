import { useEffect, useState } from "react";
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  Clock,
  Flag,
  MessageSquare,
  RefreshCw,
  ShieldAlert,
  TrendingUp,
  Users,
} from "lucide-react";
import {
  getAdminOverview,
  getAdminRecentActivities,
} from "../../services/adminService";
import { formatDate, formatPrice } from "../buyer/propertyFormatters";

const RANGES = [
  { key: "7d", label: "7 Days" },
  { key: "30d", label: "30 Days" },
  { key: "90d", label: "90 Days" },
  { key: "all", label: "All Time" },
];

const StatCard = ({ title, value, sub, icon: Icon, tone = "blue" }) => {
  const tones = {
    blue: "bg-blue-50 text-blue-700",
    emerald: "bg-emerald-50 text-emerald-700",
    amber: "bg-amber-50 text-amber-700",
    rose: "bg-rose-50 text-rose-700",
    slate: "bg-slate-100 text-slate-700",
  };
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            {title}
          </p>
          <p className="mt-2 text-2xl font-bold text-slate-900 sm:text-3xl">
            {value}
          </p>
          {sub && <p className="mt-1 text-xs text-slate-500">{sub}</p>}
        </div>
        <div
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
            tones[tone] || tones.blue
          }`}
        >
          <Icon size={20} />
        </div>
      </div>
    </div>
  );
};

const AdminOverviewTab = ({ onNavigateTab }) => {
  const [range, setRange] = useState("30d");
  const [overview, setOverview] = useState(null);
  const [recent, setRecent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let active = true;

    const load = async () => {
      try {
        const [ovData, actData] = await Promise.all([
          getAdminOverview({ range }),
          getAdminRecentActivities(),
        ]);
        if (!active) return;
        setOverview(ovData.stats || null);
        setRecent(actData || null);
        setError("");
      } catch (err) {
        if (!active) return;
        setError(
          err.response?.data?.message ||
            "Unable to load dashboard overview metrics."
        );
      } finally {
        if (active) setLoading(false);
      }
    };

    load();
    return () => {
      active = false;
    };
  }, [range, refreshKey]);

  const handleRangeChange = (next) => {
    if (next === range) return;
    setLoading(true);
    setRange(next);
  };

  const handleRefresh = () => {
    setLoading(true);
    setRefreshKey((k) => k + 1);
  };

  const s = overview;
  const userDelta =
    s?.users?.previousPeriod !== null && s?.users?.previousPeriod !== undefined
      ? s.users.newInPeriod - s.users.previousPeriod
      : null;

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Platform Overview</h2>
          <p className="text-xs text-slate-500">
            Live MongoDB metrics across users, listings, inquiries, and moderation.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1">
            {RANGES.map((r) => (
              <button
                key={r.key}
                type="button"
                onClick={() => handleRangeChange(r.key)}
                className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                  range === r.key
                    ? "bg-blue-700 text-white"
                    : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={handleRefresh}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
            Refresh
          </button>
        </div>
      </div>

      {loading && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
            <div
              key={i}
              className="h-28 animate-pulse rounded-2xl border border-slate-200 bg-white"
            />
          ))}
        </div>
      )}

      {!loading && error && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-800">
          <span className="inline-flex items-center gap-2">
            <AlertCircle size={18} />
            {error}
          </span>
          <button
            type="button"
            onClick={handleRefresh}
            className="rounded-xl bg-red-600 px-4 py-1.5 text-xs font-semibold text-white"
          >
            Retry
          </button>
        </div>
      )}

      {!loading && !error && s && (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              title="Total Users"
              value={s.users.total}
              sub={`${s.users.buyers} buyers · ${s.users.owners} owners · ${s.users.admins} admin`}
              icon={Users}
              tone="blue"
            />
            <StatCard
              title="New Registrations"
              value={s.users.newInPeriod}
              sub={
                userDelta !== null
                  ? `${userDelta >= 0 ? "+" : ""}${userDelta} vs previous period`
                  : "All-time total"
              }
              icon={TrendingUp}
              tone="emerald"
            />
            <StatCard
              title="Total Properties"
              value={s.properties.total}
              sub={`${s.properties.approved} approved · ${s.properties.rejected} rejected`}
              icon={Building2}
              tone="slate"
            />
            <StatCard
              title="Pending Approval"
              value={s.properties.pending}
              sub="Requires verification"
              icon={Clock}
              tone="amber"
            />
            <StatCard
              title="Approved Listings"
              value={s.properties.approved}
              sub={`${s.properties.sold} sold · ${s.properties.rented} rented`}
              icon={CheckCircle2}
              tone="emerald"
            />
            <StatCard
              title="Total Inquiries"
              value={s.inquiries.total}
              sub={`${s.inquiries.pending} pending · ${s.inquiries.closed} closed`}
              icon={MessageSquare}
              tone="blue"
            />
            <StatCard
              title="Open Reports"
              value={s.reports.open}
              sub="Pending / under review"
              icon={Flag}
              tone="rose"
            />
            <StatCard
              title="Blocked Accounts"
              value={s.users.blocked}
              sub={`${s.properties.removed} removed listings`}
              icon={ShieldAlert}
              tone="rose"
            />
          </div>

          {/* Recent Activity Panels */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            {/* Recent Users */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900">
                  Recently Registered Users
                </h3>
                <button
                  type="button"
                  onClick={() => onNavigateTab("users")}
                  className="text-xs font-semibold text-blue-700 hover:underline"
                >
                  View All
                </button>
              </div>
              <div className="mt-3 divide-y divide-slate-100">
                {(recent?.recentUsers || []).map((u) => (
                  <div
                    key={u._id}
                    className="flex items-center justify-between gap-3 py-2.5 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-slate-900">
                        {u.name}
                      </p>
                      <p className="truncate text-slate-500">{u.email}</p>
                    </div>
                    <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-0.5 font-semibold capitalize text-slate-700">
                      {u.role}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Recent Properties */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900">
                  Recently Added Properties
                </h3>
                <button
                  type="button"
                  onClick={() => onNavigateTab("properties")}
                  className="text-xs font-semibold text-blue-700 hover:underline"
                >
                  View All
                </button>
              </div>
              <div className="mt-3 divide-y divide-slate-100">
                {(recent?.recentProperties || []).length === 0 ? (
                  <p className="py-4 text-xs text-slate-500">No properties yet.</p>
                ) : (
                  recent.recentProperties.map((p) => (
                    <div
                      key={p._id}
                      className="flex items-center justify-between gap-3 py-2.5 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-slate-900">
                          {p.title}
                        </p>
                        <p className="truncate text-slate-500">
                          {p.city} · {formatPrice(p.price, p.listingType)}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2.5 py-0.5 font-semibold capitalize ${
                          p.status === "approved"
                            ? "bg-emerald-50 text-emerald-700"
                            : p.status === "pending"
                            ? "bg-amber-50 text-amber-800"
                            : "bg-red-50 text-red-700"
                        }`}
                      >
                        {p.status}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Recent Inquiries */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900">
                  Recent Inquiries
                </h3>
                <button
                  type="button"
                  onClick={() => onNavigateTab("inquiries")}
                  className="text-xs font-semibold text-blue-700 hover:underline"
                >
                  View All
                </button>
              </div>
              <div className="mt-3 divide-y divide-slate-100">
                {(recent?.recentInquiries || []).length === 0 ? (
                  <p className="py-4 text-xs text-slate-500">No inquiries yet.</p>
                ) : (
                  recent.recentInquiries.map((inq) => (
                    <div
                      key={inq._id}
                      className="flex items-center justify-between gap-3 py-2.5 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-slate-900">
                          {inq.name}
                        </p>
                        <p className="truncate text-slate-500">
                          {inq.property?.title || "Listing"}
                        </p>
                      </div>
                      <span className="shrink-0 rounded-full bg-blue-50 px-2.5 py-0.5 font-semibold capitalize text-blue-700">
                        {inq.status}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Recent Admin Actions */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900">
                  Recent Admin Actions
                </h3>
                <button
                  type="button"
                  onClick={() => onNavigateTab("audit-logs")}
                  className="text-xs font-semibold text-blue-700 hover:underline"
                >
                  View All
                </button>
              </div>
              <div className="mt-3 divide-y divide-slate-100">
                {(recent?.recentAdminActions || []).length === 0 ? (
                  <p className="py-4 text-xs text-slate-500">
                    No administrative actions logged yet.
                  </p>
                ) : (
                  recent.recentAdminActions.map((log) => (
                    <div
                      key={log._id}
                      className="flex items-center justify-between gap-3 py-2.5 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-slate-900">
                          {log.action.replace(/_/g, " ")}
                        </p>
                        <p className="truncate text-slate-500">
                          {log.admin?.name || "Admin"} ·{" "}
                          {formatDate(log.createdAt)}
                        </p>
                      </div>
                      <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-0.5 font-semibold capitalize text-slate-700">
                        {log.targetType}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default AdminOverviewTab;
