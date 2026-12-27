import { useEffect, useState } from "react";
import { AlertCircle } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  getAdminInquiryAnalytics,
  getAdminPopularAnalytics,
  getAdminPropertyAnalytics,
  getAdminUserAnalytics,
} from "../../services/adminService";

const PIE_COLORS = ["#1d4ed8", "#10b981", "#f59e0b", "#ef4444", "#64748b"];
const RANGES = [
  { key: "7d", label: "7 Days" },
  { key: "30d", label: "30 Days" },
  { key: "90d", label: "90 Days" },
  { key: "all", label: "All Time" },
];

const AdminAnalyticsTab = () => {
  const [range, setRange] = useState("30d");
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const [users, properties, inquiries, popular] = await Promise.all([
          getAdminUserAnalytics({ range }),
          getAdminPropertyAnalytics({ range }),
          getAdminInquiryAnalytics({ range }),
          getAdminPopularAnalytics({ limit: 5 }),
        ]);
        if (!active) return;
        setData({ users, properties, inquiries, popular });
        setError("");
      } catch (err) {
        if (!active) return;
        setError(err.response?.data?.message || "Failed to load analytics.");
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => { active = false; };
  }, [range]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Platform Analytics</h2>
          <p className="text-xs text-slate-500">Real MongoDB aggregation pipelines — zero dummy metrics.</p>
        </div>
        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1">
          {RANGES.map((r) => (
            <button
              key={r.key}
              type="button"
              onClick={() => { if (r.key !== range) { setLoading(true); setRange(r.key); } }}
              className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                range === r.key ? "bg-blue-700 text-white" : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>

      {loading && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {[1, 2, 3, 4].map((i) => <div key={i} className="h-64 animate-pulse rounded-2xl border border-slate-200 bg-white" />)}
        </div>
      )}

      {!loading && error && (
        <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          <AlertCircle size={16} /> {error}
        </div>
      )}

      {!loading && !error && data && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {/* User Registration Trend */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <h3 className="text-sm font-bold text-slate-900">User Registrations Trend</h3>
            {data.users.registrationsTrend.length === 0 ? (
              <p className="py-12 text-center text-xs text-slate-500">No registrations in this period.</p>
            ) : (
              <div className="mt-3 h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={data.users.registrationsTrend}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="date" tick={{ fontSize: 10 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Line type="monotone" dataKey="count" stroke="#1d4ed8" strokeWidth={2} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          {/* City-wise Property Distribution */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <h3 className="text-sm font-bold text-slate-900">Properties by City</h3>
            {data.properties.byCity.length === 0 ? (
              <p className="py-12 text-center text-xs text-slate-500">No properties in this period.</p>
            ) : (
              <div className="mt-3 h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.properties.byCity}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="city" tick={{ fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="count" fill="#1d4ed8" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          {/* Sale vs Rent Pie */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <h3 className="text-sm font-bold text-slate-900">Sale vs Rent Listings</h3>
            {data.properties.byListingType.length === 0 ? (
              <p className="py-12 text-center text-xs text-slate-500">No listing data available.</p>
            ) : (
              <div className="mt-3 h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={data.properties.byListingType} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={75} label>
                      {data.properties.byListingType.map((_, idx) => (
                        <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          {/* Property Status Distribution */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <h3 className="text-sm font-bold text-slate-900">Property Status Breakdown</h3>
            {data.properties.byStatus.length === 0 ? (
              <p className="py-12 text-center text-xs text-slate-500">No status data available.</p>
            ) : (
              <div className="mt-3 h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.properties.byStatus}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="value" fill="#10b981" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          {/* Popular Properties Summary */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-2">
            <h3 className="text-sm font-bold text-slate-900">Popular Properties (Tracked Engagement)</h3>
            <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3 text-xs">
              <div>
                <p className="font-semibold text-slate-700">Most Viewed</p>
                {(data.popular.mostViewed || []).length === 0 ? <p className="mt-1 text-slate-400">No views tracked yet.</p> : (
                  <ul className="mt-1.5 space-y-1">{data.popular.mostViewed.map((p) => <li key={p.propertyId} className="truncate">{p.title} ({p.count})</li>)}</ul>
                )}
              </div>
              <div>
                <p className="font-semibold text-slate-700">Most Favorited</p>
                {(data.popular.mostFavorited || []).length === 0 ? <p className="mt-1 text-slate-400">No favorites yet.</p> : (
                  <ul className="mt-1.5 space-y-1">{data.popular.mostFavorited.map((p) => <li key={p.propertyId} className="truncate">{p.title} ({p.count})</li>)}</ul>
                )}
              </div>
              <div>
                <p className="font-semibold text-slate-700">Most Inquired</p>
                {(data.popular.mostInquired || []).length === 0 ? <p className="mt-1 text-slate-400">No inquiries yet.</p> : (
                  <ul className="mt-1.5 space-y-1">{data.popular.mostInquired.map((p) => <li key={p.propertyId} className="truncate">{p.title} ({p.count})</li>)}</ul>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminAnalyticsTab;
