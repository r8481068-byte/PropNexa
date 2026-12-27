import { useEffect, useState } from "react";
import { AlertCircle, Eye, X } from "lucide-react";
import {
  getAdminReportById,
  getAdminReports,
  updateAdminReportStatus,
} from "../../services/adminService";
import { formatDate } from "../buyer/propertyFormatters";

const AdminReportsTab = () => {
  const [reports, setReports] = useState([]);
  const [pagination, setPagination] = useState({ currentPage: 1, totalPages: 1, totalItems: 0 });
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState("");
  const [targetType, setTargetType] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState({ type: "", text: "" });
  const [refreshKey, setRefreshKey] = useState(0);

  const [detail, setDetail] = useState(null);
  const [nextStatus, setNextStatus] = useState("under_review");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const data = await getAdminReports({
          page,
          limit: 10,
          ...(status ? { status } : {}),
          ...(targetType ? { targetType } : {}),
        });
        if (!active) return;
        setReports(data.reports || []);
        setPagination(data.pagination || { currentPage: page, totalPages: 1, totalItems: 0 });
        setError("");
      } catch (err) {
        if (!active) return;
        setError(err.response?.data?.message || "Failed to load reports.");
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => { active = false; };
  }, [page, status, targetType, refreshKey]);

  const openDetails = async (id) => {
    try {
      const data = await getAdminReportById(id);
      setDetail(data);
      setNextStatus(data.report.status === "pending" ? "under_review" : "resolved");
      setReason(data.report.resolutionReason || "");
    } catch (err) {
      setFeedback({ type: "error", text: err.response?.data?.message || "Failed to load report." });
    }
  };

  const handleModerate = async () => {
    if (!detail) return;
    if ((nextStatus === "resolved" || nextStatus === "rejected") && !reason.trim()) {
      setFeedback({ type: "error", text: "Resolution reason is required." });
      return;
    }
    setBusy(true);
    try {
      await updateAdminReportStatus(detail.report._id, {
        status: nextStatus,
        resolutionReason: reason.trim(),
      });
      setFeedback({ type: "success", text: `Report updated to ${nextStatus.replace("_", " ")}.` });
      setDetail(null);
      setLoading(true);
      setRefreshKey((k) => k + 1);
    } catch (err) {
      setFeedback({ type: "error", text: err.response?.data?.message || "Failed to update report." });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Reports & Content Moderation</h2>
        <p className="text-xs text-slate-500">Review user-submitted reports ({pagination.totalItems} total).</p>
      </div>

      {feedback.text && (
        <div role={feedback.type === "error" ? "alert" : "status"} className={`flex items-center justify-between rounded-xl border px-4 py-2.5 text-xs font-medium ${feedback.type === "error" ? "border-red-200 bg-red-50 text-red-800" : "border-emerald-200 bg-emerald-50 text-emerald-800"}`}>
          <span>{feedback.text}</span>
          <button type="button" onClick={() => setFeedback({ type: "", text: "" })} aria-label="Dismiss"><X size={14} /></button>
        </div>
      )}

      <div className="flex flex-wrap gap-3 rounded-2xl border border-slate-200 bg-white p-4">
        <select value={status} onChange={(e) => { setLoading(true); setPage(1); setStatus(e.target.value); }} aria-label="Filter by report status" className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm">
          <option value="">All Statuses</option>
          <option value="pending">Pending</option>
          <option value="under_review">Under Review</option>
          <option value="resolved">Resolved</option>
          <option value="rejected">Rejected</option>
        </select>
        <select value={targetType} onChange={(e) => { setLoading(true); setPage(1); setTargetType(e.target.value); }} aria-label="Filter by target type" className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm">
          <option value="">All Targets</option>
          <option value="property">Property</option>
          <option value="user">User</option>
        </select>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          <AlertCircle size={16} /> {error}
        </div>
      )}

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs">
        <table className="w-full min-w-[680px] text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-4 py-3">Reporter</th>
              <th className="px-4 py-3">Target</th>
              <th className="px-4 py-3">Category</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Submitted</th>
              <th className="px-4 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr><td colSpan={6} className="px-4 py-8 text-center text-xs text-slate-400">Loading reports...</td></tr>
            ) : reports.length === 0 ? (
              <tr><td colSpan={6} className="px-4 py-8 text-center text-xs text-slate-500">No reports submitted.</td></tr>
            ) : (
              reports.map((r) => (
                <tr key={r._id} className="hover:bg-slate-50/60">
                  <td className="px-4 py-3 text-xs font-semibold text-slate-800">{r.reporter?.name || "User"}</td>
                  <td className="px-4 py-3 text-xs capitalize">{r.targetType}</td>
                  <td className="px-4 py-3 text-xs capitalize">{r.category.replace(/_/g, " ")}</td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${
                      r.status === "resolved" ? "bg-emerald-50 text-emerald-700"
                      : r.status === "rejected" ? "bg-slate-100 text-slate-600"
                      : r.status === "under_review" ? "bg-blue-50 text-blue-700"
                      : "bg-amber-50 text-amber-800"
                    }`}>{r.status.replace("_", " ")}</span>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-500">{formatDate(r.createdAt)}</td>
                  <td className="px-4 py-3 text-right">
                    <button type="button" onClick={() => openDetails(r._id)} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold hover:bg-slate-100"><Eye size={13} /> Review</button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {detail && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="fixed inset-0 bg-slate-900/50" onClick={() => setDetail(null)} />
          <div className="relative z-10 w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between">
              <h3 className="text-lg font-bold text-slate-900">Report Details</h3>
              <button type="button" onClick={() => setDetail(null)} aria-label="Close"><X size={18} /></button>
            </div>
            <div className="mt-3 space-y-2 text-xs">
              <p><strong>Reporter:</strong> {detail.report.reporter?.name} ({detail.report.reporter?.role})</p>
              <p><strong>Target:</strong> <span className="capitalize">{detail.report.targetType}</span> — {detail.target?.title || detail.target?.name || "Unavailable"}</p>
              <p><strong>Category:</strong> <span className="capitalize">{detail.report.category.replace(/_/g, " ")}</span></p>
              <p className="rounded-xl bg-slate-50 p-3 text-slate-700">{detail.report.description}</p>
            </div>
            {!["resolved", "rejected"].includes(detail.report.status) && (
              <div className="mt-4 space-y-3 border-t border-slate-100 pt-4">
                <select value={nextStatus} onChange={(e) => setNextStatus(e.target.value)} aria-label="Moderation status" className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm">
                  <option value="under_review">Mark Under Review</option>
                  <option value="resolved">Resolve Report</option>
                  <option value="rejected">Reject Report</option>
                </select>
                <textarea rows={2} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} placeholder="Moderation reason (required to resolve/reject)..." className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
                <div className="flex justify-end gap-2">
                  <button type="button" onClick={() => setDetail(null)} className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold">Cancel</button>
                  <button type="button" disabled={busy} onClick={handleModerate} className="rounded-xl bg-blue-700 px-4 py-2 text-xs font-semibold text-white">Save Decision</button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminReportsTab;
