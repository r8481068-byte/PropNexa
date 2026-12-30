import { useEffect, useState, useCallback } from "react";
import { Link } from "react-router-dom";
import {
  Building2,
  CheckCircle2,
  Clock,
  XCircle,
  Eye,
  Mail,
  PlusSquare,
  ListChecks,
  CalendarClock,
  ArrowRight,
  RefreshCw,
  AlertCircle,
  Info,
} from "lucide-react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";
import { useAuth } from "../context/AuthContext";
import { getOwnerAnalytics } from "../services/propertyService";
import { getStatusMeta } from "../data/ownerPropertyCategories";
import {
  formatPrice,
  formatRelativeTime,
} from "../components/buyer/propertyFormatters";

const RANGE_OPTIONS = [
  { key: "7d", label: "7D" },
  { key: "30d", label: "30D" },
  { key: "90d", label: "90D" },
  { key: "all", label: "All" },
];

const OwnerDashboard = () => {
  const { user } = useAuth();
  const [range, setRange] = useState("30d");
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadAnalytics = useCallback(async (selectedRange) => {
    try {
      const data = await getOwnerAnalytics(selectedRange);
      setAnalytics(data);
      setError("");
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to load your dashboard analytics right now."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const run = async () => {
      try {
        const data = await getOwnerAnalytics(range);
        if (!active) return;
        setAnalytics(data);
        setError("");
      } catch (err) {
        if (!active) return;
        setError(
          err.response?.data?.message ||
            "Unable to load your dashboard analytics right now."
        );
      } finally {
        if (active) setLoading(false);
      }
    };
    run();
    return () => {
      active = false;
    };
  }, [range]);

  const handleRangeChange = (nextRange) => {
    setLoading(true);
    setError("");
    setRange(nextRange);
  };

  const handleManualRefresh = () => {
    setLoading(true);
    setError("");
    loadAnalytics(range);
  };

  const summary = analytics?.summary || {
    totalListings: 0,
    approvedCount: 0,
    pendingCount: 0,
    rejectedCount: 0,
    soldOrRentedCount: 0,
    totalViews: 0,
    totalInquiries: 0,
  };

  const chartData = analytics?.chartData || [];
  const hasChartActivity = chartData.some(
    (point) => (point.views || 0) > 0 || (point.inquiries || 0) > 0
  );
  const recentProperties = analytics?.recentProperties || [];
  const recentInquiries = analytics?.recentInquiries || [];

  const statCards = [
    {
      label: "Total Listings",
      value: summary.totalListings,
      icon: Building2,
      sub: "All active portfolio entries",
      to: "/owner/properties",
    },
    {
      label: "Approved Properties",
      value: summary.approvedCount,
      icon: CheckCircle2,
      sub: "Live for buyers on PropNexa",
      to: "/owner/properties?status=approved",
    },
    {
      label: "Pending Approval",
      value: summary.pendingCount,
      icon: Clock,
      sub: "Awaiting Admin verification",
      to: "/owner/properties?status=pending",
    },
    {
      label: "Rejected Listings",
      value: summary.rejectedCount,
      icon: XCircle,
      sub: "Review reason & resubmit",
      to: "/owner/properties?status=rejected",
    },
    {
      label: "Total Property Views",
      value: summary.totalViews,
      icon: Eye,
      sub: "Recorded buyer view events",
      to: "/owner/properties",
    },
    {
      label: "Total Inquiries",
      value: summary.totalInquiries,
      icon: Mail,
      sub: "Buyer messages received",
      to: "/owner/inquiries",
    },
  ];

  const quickActions = [
    {
      title: "Add New Property",
      desc: "Guided 5-step listing workflow with media & pricing",
      to: "/owner/add-property",
      icon: PlusSquare,
    },
    {
      title: "View My Properties",
      desc: "Filter by category, state, district & status",
      to: "/owner/properties",
      icon: ListChecks,
    },
    {
      title: "View Inquiries",
      desc: "Respond to buyer questions and update statuses",
      to: "/owner/inquiries",
      icon: Mail,
    },
    {
      title: "Manage Availability",
      desc: "Set weekly visit hours and blocked dates",
      to: "/owner/availability",
      icon: CalendarClock,
    },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E9E5DE] pb-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#B59A70]">
            Owner Overview
          </p>
          <h1 className="mt-1.5 font-display text-3xl font-bold tracking-tight text-[#252525]">
            Welcome back, {user?.name?.split(" ")[0] || "Owner"}
          </h1>
          <p className="mt-1.5 text-sm text-[#777777]">
            Monitor your real listing statuses, buyer views, and inquiries in one place.
          </p>
        </div>

        <button
          type="button"
          onClick={handleManualRefresh}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-lg border border-[#E9E5DE] bg-[#FFFFFF] px-4 py-2 text-xs font-semibold text-[#252525] transition hover:border-[#B59A70] disabled:opacity-50"
        >
          <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
          Refresh
        </button>
      </div>

      {/* Error */}
      {error && (
        <div className="mt-6 flex items-center gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          <AlertCircle size={16} className="shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* KPI Cards */}
      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {statCards.map(({ label, value, icon: Icon, sub, to }) => (
          <Link
            key={label}
            to={to}
            className="group rounded-2xl border border-[#E9E5DE] bg-[#FFFFFF] p-5 transition hover:border-[#B59A70] hover:shadow-sm"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#777777]">
                  {label}
                </p>
                <p className="mt-2 font-display text-3xl font-bold text-[#252525]">
                  {loading ? "—" : Number(value).toLocaleString("en-IN")}
                </p>
                <p className="mt-1 text-xs text-[#777777]">{sub}</p>
              </div>
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#E9E5DE] bg-[#F7F5F0] text-[#B59A70] transition group-hover:bg-[#B59A70] group-hover:text-white">
                <Icon size={20} />
              </div>
            </div>
          </Link>
        ))}
      </div>

      {/* Honest Earnings Availability Notice */}
      <div className="mt-4 flex items-center gap-2 rounded-xl border border-[#E9E5DE] bg-[#F7F5F0] px-4 py-2.5 text-xs text-[#777777]">
        <Info size={14} className="shrink-0 text-[#B59A70]" />
        <span>
          Earnings &amp; payout tracking is intentionally hidden until payment processing is integrated into PropNexa.
        </span>
      </div>

      {/* Chart + Quick Actions */}
      <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Views & Inquiries Chart */}
        <div className="rounded-2xl border border-[#E9E5DE] bg-[#FFFFFF] p-5 lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-bold text-[#252525]">
                Views &amp; Inquiries Trend
              </h2>
              <p className="text-xs text-[#777777]">
                Real activity recorded against your listed properties
              </p>
            </div>

            <div className="inline-flex rounded-lg border border-[#E9E5DE] bg-[#F7F5F0] p-1">
              {RANGE_OPTIONS.map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => handleRangeChange(opt.key)}
                  className={`rounded-md px-3 py-1 text-xs font-semibold transition ${
                    range === opt.key
                      ? "bg-[#252525] text-white"
                      : "text-[#777777] hover:text-[#252525]"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-5 h-72 w-full">
            {loading ? (
              <div className="h-full w-full animate-pulse rounded-xl bg-[#F7F5F0]" />
            ) : !hasChartActivity ? (
              <div className="flex h-full flex-col items-center justify-center rounded-xl border border-dashed border-[#E9E5DE] bg-[#F7F5F0]/60 px-6 text-center">
                <Eye size={26} className="text-[#B59A70]" />
                <p className="mt-3 text-sm font-semibold text-[#252525]">
                  No view or inquiry events in this period
                </p>
                <p className="mt-1 max-w-sm text-xs text-[#777777]">
                  Once approved listings receive buyer views or inquiries, real daily trends will appear here automatically.
                </p>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={chartData}
                  margin={{ top: 10, right: 12, left: -12, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="ownerViewsFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#B59A70" stopOpacity={0.32} />
                      <stop offset="95%" stopColor="#B59A70" stopOpacity={0.02} />
                    </linearGradient>
                    <linearGradient id="ownerInqFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#252525" stopOpacity={0.22} />
                      <stop offset="95%" stopColor="#252525" stopOpacity={0.02} />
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
                      backgroundColor: "#FFFFFF",
                      borderColor: "#E9E5DE",
                      borderRadius: "10px",
                      fontSize: "12px",
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="views"
                    name="Views"
                    stroke="#B59A70"
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#ownerViewsFill)"
                  />
                  <Area
                    type="monotone"
                    dataKey="inquiries"
                    name="Inquiries"
                    stroke="#252525"
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#ownerInqFill)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Quick Actions */}
        <div className="rounded-2xl border border-[#E9E5DE] bg-[#F7F5F0] p-5">
          <h2 className="font-display text-xl font-bold text-[#252525]">
            Quick Actions
          </h2>
          <p className="mt-0.5 text-xs text-[#777777]">
            Jump straight into common owner workflows
          </p>

          <div className="mt-4 space-y-3">
            {quickActions.map(({ title, desc, to, icon: Icon }) => (
              <Link
                key={title}
                to={to}
                className="flex items-start gap-3 rounded-xl border border-[#E9E5DE] bg-[#FFFFFF] p-3.5 transition hover:border-[#B59A70]"
              >
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#F2EEE6] text-[#B59A70]">
                  <Icon size={17} />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-[#252525]">{title}</p>
                  <p className="mt-0.5 text-xs text-[#777777]">{desc}</p>
                </div>
                <ArrowRight size={15} className="mt-1 shrink-0 text-[#B59A70]" />
              </Link>
            ))}
          </div>
        </div>
      </div>

      {/* Recent Activity */}
      <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Recent Listings & Status Updates */}
        <div className="rounded-2xl border border-[#E9E5DE] bg-[#FFFFFF] p-5">
          <div className="flex items-center justify-between gap-2 border-b border-[#E9E5DE] pb-3.5">
            <h2 className="font-display text-lg font-bold text-[#252525]">
              Recent Listings &amp; Status Updates
            </h2>
            <Link
              to="/owner/properties"
              className="text-xs font-semibold text-[#B59A70] hover:underline"
            >
              View All
            </Link>
          </div>

          {loading ? (
            <div className="mt-4 space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-16 animate-pulse rounded-xl bg-[#F7F5F0]" />
              ))}
            </div>
          ) : recentProperties.length === 0 ? (
            <div className="py-10 text-center">
              <Building2 size={24} className="mx-auto text-[#B59A70]" />
              <p className="mt-2 text-sm font-semibold text-[#252525]">
                No properties listed yet
              </p>
              <Link
                to="/owner/add-property"
                className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-[#252525] px-4 py-2 text-xs font-semibold text-white hover:bg-[#B59A70]"
              >
                <PlusSquare size={14} />
                Add Your First Property
              </Link>
            </div>
          ) : (
            <div className="mt-3 divide-y divide-[#E9E5DE]">
              {recentProperties.map((prop) => {
                const statusMeta = getStatusMeta(prop.status);
                return (
                  <div
                    key={prop._id}
                    className="flex items-center gap-3 py-3"
                  >
                    <div className="h-12 w-14 shrink-0 overflow-hidden rounded-lg border border-[#E9E5DE] bg-[#F7F5F0]">
                      {prop.images?.[0]?.url ? (
                        <img
                          src={prop.images[0].url}
                          alt={prop.title}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-[#B59A70]">
                          <Building2 size={16} />
                        </div>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <Link
                        to={`/owner/properties/${prop._id}/edit`}
                        className="block truncate text-sm font-semibold text-[#252525] hover:text-[#B59A70]"
                      >
                        {prop.title}
                      </Link>
                      <p className="truncate text-xs text-[#777777]">
                        {prop.city}, {prop.state} · {formatPrice(prop.price, prop.listingType)}
                      </p>
                      {prop.status === "rejected" && prop.rejectionReason && (
                        <p className="mt-0.5 truncate text-[11px] text-rose-700">
                          Reason: {prop.rejectionReason}
                        </p>
                      )}
                    </div>
                    <span
                      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${statusMeta.badgeClass}`}
                    >
                      <span className={`h-1.5 w-1.5 rounded-full ${statusMeta.dotClass}`} />
                      {statusMeta.label}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Recent Inquiries */}
        <div className="rounded-2xl border border-[#E9E5DE] bg-[#FFFFFF] p-5">
          <div className="flex items-center justify-between gap-2 border-b border-[#E9E5DE] pb-3.5">
            <h2 className="font-display text-lg font-bold text-[#252525]">
              Recent Inquiries
            </h2>
            <Link
              to="/owner/inquiries"
              className="text-xs font-semibold text-[#B59A70] hover:underline"
            >
              View All
            </Link>
          </div>

          {loading ? (
            <div className="mt-4 space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-16 animate-pulse rounded-xl bg-[#F7F5F0]" />
              ))}
            </div>
          ) : recentInquiries.length === 0 ? (
            <div className="py-10 text-center">
              <Mail size={24} className="mx-auto text-[#B59A70]" />
              <p className="mt-2 text-sm font-semibold text-[#252525]">
                No inquiries received yet
              </p>
              <p className="mt-1 text-xs text-[#777777]">
                Buyer inquiries on your approved listings will appear here.
              </p>
            </div>
          ) : (
            <div className="mt-3 divide-y divide-[#E9E5DE]">
              {recentInquiries.map((inq) => (
                <div key={inq._id} className="py-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-[#252525]">
                        {inq.buyer?.name || inq.name || "Buyer"}
                      </p>
                      <p className="truncate text-xs text-[#777777]">
                        {inq.property?.title || "Property inquiry"}
                      </p>
                    </div>
                    <span className="shrink-0 text-[11px] text-[#777777]">
                      {formatRelativeTime(inq.createdAt)}
                    </span>
                  </div>
                  <p className="mt-1 line-clamp-1 text-xs text-[#777777]">
                    {inq.message}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default OwnerDashboard;
