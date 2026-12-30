import { useEffect, useState } from "react";
import {
  AlertCircle,
  Ban,
  CheckCircle2,
  Eye,
  Search,
  Unlock,
  X,
} from "lucide-react";
import {
  blockAdminUser,
  getAdminUserById,
  getAdminUsers,
  unblockAdminUser,
} from "../../services/adminService";
import { formatDate } from "../buyer/propertyFormatters";
import { useAuth } from "../../context/AuthContext";

const AdminUsersTab = ({ variant = "buyer" }) => {
  const isOwnerMode = variant === "owner";
  const targetRole = isOwnerMode ? "owner" : "buyer";
  const { user: currentAdmin } = useAuth();
  const [users, setUsers] = useState([]);
  const [pagination, setPagination] = useState({ currentPage: 1, totalPages: 1, totalItems: 0 });
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [role, setRole] = useState(targetRole);
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState({ type: "", text: "" });
  const [refreshKey, setRefreshKey] = useState(0);

  const [detailData, setDetailData] = useState(null);
  const [blockTarget, setBlockTarget] = useState(null);
  const [blockReason, setBlockReason] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const data = await getAdminUsers({
          page,
          limit: 10,
          role: targetRole,
          ...(search.trim() ? { search: search.trim() } : {}),
          ...(status ? { status } : {}),
        });
        if (!active) return;
        setUsers(data.users || []);
        setPagination(data.pagination || { currentPage: page, totalPages: 1, totalItems: 0 });
        setError("");
      } catch (err) {
        if (!active) return;
        setError(err.response?.data?.message || "Failed to load users.");
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => { active = false; };
  }, [page, search, role, status, refreshKey, targetRole]);

  const openDetails = async (id) => {
    try {
      const data = await getAdminUserById(id);
      setDetailData(data);
    } catch (err) {
      setFeedback({ type: "error", text: err.response?.data?.message || "Failed to load user details." });
    }
  };

  const confirmBlock = async () => {
    if (!blockTarget) return;
    if (!blockReason.trim()) {
      setFeedback({ type: "error", text: "Please provide a reason for blocking." });
      return;
    }
    setBusy(true);
    try {
      await blockAdminUser(blockTarget._id, blockReason.trim());
      setFeedback({ type: "success", text: `Blocked ${blockTarget.name}.` });
      setBlockTarget(null);
      setBlockReason("");
      setLoading(true);
      setRefreshKey((k) => k + 1);
    } catch (err) {
      setFeedback({ type: "error", text: err.response?.data?.message || "Failed to block user." });
    } finally {
      setBusy(false);
    }
  };

  const handleUnblock = async (target) => {
    setBusy(true);
    try {
      await unblockAdminUser(target._id, "Unblocked by admin");
      setFeedback({ type: "success", text: `Unblocked ${target.name}.` });
      setLoading(true);
      setRefreshKey((k) => k + 1);
    } catch (err) {
      setFeedback({ type: "error", text: err.response?.data?.message || "Failed to unblock user." });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-display text-2xl font-bold text-[#252525]">
          {isOwnerMode ? "Owner Management" : "Buyer Management"}
        </h2>
        <p className="text-xs text-[#777777]">
          {isOwnerMode
            ? `Search, inspect, and moderate Owner accounts (${pagination.totalItems} total).`
            : `Search, inspect, and moderate Buyer accounts (${pagination.totalItems} total).`}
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

      {/* Filters */}
      <div className="flex flex-wrap gap-3 rounded-2xl border border-slate-200 bg-white p-4">
        <div className="relative min-w-[200px] flex-1">
          <Search size={15} className="absolute left-3 top-2.5 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => { setLoading(true); setPage(1); setSearch(e.target.value); }}
            placeholder="Search by name or email..."
            className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-3 text-sm outline-none focus:border-blue-500"
          />
        </div>
        <select
          value={role}
          onChange={(e) => { setLoading(true); setPage(1); setRole(e.target.value); }}
          aria-label="Filter by role"
          className="rounded-xl border border-[#E9E5DE] bg-white px-3 py-2 text-sm text-[#252525] focus:border-[#B59A70] focus:outline-none"
        >
          <option value={targetRole}>{isOwnerMode ? "Owner" : "Buyer"}</option>
        </select>
        <select
          value={status}
          onChange={(e) => { setLoading(true); setPage(1); setStatus(e.target.value); }}
          aria-label="Filter by status"
          className="rounded-xl border border-[#E9E5DE] bg-white px-3 py-2 text-sm text-[#252525] focus:border-[#B59A70] focus:outline-none"
        >
          <option value="">All Status</option>
          <option value="active">Active</option>
          <option value="blocked">Blocked</option>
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
              <th className="px-4 py-3">User</th>
              <th className="px-4 py-3">Role</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Joined</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr><td colSpan={5} className="px-4 py-8 text-center text-xs text-slate-400">Loading users...</td></tr>
            ) : users.length === 0 ? (
              <tr><td colSpan={5} className="px-4 py-8 text-center text-xs text-slate-500">No matching users found.</td></tr>
            ) : (
              users.map((u) => {
                const isSelf = String(u._id) === String(currentAdmin?.id || currentAdmin?._id);
                return (
                  <tr key={u._id} className="hover:bg-slate-50/60">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">{u.name}</p>
                      <p className="text-xs text-slate-500">{u.email}</p>
                    </td>
                    <td className="px-4 py-3">
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold capitalize text-slate-700">{u.role}</span>
                    </td>
                    <td className="px-4 py-3">
                      {u.isBlocked ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-semibold text-red-700">
                          <Ban size={12} /> Blocked
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                          <CheckCircle2 size={12} /> Active
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">{formatDate(u.createdAt)}</td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openDetails(u._id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                        >
                          <Eye size={13} /> View
                        </button>
                        {!isSelf && u.role !== "admin" && (
                          u.isBlocked ? (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleUnblock(u)}
                              className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                            >
                              <Unlock size={13} /> Unblock
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => { setBlockTarget(u); setBlockReason(""); }}
                              className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700 hover:bg-red-100"
                            >
                              <Ban size={13} /> Block
                            </button>
                          )
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {pagination.totalPages > 1 && (
        <div className="flex items-center justify-center gap-3 text-xs">
          <button type="button" disabled={page <= 1} onClick={() => { setLoading(true); setPage((p) => p - 1); }} className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-semibold disabled:opacity-40">Previous</button>
          <span className="text-slate-600">Page {pagination.currentPage} of {pagination.totalPages}</span>
          <button type="button" disabled={page >= pagination.totalPages} onClick={() => { setLoading(true); setPage((p) => p + 1); }} className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-semibold disabled:opacity-40">Next</button>
        </div>
      )}

      {/* Block Modal */}
      {blockTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="fixed inset-0 bg-slate-900/50" onClick={() => !busy && setBlockTarget(null)} />
          <div className="relative z-10 w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <h3 className="text-lg font-bold text-slate-900">Block {blockTarget.name}?</h3>
            <p className="mt-1 text-xs text-slate-500">This prevents login and protected actions without deleting historical data.</p>
            <label htmlFor="block-reason" className="mt-4 block text-xs font-semibold text-slate-700">Reason (required)</label>
            <textarea
              id="block-reason"
              rows={3}
              value={blockReason}
              onChange={(e) => setBlockReason(e.target.value)}
              maxLength={500}
              placeholder="Explain why this account is being blocked..."
              className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" onClick={() => setBlockTarget(null)} className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold">Cancel</button>
              <button type="button" disabled={busy} onClick={confirmBlock} className="rounded-xl bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-60">
                {busy ? "Blocking..." : "Confirm Block"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* User Details Modal */}
      {detailData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="fixed inset-0 bg-slate-900/50" onClick={() => setDetailData(null)} />
          <div className="relative z-10 max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-lg font-bold text-slate-900">{detailData.user.name}</h3>
                <p className="text-xs text-slate-500">{detailData.user.email}</p>
              </div>
              <button type="button" onClick={() => setDetailData(null)} aria-label="Close"><X size={18} /></button>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl bg-slate-50 p-3"><p className="text-slate-500">Role</p><p className="font-semibold capitalize">{detailData.user.role}</p></div>
              <div className="rounded-xl bg-slate-50 p-3"><p className="text-slate-500">Status</p><p className="font-semibold">{detailData.user.isBlocked ? "Blocked" : "Active"}</p></div>
              <div className="rounded-xl bg-slate-50 p-3"><p className="text-slate-500">Phone</p><p className="font-semibold">{detailData.user.phone || "Not provided"}</p></div>
              <div className="rounded-xl bg-slate-50 p-3"><p className="text-slate-500">Registered</p><p className="font-semibold">{formatDate(detailData.user.createdAt)}</p></div>
            </div>
            {detailData.user.isBlocked && detailData.user.blockReason && (
              <div className="mt-3 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800">
                <strong>Block Reason:</strong> {detailData.user.blockReason}
              </div>
            )}
            {detailData.ownerSummary && (
              <div className="mt-4 rounded-xl border border-slate-200 p-4 text-xs">
                <p className="font-bold text-slate-800">Owner Summary</p>
                <p className="mt-1 text-slate-600">
                  {detailData.ownerSummary.totalProperties} listings · {detailData.ownerSummary.approved} approved · {detailData.ownerSummary.pending} pending · {detailData.ownerSummary.rejected} rejected
                </p>
              </div>
            )}
            {detailData.buyerSummary && (
              <div className="mt-4 rounded-xl border border-slate-200 p-4 text-xs">
                <p className="font-bold text-slate-800">Buyer Summary</p>
                <p className="mt-1 text-slate-600">
                  {detailData.buyerSummary.inquiries} inquiries · {detailData.buyerSummary.favorites} favorites · {detailData.buyerSummary.recentlyViewedCount} viewed · {detailData.buyerSummary.searchHistoryCount} searches
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminUsersTab;
