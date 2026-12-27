import { useEffect, useState } from "react";
import { AlertCircle, Search } from "lucide-react";
import { getAdminAuditLogs } from "../../services/adminService";
import { formatDate } from "../buyer/propertyFormatters";

const AdminAuditLogsTab = () => {
  const [logs, setLogs] = useState([]);
  const [pagination, setPagination] = useState({ currentPage: 1, totalPages: 1, totalItems: 0 });
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [action, setAction] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const data = await getAdminAuditLogs({
          page,
          limit: 15,
          ...(search.trim() ? { search: search.trim() } : {}),
          ...(action ? { action } : {}),
        });
        if (!active) return;
        setLogs(data.logs || []);
        setPagination(data.pagination || { currentPage: page, totalPages: 1, totalItems: 0 });
        setError("");
      } catch (err) {
        if (!active) return;
        setError(err.response?.data?.message || "Failed to load audit logs.");
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => { active = false; };
  }, [page, search, action]);

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Admin Audit Logs</h2>
        <p className="text-xs text-slate-500">Immutable read-only trail of administrative actions ({pagination.totalItems} records).</p>
      </div>

      <div className="flex flex-wrap gap-3 rounded-2xl border border-slate-200 bg-white p-4">
        <div className="relative min-w-[200px] flex-1">
          <Search size={15} className="absolute left-3 top-2.5 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => { setLoading(true); setPage(1); setSearch(e.target.value); }}
            placeholder="Search by admin name or reason..."
            className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-3 text-sm outline-none focus:border-blue-500"
          />
        </div>
        <select value={action} onChange={(e) => { setLoading(true); setPage(1); setAction(e.target.value); }} aria-label="Filter by action" className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm">
          <option value="">All Actions</option>
          <option value="admin_login">Admin Login</option>
          <option value="user_blocked">User Blocked</option>
          <option value="user_unblocked">User Unblocked</option>
          <option value="property_approved">Property Approved</option>
          <option value="property_rejected">Property Rejected</option>
          <option value="property_removed">Property Removed</option>
          <option value="inquiry_admin_updated">Inquiry Tracking Updated</option>
          <option value="report_under_review">Report Under Review</option>
          <option value="report_resolved">Report Resolved</option>
          <option value="report_rejected">Report Rejected</option>
        </select>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          <AlertCircle size={16} /> {error}
        </div>
      )}

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs">
        <table className="w-full min-w-[700px] text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-4 py-3">Admin</th>
              <th className="px-4 py-3">Action</th>
              <th className="px-4 py-3">Target</th>
              <th className="px-4 py-3">Reason</th>
              <th className="px-4 py-3">Timestamp</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr><td colSpan={5} className="px-4 py-8 text-center text-xs text-slate-400">Loading logs...</td></tr>
            ) : logs.length === 0 ? (
              <tr><td colSpan={5} className="px-4 py-8 text-center text-xs text-slate-500">No audit entries found.</td></tr>
            ) : (
              logs.map((log) => (
                <tr key={log._id} className="hover:bg-slate-50/60">
                  <td className="px-4 py-3 text-xs font-semibold text-slate-900">{log.admin?.name || "Admin"}</td>
                  <td className="px-4 py-3 text-xs">
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-semibold capitalize text-slate-700">{log.action.replace(/_/g, " ")}</span>
                  </td>
                  <td className="px-4 py-3 text-xs capitalize text-slate-600">{log.targetType}</td>
                  <td className="max-w-[260px] truncate px-4 py-3 text-xs text-slate-600">{log.reason || "—"}</td>
                  <td className="px-4 py-3 text-xs text-slate-500">{formatDate(log.createdAt)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {pagination.totalPages > 1 && (
        <div className="flex items-center justify-center gap-3 text-xs">
          <button type="button" disabled={page <= 1} onClick={() => { setLoading(true); setPage((p) => p - 1); }} className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-semibold disabled:opacity-40">Previous</button>
          <span className="text-slate-600">Page {pagination.currentPage} of {pagination.totalPages}</span>
          <button type="button" disabled={page >= pagination.totalPages} onClick={() => { setLoading(true); setPage((p) => p + 1); }} className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-semibold disabled:opacity-40">Next</button>
        </div>
      )}
    </div>
  );
};

export default AdminAuditLogsTab;
