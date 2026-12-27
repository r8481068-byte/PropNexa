import { useEffect, useState } from "react";
import { AlertCircle, Eye, Search, X } from "lucide-react";
import {
  getAdminInquiries,
  getAdminInquiryById,
  updateAdminInquiryStatus,
} from "../../services/adminService";
import { formatDate } from "../buyer/propertyFormatters";

const AdminInquiriesTab = () => {
  const [inquiries, setInquiries] = useState([]);
  const [pagination, setPagination] = useState({ currentPage: 1, totalPages: 1, totalItems: 0 });
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [adminStatus, setAdminStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState({ type: "", text: "" });
  const [refreshKey, setRefreshKey] = useState(0);

  const [selected, setSelected] = useState(null);
  const [trackStatus, setTrackStatus] = useState("new");
  const [trackNotes, setTrackNotes] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const data = await getAdminInquiries({
          page,
          limit: 10,
          ...(search.trim() ? { search: search.trim() } : {}),
          ...(adminStatus ? { adminStatus } : {}),
        });
        if (!active) return;
        setInquiries(data.inquiries || []);
        setPagination(data.pagination || { currentPage: page, totalPages: 1, totalItems: 0 });
        setError("");
      } catch (err) {
        if (!active) return;
        setError(err.response?.data?.message || "Failed to load inquiries.");
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => { active = false; };
  }, [page, search, adminStatus, refreshKey]);

  const openDetails = async (id) => {
    try {
      const data = await getAdminInquiryById(id);
      setSelected(data.inquiry);
      setTrackStatus(data.inquiry.adminStatus || "new");
      setTrackNotes(data.inquiry.adminNotes || "");
    } catch (err) {
      setFeedback({ type: "error", text: err.response?.data?.message || "Failed to load inquiry." });
    }
  };

  const handleSaveTracking = async () => {
    if (!selected) return;
    setBusy(true);
    try {
      await updateAdminInquiryStatus(selected._id, {
        adminStatus: trackStatus,
        adminNotes: trackNotes.trim(),
      });
      setFeedback({ type: "success", text: "Admin tracking status updated (buyer-owner status unchanged)." });
      setSelected(null);
      setLoading(true);
      setRefreshKey((k) => k + 1);
    } catch (err) {
      setFeedback({ type: "error", text: err.response?.data?.message || "Failed to update status." });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Inquiry & Lead Management</h2>
        <p className="text-xs text-slate-500">
          Monitor buyer-owner inquiries ({pagination.totalItems} total). Admin tracking never overwrites communication status.
        </p>
      </div>

      {feedback.text && (
        <div role={feedback.type === "error" ? "alert" : "status"} className={`flex items-center justify-between rounded-xl border px-4 py-2.5 text-xs font-medium ${feedback.type === "error" ? "border-red-200 bg-red-50 text-red-800" : "border-emerald-200 bg-emerald-50 text-emerald-800"}`}>
          <span>{feedback.text}</span>
          <button type="button" onClick={() => setFeedback({ type: "", text: "" })} aria-label="Dismiss"><X size={14} /></button>
        </div>
      )}

      <div className="flex flex-wrap gap-3 rounded-2xl border border-slate-200 bg-white p-4">
        <div className="relative min-w-[200px] flex-1">
          <Search size={15} className="absolute left-3 top-2.5 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => { setLoading(true); setPage(1); setSearch(e.target.value); }}
            placeholder="Search buyer, owner, email, or property..."
            className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-3 text-sm outline-none focus:border-blue-500"
          />
        </div>
        <select
          value={adminStatus}
          onChange={(e) => { setLoading(true); setPage(1); setAdminStatus(e.target.value); }}
          aria-label="Filter by admin tracking status"
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
        >
          <option value="">All Admin Statuses</option>
          <option value="new">New</option>
          <option value="contacted">Contacted</option>
          <option value="in_progress">In Progress</option>
          <option value="closed">Closed</option>
        </select>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          <AlertCircle size={16} /> {error}
        </div>
      )}

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs">
        <table className="w-full min-w-[740px] text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-4 py-3">Buyer</th>
              <th className="px-4 py-3">Owner</th>
              <th className="px-4 py-3">Property</th>
              <th className="px-4 py-3">Comm / Admin</th>
              <th className="px-4 py-3">Date</th>
              <th className="px-4 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr><td colSpan={6} className="px-4 py-8 text-center text-xs text-slate-400">Loading inquiries...</td></tr>
            ) : inquiries.length === 0 ? (
              <tr><td colSpan={6} className="px-4 py-8 text-center text-xs text-slate-500">No inquiries found.</td></tr>
            ) : (
              inquiries.map((inq) => (
                <tr key={inq._id} className="hover:bg-slate-50/60">
                  <td className="px-4 py-3 text-xs">
                    <p className="font-semibold text-slate-900">{inq.buyer?.name || inq.name}</p>
                    <p className="text-slate-500">{inq.buyer?.email || inq.email}</p>
                  </td>
                  <td className="px-4 py-3 text-xs">{inq.owner?.name || "Owner"}</td>
                  <td className="max-w-[180px] truncate px-4 py-3 text-xs font-medium">{inq.property?.title || "Listing"}</td>
                  <td className="px-4 py-3 text-xs">
                    <span className="rounded-full bg-blue-50 px-2 py-0.5 font-semibold capitalize text-blue-700">{inq.status}</span>{" "}
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 font-semibold capitalize text-slate-700">{(inq.adminStatus || "new").replace("_", " ")}</span>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-500">{formatDate(inq.createdAt)}</td>
                  <td className="px-4 py-3 text-right">
                    <button type="button" onClick={() => openDetails(inq._id)} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold hover:bg-slate-100"><Eye size={13} /> View</button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="fixed inset-0 bg-slate-900/50" onClick={() => setSelected(null)} />
          <div className="relative z-10 w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between">
              <h3 className="text-lg font-bold text-slate-900">Inquiry Details</h3>
              <button type="button" onClick={() => setSelected(null)} aria-label="Close"><X size={18} /></button>
            </div>
            <div className="mt-3 space-y-2 text-xs">
              <p><strong>Property:</strong> {selected.property?.title}</p>
              <p><strong>Buyer:</strong> {selected.name} ({selected.email})</p>
              <p><strong>Owner:</strong> {selected.owner?.name} ({selected.owner?.email})</p>
              <p className="rounded-xl bg-slate-50 p-3 text-slate-700">{selected.message}</p>
            </div>
            <div className="mt-4 space-y-3 border-t border-slate-100 pt-4">
              <div>
                <label htmlFor="admin-inq-status" className="block text-xs font-semibold text-slate-700">Admin Tracking Status</label>
                <select id="admin-inq-status" value={trackStatus} onChange={(e) => setTrackStatus(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm">
                  <option value="new">New</option>
                  <option value="contacted">Contacted</option>
                  <option value="in_progress">In Progress</option>
                  <option value="closed">Closed</option>
                </select>
              </div>
              <div>
                <label htmlFor="admin-inq-notes" className="block text-xs font-semibold text-slate-700">Internal Admin Notes</label>
                <textarea id="admin-inq-notes" rows={2} value={trackNotes} onChange={(e) => setTrackNotes(e.target.value)} maxLength={500} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setSelected(null)} className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold">Cancel</button>
                <button type="button" disabled={busy} onClick={handleSaveTracking} className="rounded-xl bg-blue-700 px-4 py-2 text-xs font-semibold text-white">Save Tracking</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminInquiriesTab;
