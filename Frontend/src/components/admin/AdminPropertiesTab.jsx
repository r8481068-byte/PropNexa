import { useEffect, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  ImageOff,
  Search,
  Trash2,
  X,
  XCircle,
} from "lucide-react";
import {
  adminApproveProperty,
  adminRejectProperty,
  adminRemoveProperty,
  getAdminProperties,
  getAdminPropertyById,
} from "../../services/adminService";
import { formatDate, formatPrice } from "../buyer/propertyFormatters";

const AdminPropertiesTab = () => {
  const [properties, setProperties] = useState([]);
  const [pagination, setPagination] = useState({ currentPage: 1, totalPages: 1, totalItems: 0 });
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState({ type: "", text: "" });
  const [refreshKey, setRefreshKey] = useState(0);

  const [detailProp, setDetailProp] = useState(null);
  const [modalAction, setModalAction] = useState(null); // { type: "approve"|"reject"|"remove", prop }
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const data = await getAdminProperties({
          page,
          limit: 10,
          ...(search.trim() ? { search: search.trim() } : {}),
          ...(status === "removed" ? { includeRemoved: "only" } : status ? { status } : {}),
        });
        if (!active) return;
        setProperties(data.properties || []);
        setPagination(data.pagination || { currentPage: page, totalPages: 1, totalItems: 0 });
        setError("");
      } catch (err) {
        if (!active) return;
        setError(err.response?.data?.message || "Failed to load properties.");
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => { active = false; };
  }, [page, search, status, refreshKey]);

  const openDetails = async (id) => {
    try {
      const data = await getAdminPropertyById(id);
      setDetailProp(data.property);
    } catch (err) {
      setFeedback({ type: "error", text: err.response?.data?.message || "Failed to load property details." });
    }
  };

  const confirmAction = async () => {
    if (!modalAction) return;
    const { type, prop } = modalAction;
    if ((type === "reject" || type === "remove") && !reason.trim()) {
      setFeedback({ type: "error", text: "A reason is required for this action." });
      return;
    }

    setBusy(true);
    try {
      if (type === "approve") await adminApproveProperty(prop._id);
      if (type === "reject") await adminRejectProperty(prop._id, reason.trim());
      if (type === "remove") await adminRemoveProperty(prop._id, reason.trim());
      setFeedback({
        type: "success",
        text: `Property "${prop.title}" ${type === "approve" ? "approved" : type === "reject" ? "rejected" : "removed"}.`,
      });
      setModalAction(null);
      setReason("");
      setLoading(true);
      setRefreshKey((k) => k + 1);
    } catch (err) {
      setFeedback({ type: "error", text: err.response?.data?.message || "Action failed." });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Property Management</h2>
        <p className="text-xs text-slate-500">
          Review, approve, reject, or soft-remove listings ({pagination.totalItems} total).
        </p>
      </div>

      {feedback.text && (
        <div
          role={feedback.type === "error" ? "alert" : "status"}
          className={`flex items-center justify-between rounded-xl border px-4 py-2.5 text-xs font-medium ${
            feedback.type === "error"
              ? "border-red-200 bg-red-50 text-red-800"
              : "border-emerald-200 bg-emerald-50 text-emerald-800"
          }`}
        >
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
            placeholder="Search title, city, owner, or ID..."
            className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-3 text-sm outline-none focus:border-blue-500"
          />
        </div>
        <select
          value={status}
          onChange={(e) => { setLoading(true); setPage(1); setStatus(e.target.value); }}
          aria-label="Filter by property status"
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
        >
          <option value="">All Active Listings</option>
          <option value="pending">Pending</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
          <option value="sold">Sold</option>
          <option value="rented">Rented</option>
          <option value="removed">Removed</option>
        </select>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          <AlertCircle size={16} /> {error}
        </div>
      )}

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs">
        <table className="w-full min-w-[780px] text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-4 py-3">Property</th>
              <th className="px-4 py-3">Owner</th>
              <th className="px-4 py-3">Price</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr><td colSpan={5} className="px-4 py-8 text-center text-xs text-slate-400">Loading properties...</td></tr>
            ) : properties.length === 0 ? (
              <tr><td colSpan={5} className="px-4 py-8 text-center text-xs text-slate-500">No properties match this filter.</td></tr>
            ) : (
              properties.map((p) => (
                <tr key={p._id} className="hover:bg-slate-50/60">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <div className="h-11 w-14 shrink-0 overflow-hidden rounded-lg bg-slate-100">
                        {p.images?.[0]?.url ? (
                          <img src={p.images[0].url} alt={p.title} className="h-full w-full object-cover" />
                        ) : (
                          <div className="flex h-full items-center justify-center text-slate-400"><ImageOff size={15} /></div>
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="max-w-[220px] truncate font-semibold text-slate-900">{p.title}</p>
                        <p className="text-xs capitalize text-slate-500">{p.propertyType} · {p.listingType} · {p.city}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-xs">
                    <p className="font-medium text-slate-800">{p.owner?.name || "Owner"}</p>
                    <p className="text-slate-500">{p.owner?.email || ""}</p>
                  </td>
                  <td className="px-4 py-3 text-xs font-bold text-blue-700">{formatPrice(p.price, p.listingType)}</td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${
                      p.isRemoved
                        ? "bg-slate-200 text-slate-700"
                        : p.status === "approved"
                        ? "bg-emerald-50 text-emerald-700"
                        : p.status === "pending"
                        ? "bg-amber-50 text-amber-800"
                        : "bg-red-50 text-red-700"
                    }`}>
                      {p.isRemoved ? "Removed" : p.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button type="button" onClick={() => openDetails(p._id)} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-xs font-semibold hover:bg-slate-100"><Eye size={13} /> View</button>
                      {!p.isRemoved && p.status !== "approved" && (
                        <button type="button" onClick={() => { setModalAction({ type: "approve", prop: p }); setReason(""); }} className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"><CheckCircle2 size={13} /> Approve</button>
                      )}
                      {!p.isRemoved && p.status !== "rejected" && (
                        <button type="button" onClick={() => { setModalAction({ type: "reject", prop: p }); setReason(""); }} className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2 py-1 text-xs font-semibold text-amber-800 hover:bg-amber-100"><XCircle size={13} /> Reject</button>
                      )}
                      {!p.isRemoved && (
                        <button type="button" onClick={() => { setModalAction({ type: "remove", prop: p }); setReason(""); }} className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2 py-1 text-xs font-semibold text-red-700 hover:bg-red-100"><Trash2 size={13} /> Remove</button>
                      )}
                    </div>
                  </td>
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

      {/* Action Modal */}
      {modalAction && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="fixed inset-0 bg-slate-900/50" onClick={() => !busy && setModalAction(null)} />
          <div className="relative z-10 w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <h3 className="text-lg font-bold capitalize text-slate-900">{modalAction.type} Property</h3>
            <p className="mt-1 text-xs text-slate-600">{modalAction.prop.title}</p>
            {(modalAction.type === "reject" || modalAction.type === "remove") && (
              <>
                <label htmlFor="prop-action-reason" className="mt-4 block text-xs font-semibold text-slate-700">Reason (required)</label>
                <textarea
                  id="prop-action-reason"
                  rows={3}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  maxLength={500}
                  className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </>
            )}
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" onClick={() => setModalAction(null)} className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold">Cancel</button>
              <button
                type="button"
                disabled={busy}
                onClick={confirmAction}
                className={`rounded-xl px-4 py-2 text-xs font-semibold text-white disabled:opacity-60 ${
                  modalAction.type === "approve" ? "bg-emerald-600" : modalAction.type === "reject" ? "bg-amber-600" : "bg-red-600"
                }`}
              >
                {busy ? "Processing..." : `Confirm ${modalAction.type}`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Property Details & Verification History Modal */}
      {detailProp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="fixed inset-0 bg-slate-900/50" onClick={() => setDetailProp(null)} />
          <div className="relative z-10 max-h-[85vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-lg font-bold text-slate-900">{detailProp.title}</h3>
                <p className="text-xs text-slate-500">{detailProp.city}, {detailProp.state} · {formatPrice(detailProp.price, detailProp.listingType)}</p>
              </div>
              <button type="button" onClick={() => setDetailProp(null)} aria-label="Close"><X size={18} /></button>
            </div>
            <p className="mt-3 text-xs leading-5 text-slate-700">{detailProp.description}</p>
            {detailProp.rejectionReason && (
              <div className="mt-3 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800">
                <strong>Rejection / Removal Reason:</strong> {detailProp.rejectionReason}
              </div>
            )}
            <div className="mt-4">
              <p className="text-xs font-bold text-slate-800">Verification History</p>
              {(detailProp.verificationHistory || []).length === 0 ? (
                <p className="mt-1 text-xs text-slate-500">No verification entries recorded yet.</p>
              ) : (
                <ul className="mt-2 space-y-2 text-xs">
                  {detailProp.verificationHistory.map((h, i) => (
                    <li key={i} className="rounded-lg bg-slate-50 px-3 py-2">
                      <span className="font-semibold capitalize">{h.action}</span> by {h.admin?.name || "Admin"} · {formatDate(h.timestamp)}
                      {h.reason && <p className="text-slate-600">{h.reason}</p>}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminPropertiesTab;
