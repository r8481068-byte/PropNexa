import { useEffect, useState } from "react";
import {
  AlertCircle,
  Briefcase,
  Building2,
  CheckCircle2,
  Clock,
  Home,
  RefreshCw,
  ShieldAlert,
  Users,
  ArrowRight,
  CalendarDays,
  UserCheck,
} from "lucide-react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import {
  getAdminOverview,
  getAdminRecentActivities,
  getAdminUserAnalytics,
  getAdminPropertyAnalytics,
  getAdminUsers,
} from "../../services/adminService";
import { formatDate, formatPrice } from "../buyer/propertyFormatters";
import { getDefaultAdminBanner } from "../../utils/adminBannerStorage";

const getInitials = (name = "") => {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "U";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

const formatDateTime = (value) => {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return formatDate(value) || "—";
  return d.toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const DATE_FILTERS = [
  { key: "1d", label: "1 Day", apiDays: 1 },
  { key: "7d", label: "7 Days", apiRange: "7d" },
  { key: "15d", label: "15 Days", apiDays: 15 },
  { key: "30d", label: "1 Month", apiRange: "30d" },
  { key: "90d", label: "3 Months", apiRange: "90d" },
  { key: "1y", label: "1 Year", apiDays: 365 },
  { key: "3y", label: "3 Years", apiDays: 365 * 3 },
  { key: "all", label: "All Time", apiRange: "all" },
];

const buildDateParams = (key) => {
  const opt = DATE_FILTERS.find((r) => r.key === key) || DATE_FILTERS[3];
  if (opt.apiRange) return { range: opt.apiRange };
  const end = new Date();
  const start = new Date(end.getTime() - opt.apiDays * 24 * 60 * 60 * 1000);
  return {
    range: "custom",
    startDate: start.toISOString(),
    endDate: end.toISOString(),
  };
};

const DONUT_COLORS = ["#B59A70", "#252525", "#7C6A50", "#D7C9B0", "#8E8A82", "#4B4842"];

const StatCard = ({ title, value, sub, icon: Icon, valueClass = "text-[#252525]" }) => (
  <div className="flex flex-col justify-between rounded-2xl border border-[#E9E5DE] bg-[#FFFFFF] p-4 shadow-2xs transition hover:border-[#B59A70]/70">
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-[#777777]">
          {title}
        </p>
        <p className={`mt-1.5 font-display text-2xl font-bold sm:text-3xl ${valueClass}`}>
          {value}
        </p>
        {sub && <p className="mt-1 text-[11px] text-[#777777]">{sub}</p>}
      </div>
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#E9E5DE] bg-[#F7F5F0] text-[#B59A70]">
        <Icon size={19} />
      </div>
    </div>
  </div>
);

const AdminOverviewTab = ({ onNavigateTab, bannerUrl }) => {
  const [range, setRange] = useState("30d");
  const [overview, setOverview] = useState(null);
  const [recent, setRecent] = useState(null);
  const [recentBuyers, setRecentBuyers] = useState([]);
  const [recentOwners, setRecentOwners] = useState([]);
  const [userTrend, setUserTrend] = useState([]);
  const [propDistribution, setPropDistribution] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  const effectiveBanner = bannerUrl || getDefaultAdminBanner();

  useEffect(() => {
    let active = true;

    const load = async () => {
      try {
        const params = buildDateParams(range);
        const analyticsParams =
          params.range === "custom" ? { range: "90d" } : { range: params.range };

        const [ovData, actData, buyersRes, ownersRes, userAn, propAn] =
          await Promise.all([
            getAdminOverview(params),
            getAdminRecentActivities(),
            getAdminUsers({ role: "buyer", limit: 5, sort: "newest" }).catch(() => null),
            getAdminUsers({ role: "owner", limit: 5, sort: "newest" }).catch(() => null),
            getAdminUserAnalytics(analyticsParams).catch(() => null),
            getAdminPropertyAnalytics(analyticsParams).catch(() => null),
          ]);
        if (!active) return;

        setOverview(ovData.stats || null);
        setRecent(actData || null);
        setRecentBuyers(
          Array.isArray(buyersRes?.users)
            ? buyersRes.users.filter((u) => u.role === "buyer")
            : []
        );
        setRecentOwners(
          Array.isArray(ownersRes?.users)
            ? ownersRes.users.filter((u) => u.role === "owner")
            : []
        );

        const trendSeries =
          userAn?.users?.registrationsTrend ||
          userAn?.registrationsTrend ||
          userAn?.registrationsOverTime ||
          [];
        setUserTrend(
          Array.isArray(trendSeries)
            ? trendSeries.map((pt) => ({
                label: pt.date || pt._id || pt.label || "",
                count: pt.count ?? pt.users ?? pt.total ?? 0,
              }))
            : []
        );

        const byType =
          propAn?.properties?.byCategory ||
          propAn?.byCategory ||
          propAn?.byPropertyType ||
          [];
        setPropDistribution(
          Array.isArray(byType)
            ? byType
                .map((item) => ({
                  name: String(item.category || item._id || item.type || "Other").replace(
                    /^\w/,
                    (c) => c.toUpperCase()
                  ),
                  value: item.count ?? item.value ?? 0,
                }))
                .filter((i) => i.value > 0)
            : []
        );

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
  const activeRangeLabel =
    DATE_FILTERS.find((f) => f.key === range)?.label || "Selected Period";

  const propTotalForDonut = propDistribution.reduce((sum, i) => sum + i.value, 0);

  return (
    <div className="space-y-6">
      {/* Premium Welcome Banner */}
      <section className="relative overflow-hidden rounded-2xl border border-[#E9E5DE] bg-[#252525] shadow-xs">
        <img
          src={effectiveBanner}
          alt="PropNexa luxury real estate banner"
          className="absolute inset-0 h-full w-full object-cover opacity-55"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#252525]/92 via-[#252525]/72 to-[#252525]/35" />
        <div className="relative z-10 flex flex-wrap items-end justify-between gap-4 px-6 py-8 sm:px-8 sm:py-10">
          <div className="max-w-xl">
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#B59A70]">
              Luxury Real Estate Console
            </p>
            <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
              Welcome, Admin!
            </h2>
            <p className="mt-1.5 text-sm text-white/85">
              Manage your platform efficiently with powerful insights.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab("settings")}
            className="rounded-xl border border-white/25 bg-white/10 px-4 py-2 text-xs font-semibold text-white backdrop-blur-xs transition hover:border-[#B59A70] hover:bg-[#B59A70]"
          >
            Customize Banner
          </button>
        </div>
      </section>

      {/* Date Filters & Refresh */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-[#E9E5DE] bg-[#FFFFFF] p-1">
          {DATE_FILTERS.map((r) => (
            <button
              key={r.key}
              type="button"
              onClick={() => handleRangeChange(r.key)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                range === r.key
                  ? "bg-[#B59A70] text-white"
                  : "text-[#777777] hover:bg-[#F7F5F0] hover:text-[#252525]"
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
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#E9E5DE] bg-[#FFFFFF] px-4 py-2 text-xs font-semibold text-[#252525] transition hover:border-[#B59A70] disabled:opacity-50"
        >
          <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
          Refresh
        </button>
      </div>

      {/* Loading Skeleton */}
      {loading && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4, 5, 6, 7].map((i) => (
            <div
              key={i}
              className="h-28 animate-pulse rounded-2xl border border-[#E9E5DE] bg-[#FFFFFF]"
            />
          ))}
        </div>
      )}

      {/* Error */}
      {!loading && error && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-800">
          <span className="inline-flex items-center gap-2">
            <AlertCircle size={18} />
            {error}
          </span>
          <button
            type="button"
            onClick={handleRefresh}
            className="rounded-xl bg-rose-600 px-4 py-1.5 text-xs font-semibold text-white"
          >
            Retry
          </button>
        </div>
      )}

      {!loading && !error && s && (
        <>
          {/* Exact 7 Dashboard Statistics Cards */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              title="Total Buyers"
              value={Number(s.users.buyers || 0).toLocaleString("en-IN")}
              sub="Property seekers"
              icon={Users}
            />
            <StatCard
              title="Total Owners"
              value={Number(s.users.owners || 0).toLocaleString("en-IN")}
              sub="Property owners"
              icon={Home}
            />
            <StatCard
              title="Total Agents"
              value="N/A"
              sub="Agent role not supported in current backend"
              icon={Briefcase}
              valueClass="text-[#777777]"
            />
            <StatCard
              title="Total Properties"
              value={Number(s.properties.total || 0).toLocaleString("en-IN")}
              sub="All listings"
              icon={Building2}
            />
            <StatCard
              title="Pending Approval"
              value={Number(s.properties.pending || 0).toLocaleString("en-IN")}
              sub="Needs verification"
              icon={Clock}
              valueClass="text-amber-700"
            />
            <StatCard
              title="Approved Listings"
              value={Number(s.properties.approved || 0).toLocaleString("en-IN")}
              sub="Verified properties"
              icon={CheckCircle2}
              valueClass="text-emerald-700"
            />
            <StatCard
              title="Blocked Accounts"
              value={Number(s.users.blocked || 0).toLocaleString("en-IN")}
              sub="Restricted accounts"
              icon={ShieldAlert}
              valueClass="text-rose-700"
            />

            {/* Period Activity Summary (keeps lifetime totals clearly separate from date range) */}
            <div className="flex flex-col justify-between rounded-2xl border border-[#E9E5DE] bg-[#F2EEE6] p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#252525]">
                  {activeRangeLabel} Activity
                </p>
                <CalendarDays size={16} className="text-[#B59A70]" />
              </div>
              <div className="mt-2 space-y-1 text-xs text-[#252525]">
                <p>
                  New Users: <strong>{s.users.newInPeriod ?? 0}</strong>
                </p>
                <p>
                  New Listings: <strong>{s.properties.newInPeriod ?? 0}</strong>
                </p>
                <p>
                  New Inquiries: <strong>{s.inquiries.newInPeriod ?? 0}</strong>
                </p>
              </div>
            </div>
          </div>

          {/* Analytics Row (Real MongoDB data only) */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
            <div className="rounded-2xl border border-[#E9E5DE] bg-[#FFFFFF] p-5 lg:col-span-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-lg font-bold text-[#252525]">
                    User Registration Trend
                  </h3>
                  <p className="text-xs text-[#777777]">
                    Real MongoDB registration history
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigateTab("analytics")}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#B59A70] hover:underline"
                >
                  View Detailed Report <ArrowRight size={13} />
                </button>
              </div>

              <div className="mt-4 h-56 w-full">
                {userTrend.length === 0 ? (
                  <div className="flex h-full items-center justify-center rounded-xl border border-dashed border-[#E9E5DE] bg-[#F7F5F0]/60 text-xs text-[#777777]">
                    No registration trend points recorded in this period.
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart
                      data={userTrend}
                      margin={{ top: 8, right: 12, left: -16, bottom: 0 }}
                    >
                      <defs>
                        <linearGradient id="adminRegFill" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#B59A70" stopOpacity={0.35} />
                          <stop offset="95%" stopColor="#B59A70" stopOpacity={0.02} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E9E5DE" />
                      <XAxis
                        dataKey="label"
                        tick={{ fill: "#777777", fontSize: 11 }}
                        axisLine={{ stroke: "#E9E5DE" }}
                        tickLine={false}
                      />
                      <YAxis
                        allowDecimals={false}
                        tick={{ fill: "#777777", fontSize: 11 }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        contentStyle={{
                          borderColor: "#E9E5DE",
                          borderRadius: "10px",
                          fontSize: "12px",
                        }}
                      />
                      <Area
                        type="monotone"
                        dataKey="count"
                        name="Registrations"
                        stroke="#B59A70"
                        strokeWidth={2}
                        fill="url(#adminRegFill)"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>

            <div className="rounded-2xl border border-[#E9E5DE] bg-[#FFFFFF] p-5">
              <h3 className="font-display text-lg font-bold text-[#252525]">
                Property Distribution
              </h3>
              <p className="text-xs text-[#777777]">By stored property type</p>

              <div className="mt-3 h-56 w-full">
                {propDistribution.length === 0 ? (
                  <div className="flex h-full items-center justify-center rounded-xl border border-dashed border-[#E9E5DE] bg-[#F7F5F0]/60 text-xs text-[#777777]">
                    No listings available for distribution.
                  </div>
                ) : (
                  <div className="flex h-full flex-col items-center justify-center">
                    <div className="h-40 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={propDistribution}
                            dataKey="value"
                            nameKey="name"
                            innerRadius={42}
                            outerRadius={66}
                            paddingAngle={2}
                          >
                            {propDistribution.map((entry, idx) => (
                              <Cell
                                key={entry.name}
                                fill={DONUT_COLORS[idx % DONUT_COLORS.length]}
                              />
                            ))}
                          </Pie>
                          <Tooltip />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                    <div className="mt-1 flex flex-wrap justify-center gap-x-3 gap-y-1 text-[11px] text-[#252525]">
                      {propDistribution.map((entry, idx) => (
                        <span key={entry.name} className="inline-flex items-center gap-1">
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{ backgroundColor: DONUT_COLORS[idx % DONUT_COLORS.length] }}
                          />
                          {entry.name} ({entry.value}
                          {propTotalForDonut > 0
                            ? ` · ${Math.round((entry.value / propTotalForDonut) * 100)}%`
                            : ""}
                          )
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Existing 4 Activity Panels (Preserved) */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            {/* Recently Registered Users (Buyers ONLY) */}
            <div className="rounded-2xl border border-[#E9E5DE] bg-[#FFFFFF] p-5">
              <div className="flex items-center justify-between border-b border-[#E9E5DE] pb-3">
                <h3 className="font-display text-base font-bold text-[#252525]">
                  Recently Registered Users
                </h3>
                <button
                  type="button"
                  onClick={() => onNavigateTab("users")}
                  className="text-xs font-semibold text-[#B59A70] hover:underline"
                >
                  View All
                </button>
              </div>
              <div className="mt-2 divide-y divide-[#E9E5DE]/70">
                {recentBuyers.length === 0 ? (
                  <p className="py-4 text-xs text-[#777777]">No buyer accounts registered yet.</p>
                ) : (
                  recentBuyers.map((u) => (
                    <div
                      key={u._id}
                      className="flex items-center justify-between gap-3 py-2.5 text-xs"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        {u.profileImage?.url ? (
                          <img
                            src={u.profileImage.url}
                            alt={u.name}
                            className="h-9 w-9 shrink-0 rounded-full border border-[#E9E5DE] object-cover"
                          />
                        ) : (
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#F2EEE6] text-[11px] font-bold text-[#252525]">
                            {getInitials(u.name)}
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-[#252525]">
                            {u.name}
                          </p>
                          <p className="truncate text-[#777777]">{u.email}</p>
                          <p className="text-[10px] text-[#777777]/80">
                            {formatDateTime(u.createdAt)}
                          </p>
                        </div>
                      </div>
                      <span className="shrink-0 rounded-full border border-[#E9E5DE] bg-[#F7F5F0] px-2.5 py-0.5 text-[11px] font-semibold text-[#252525]">
                        Buyer
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Recently Registered Owners (Owners ONLY) */}
            <div className="rounded-2xl border border-[#E9E5DE] bg-[#FFFFFF] p-5">
              <div className="flex items-center justify-between border-b border-[#E9E5DE] pb-3">
                <h3 className="inline-flex items-center gap-1.5 font-display text-base font-bold text-[#252525]">
                  <UserCheck size={15} className="text-[#B59A70]" />
                  Recently Registered Owners
                </h3>
                <button
                  type="button"
                  onClick={() => onNavigateTab("owners")}
                  className="text-xs font-semibold text-[#B59A70] hover:underline"
                >
                  View All
                </button>
              </div>
              <div className="mt-2 divide-y divide-[#E9E5DE]/70">
                {recentOwners.length === 0 ? (
                  <p className="py-4 text-xs text-[#777777]">No owner accounts registered yet.</p>
                ) : (
                  recentOwners.map((o) => (
                    <div
                      key={o._id}
                      className="flex items-center justify-between gap-3 py-2.5 text-xs"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        {o.profileImage?.url ? (
                          <img
                            src={o.profileImage.url}
                            alt={o.name}
                            className="h-9 w-9 shrink-0 rounded-full border border-[#E9E5DE] object-cover"
                          />
                        ) : (
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#252525] text-[11px] font-bold text-[#B59A70]">
                            {getInitials(o.name)}
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-[#252525]">
                            {o.name}
                          </p>
                          <p className="truncate text-[#777777]">{o.email}</p>
                          <p className="text-[10px] text-[#777777]/80">
                            {formatDateTime(o.createdAt)}
                          </p>
                        </div>
                      </div>
                      <div className="flex shrink-0 flex-col items-end gap-1">
                        <span className="rounded-full border border-[#B59A70]/40 bg-[#F2EEE6] px-2.5 py-0.5 text-[11px] font-semibold text-[#252525]">
                          Owner
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                            o.isBlocked
                              ? "bg-rose-50 text-rose-700"
                              : "bg-emerald-50 text-emerald-700"
                          }`}
                        >
                          {o.isBlocked ? "Blocked" : "Active"}
                        </span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Recently Added Properties */}
            <div className="rounded-2xl border border-[#E9E5DE] bg-[#FFFFFF] p-5">
              <div className="flex items-center justify-between border-b border-[#E9E5DE] pb-3">
                <h3 className="font-display text-base font-bold text-[#252525]">
                  Recently Added Properties
                </h3>
                <button
                  type="button"
                  onClick={() => onNavigateTab("properties")}
                  className="text-xs font-semibold text-[#B59A70] hover:underline"
                >
                  View All
                </button>
              </div>
              <div className="mt-2 divide-y divide-[#E9E5DE]/70">
                {(recent?.recentProperties || []).length === 0 ? (
                  <p className="py-4 text-xs text-[#777777]">No properties yet.</p>
                ) : (
                  recent.recentProperties.map((p) => (
                    <div
                      key={p._id}
                      className="flex items-center justify-between gap-3 py-2.5 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-[#252525]">
                          {p.title}
                        </p>
                        <p className="truncate text-[#777777]">
                          {p.city} · {formatPrice(p.price, p.listingType)}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2.5 py-0.5 font-semibold capitalize ${
                          p.status === "approved"
                            ? "bg-emerald-50 text-emerald-700"
                            : p.status === "pending"
                              ? "bg-amber-50 text-amber-800"
                              : "bg-rose-50 text-rose-700"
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
            <div className="rounded-2xl border border-[#E9E5DE] bg-[#FFFFFF] p-5">
              <div className="flex items-center justify-between border-b border-[#E9E5DE] pb-3">
                <h3 className="font-display text-base font-bold text-[#252525]">
                  Recent Inquiries
                </h3>
                <button
                  type="button"
                  onClick={() => onNavigateTab("inquiries")}
                  className="text-xs font-semibold text-[#B59A70] hover:underline"
                >
                  View All
                </button>
              </div>
              <div className="mt-2 divide-y divide-[#E9E5DE]/70">
                {(recent?.recentInquiries || []).length === 0 ? (
                  <p className="py-4 text-xs text-[#777777]">No inquiries yet.</p>
                ) : (
                  recent.recentInquiries.map((inq) => (
                    <div
                      key={inq._id}
                      className="flex items-center justify-between gap-3 py-2.5 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-[#252525]">
                          {inq.name}
                        </p>
                        <p className="truncate text-[#777777]">
                          {inq.property?.title || "Listing"}
                        </p>
                      </div>
                      <span className="shrink-0 rounded-full bg-[#F2EEE6] px-2.5 py-0.5 font-semibold capitalize text-[#252525]">
                        {inq.status}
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
