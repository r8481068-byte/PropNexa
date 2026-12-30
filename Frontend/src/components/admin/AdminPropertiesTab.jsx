import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertCircle,
  BadgeCheck,
  Building2,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  ImageOff,
  KeyRound,
  MapPin,
  RotateCcw,
  Scale,
  Search,
  Tag,
  Trash2,
  X,
  XCircle,
} from "lucide-react";
import {
  adminApproveProperty,
  adminRejectProperty,
  adminRemoveProperty,
  getAdminProperties,
} from "../../services/adminService";
import { OWNER_PROPERTY_CATEGORIES } from "../../data/ownerPropertyCategories";
import {
  INDIAN_STATES_AND_UTS,
  getDistrictsForState,
} from "../../data/indianStatesAndDistricts";
import { formatPrice } from "../buyer/propertyFormatters";
import { useCompare } from "../../context/CompareContext";

const LISTING_TYPE_OPTIONS = [
  { value: "", label: "All Types" },
  { value: "sale", label: "Sell Property" },
  { value: "rent", label: "Rent Property" },
];

const PAGE_LIMIT = 20;

const EMPTY_STATS = {
  total: 0,
  approved: 0,
  pending: 0,
  rejected: 0,
  sale: 0,
  rent: 0,
  sold: 0,
  rented: 0,
  available: 0,
};

const AdminPropertiesTab = () => {
  const { isSelected: isInCompare, toggleCompare } = useCompare();

  const [visibleProperties, setVisibleProperties] = useState([]);
  const [dynamicStats, setDynamicStats] = useState(EMPTY_STATS);
  const [totalServerItems, setTotalServerItems] = useState(0);
  const [pagination, setPagination] = useState({
    currentPage: 1,
    totalPages: 1,
    totalItems: 0,
    limit: PAGE_LIMIT,
  });

  // Filters
  const [category, setCategory] = useState("All");
  const [stateFilter, setStateFilter] = useState("");
  const [districtFilter, setDistrictFilter] = useState("");
  const [addressDraft, setAddressDraft] = useState("");
  const [addressQuery, setAddressQuery] = useState("");
  const [listingType, setListingType] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState({ type: "", text: "" });
  const [refreshKey, setRefreshKey] = useState(0);

  const [modalAction, setModalAction] = useState(null); // { type: "approve"|"reject"|"remove", prop }
  const [reason, setReason] = useState("");
  const [modalError, setModalError] = useState("");
  const [busy, setBusy] = useState(false);

  // Server-side paginated GET /api/admin/properties with filters & $facet stats (no 500-record cap)
  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const params = {
          page,
          limit: PAGE_LIMIT,
          includeStats: "true",
        };
        if (category !== "All") params.propertySubtype = category;
        if (stateFilter) params.state = stateFilter;
        if (districtFilter) params.district = districtFilter;
        if (addressQuery) params.search = addressQuery;
        if (listingType) params.listingType = listingType;
        if (statusFilter) params.status = statusFilter;

        const res = await getAdminProperties(params);
        if (!active) return;

        setVisibleProperties(res.properties || []);
        setPagination(
          res.pagination || {
            currentPage: page,
            totalPages: 1,
            totalItems: (res.properties || []).length,
            limit: PAGE_LIMIT,
          }
        );
        setDynamicStats(res.stats || EMPTY_STATS);
        setTotalServerItems(
          res.totalActiveProperties ?? res.pagination?.totalItems ?? 0
        );
        setError("");
      } catch (err) {
        if (!active) return;
        setError(err.response?.data?.message || "Failed to load properties.");
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [
    page,
    category,
    stateFilter,
    districtFilter,
    addressQuery,
    listingType,
    statusFilter,
    refreshKey,
  ]);

  const districtOptions = useMemo(
    () => getDistrictsForState(stateFilter),
    [stateFilter]
  );

  const handleStateChange = (nextState) => {
    setLoading(true);
    setStateFilter(nextState);
    setPage(1);
    const valid = getDistrictsForState(nextState);
    if (
      districtFilter &&
      !valid.some((d) => d.toLowerCase() === districtFilter.toLowerCase())
    ) {
      setDistrictFilter("");
    }
  };

  const handleClearAll = () => {
    setLoading(true);
    setCategory("All");
    setStateFilter("");
    setDistrictFilter("");
    setAddressDraft("");
    setAddressQuery("");
    setListingType("");
    setStatusFilter("");
    setPage(1);
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setLoading(true);
    setAddressQuery(addressDraft.trim());
    setPage(1);
  };

  const handleStatCardClick = (key) => {
    setLoading(true);
    setPage(1);
    if (key === "sale" || key === "rent") {
      setListingType((prev) => (prev === key ? "" : key));
      return;
    }
    setStatusFilter((prev) => (prev === key ? "" : key));
  };

  const confirmAction = async () => {
    if (!modalAction) return;
    const { type, prop } = modalAction;
    if ((type === "reject" || type === "remove") && !reason.trim()) {
      setModalError("A reason is required for this action.");
      return;
    }

    setBusy(true);
    setModalError("");
    try {
      if (type === "approve") await adminApproveProperty(prop._id);
      if (type === "reject") await adminRejectProperty(prop._id, reason.trim());
      if (type === "remove") await adminRemoveProperty(prop._id, reason.trim());
      setFeedback({
        type: "success",
        text: `Property "${prop.title}" ${
          type === "approve"
            ? "approved"
            : type === "reject"
              ? "rejected"
              : "removed"
        }.`,
      });
      setModalAction(null);
      setReason("");
      setLoading(true);
      setRefreshKey((k) => k + 1);
    } catch (err) {
      setModalError(err.response?.data?.message || "Action failed.");
    } finally {
      setBusy(false);
    }
  };

  const statCards = [
    { key: "", label: "Total Listings", value: dynamicStats.total, icon: Building2 },
    { key: "approved", label: "Approved", value: dynamicStats.approved, icon: CheckCircle2 },
    { key: "pending", label: "Pending", value: dynamicStats.pending, icon: Clock },
    { key: "rejected", label: "Rejected", value: dynamicStats.rejected, icon: XCircle },
    { key: "sale", label: "For Sale", value: dynamicStats.sale, icon: Tag },
    { key: "rent", label: "For Rent", value: dynamicStats.rent, icon: KeyRound },
    { key: "sold", label: "Sold", value: dynamicStats.sold, icon: Tag },
    { key: "rented", label: "Rented", value: dynamicStats.rented, icon: KeyRound },
    { key: "available", label: "Available", value: dynamicStats.available, icon: BadgeCheck },
  ];

  const hasFilters =
    category !== "All" ||
    Boolean(stateFilter) ||
    Boolean(districtFilter) ||
    Boolean(addressQuery) ||
    Boolean(listingType) ||
    Boolean(statusFilter);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#252525]">
            Property Management
          </h2>
          <p className="text-xs text-[#777777]">
            Filter, review, approve, reject, or soft-remove listings ({totalServerItems} total active in backend).
          </p>
        </div>
        {hasFilters && (
          <button
            type="button"
            onClick={handleClearAll}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E9E5DE] bg-[#FFFFFF] px-3.5 py-2 text-xs font-semibold text-[#252525] transition hover:border-[#B59A70]"
          >
            <RotateCcw size={13} /> Clear All Filters
          </button>
        )}
      </div>

      {feedback.text && (
        <div
          role={feedback.type === "error" ? "alert" : "status"}
          className={`flex items-center justify-between rounded-xl border px-4 py-2.5 text-xs font-medium ${
            feedback.type === "error"
              ? "border-rose-200 bg-rose-50 text-rose-800"
              : "border-emerald-200 bg-emerald-50 text-emerald-800"
          }`}
        >
          <span>{feedback.text}</span>
          <button
            type="button"
            onClick={() => setFeedback({ type: "", text: "" })}
            aria-label="Dismiss"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* A. Filters Panel */}
      <form
        onSubmit={handleSearchSubmit}
        className="space-y-4 rounded-2xl border border-[#E9E5DE] bg-[#FFFFFF] p-4 shadow-2xs"
      >
        {/* Horizontal Category Selector */}
        <div>
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-[#777777]">
            Property Category
          </p>
          <div className="flex gap-2 overflow-x-auto pb-1.5">
            {["All", ...OWNER_PROPERTY_CATEGORIES.map((c) => c.value)].map((cat) => {
              const active = category === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    setLoading(true);
                    setCategory(cat);
                    setPage(1);
                  }}
                  className={`shrink-0 rounded-lg border px-3.5 py-1.5 text-xs font-semibold transition ${
                    active
                      ? "border-[#B59A70] bg-[#B59A70] text-white"
                      : "border-[#E9E5DE] bg-[#F7F5F0] text-[#252525] hover:border-[#B59A70]"
                  }`}
                >
                  {cat === "All" ? "All Categories" : cat}
                </button>
              );
            })}
          </div>
        </div>

        {/* Location & Address Filters */}
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          <div className="md:col-span-3">
            <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-[#777777]">
              State / UT
            </label>
            <select
              value={stateFilter}
              onChange={(e) => handleStateChange(e.target.value)}
              className="w-full rounded-lg border border-[#E9E5DE] bg-[#FFFFFF] px-3 py-2 text-sm text-[#252525] focus:border-[#B59A70] focus:outline-none"
            >
              <option value="">All States &amp; UTs</option>
              {INDIAN_STATES_AND_UTS.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3">
            <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-[#777777]">
              District
            </label>
            <select
              value={districtFilter}
              disabled={!stateFilter}
              onChange={(e) => {
                setLoading(true);
                setDistrictFilter(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-lg border border-[#E9E5DE] bg-[#FFFFFF] px-3 py-2 text-sm text-[#252525] focus:border-[#B59A70] focus:outline-none disabled:cursor-not-allowed disabled:bg-[#F7F5F0] disabled:text-[#777777]"
            >
              <option value="">
                {stateFilter ? `All Districts in ${stateFilter}` : "Select State First"}
              </option>
              {districtOptions.map((dist) => (
                <option key={dist} value={dist}>
                  {dist}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-4">
            <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-[#777777]">
              Short Address / PIN Code / Title / Owner
            </label>
            <input
              type="text"
              value={addressDraft}
              onChange={(e) => setAddressDraft(e.target.value)}
              placeholder="e.g., Sector 62, Noida, 201301"
              className="w-full rounded-lg border border-[#E9E5DE] bg-[#FFFFFF] px-3 py-2 text-sm text-[#252525] focus:border-[#B59A70] focus:outline-none"
            />
          </div>

          <div className="flex items-end gap-2 md:col-span-2">
            <button
              type="submit"
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#252525] px-3 py-2 text-sm font-semibold text-white transition hover:bg-[#B59A70]"
            >
              <Search size={14} /> Search
            </button>
          </div>
        </div>

        {/* Listing Type */}
        <div className="flex flex-wrap items-center gap-2 border-t border-[#E9E5DE] pt-3">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[#777777]">
            Listing Type:
          </span>
          {LISTING_TYPE_OPTIONS.map((opt) => (
            <button
              key={opt.label}
              type="button"
              onClick={() => {
                setLoading(true);
                setListingType(opt.value);
                setPage(1);
              }}
              className={`rounded-lg border px-3.5 py-1.5 text-xs font-semibold transition ${
                listingType === opt.value
                  ? "border-[#252525] bg-[#252525] text-white"
                  : "border-[#E9E5DE] bg-[#F7F5F0] text-[#252525] hover:border-[#B59A70]"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </form>

      {/* B. All 9 Dynamic Property Statistics Cards */}
      <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-5 lg:grid-cols-9">
        {statCards.map(({ key, label, value, icon: Icon }) => {
          const active =
            key === "sale" || key === "rent"
              ? listingType === key
              : statusFilter === key;
          return (
            <button
              key={label}
              type="button"
              onClick={() => handleStatCardClick(key)}
              className={`flex flex-col items-center rounded-xl border px-2.5 py-3 text-center transition ${
                active
                  ? "border-[#B59A70] bg-[#F2EEE6]"
                  : "border-[#E9E5DE] bg-[#FFFFFF] hover:border-[#B59A70]"
              }`}
            >
              <Icon size={15} className="text-[#B59A70]" />
              <p className="mt-1 font-display text-lg font-bold text-[#252525]">
                {loading ? "—" : value}
              </p>
              <p className="text-[10px] font-semibold text-[#777777]">{label}</p>
            </button>
          );
        })}
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          <AlertCircle size={16} /> {error}
        </div>
      )}

      {/* C. Property Cards Grid */}
      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-52 animate-pulse rounded-2xl border border-[#E9E5DE] bg-[#FFFFFF]"
            />
          ))}
        </div>
      ) : visibleProperties.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#E9E5DE] bg-[#FFFFFF] px-6 py-14 text-center">
          <Building2 size={30} className="mx-auto text-[#B59A70]" />
          <p className="mt-3 font-display text-lg font-bold text-[#252525]">
            No Matching Properties
          </p>
          <p className="mt-1 text-xs text-[#777777]">
            Try adjusting or clearing your active filters.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {visibleProperties.map((p) => {
            const inCompare = isInCompare(p._id);
            const pricePerSqft =
              p.listingType === "sale" &&
              Number(p.price) > 0 &&
              Number(p.area) > 0 &&
              String(p.areaUnit || "sqft").toLowerCase() === "sqft"
                ? Math.round(Number(p.price) / Number(p.area))
                : null;

            return (
              <article
                key={p._id}
                className="flex flex-col overflow-hidden rounded-2xl border border-[#E9E5DE] bg-[#FFFFFF] shadow-2xs transition hover:border-[#B59A70] sm:flex-row"
              >
                <div className="relative h-48 shrink-0 bg-[#F7F5F0] sm:h-auto sm:w-48">
                  {p.images?.[0]?.url ? (
                    <img
                      src={p.images[0].url}
                      alt={p.title}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-[#777777]">
                      <ImageOff size={22} />
                    </div>
                  )}

                  <span
                    className={`absolute left-2.5 top-2.5 rounded-full border px-2.5 py-0.5 text-[10px] font-bold capitalize shadow-2xs ${
                      p.status === "approved"
                        ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                        : p.status === "pending"
                          ? "border-amber-200 bg-amber-50 text-amber-800"
                          : "border-rose-200 bg-rose-50 text-rose-800"
                    }`}
                  >
                    {p.status === "approved" ? "Admin Verified" : p.status}
                  </span>
                </div>

                <div className="flex min-w-0 flex-1 flex-col p-4">
                  <div className="flex items-center justify-between gap-2 text-[10px] font-semibold uppercase tracking-wider">
                    <span className="truncate text-[#B59A70]">
                      {p.propertySubtype || p.propertyType}
                    </span>
                    <span className="shrink-0 rounded bg-[#F2EEE6] px-2 py-0.5 text-[#252525]">
                      For {p.listingType === "rent" ? "Rent" : "Sale"}
                    </span>
                  </div>

                  <h3 className="mt-1 truncate font-display text-lg font-bold text-[#252525]">
                    {p.title}
                  </h3>

                  <p className="mt-0.5 flex items-center gap-1 truncate text-xs text-[#777777]">
                    <MapPin size={12} className="shrink-0 text-[#B59A70]" />
                    <span>
                      {[p.city, p.state].filter(Boolean).join(", ") || "Location unavailable"}
                    </span>
                  </p>

                  <div className="mt-2 flex flex-wrap items-baseline gap-x-2.5">
                    <p className="font-display text-xl font-bold text-[#252525]">
                      {formatPrice(p.price, p.listingType)}
                    </p>
                    {pricePerSqft && (
                      <span className="text-[11px] text-[#777777]">
                        ₹{pricePerSqft.toLocaleString("en-IN")}/sqft
                      </span>
                    )}
                  </div>

                  <p className="mt-1 text-[11px] text-[#777777]">
                    {p.area ? `${Number(p.area).toLocaleString("en-IN")} ${p.areaUnit || "sqft"} · ` : ""}
                    Owner: <strong className="text-[#252525]">{p.owner?.name || "Owner"}</strong>
                  </p>

                  {/* Actions */}
                  <div className="mt-auto flex flex-wrap items-center gap-1.5 border-t border-[#E9E5DE] pt-3">
                    <button
                      type="button"
                      disabled={p.status !== "approved"}
                      title={
                        p.status === "approved"
                          ? inCompare
                            ? "Remove from comparison"
                            : "Add to comparison"
                          : "Existing comparison API supports approved properties only"
                      }
                      onClick={() => toggleCompare(p)}
                      className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold transition disabled:cursor-not-allowed disabled:opacity-45 ${
                        inCompare
                          ? "border-[#B59A70] bg-[#B59A70] text-white"
                          : "border-[#E9E5DE] bg-[#FFFFFF] text-[#252525] hover:border-[#B59A70]"
                      }`}
                    >
                      <Scale size={12} /> {inCompare ? "Added" : "Compare"}
                    </button>

                    <Link
                      to={`/properties/${p._id}`}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#B59A70] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#252525]"
                    >
                      <Eye size={12} /> View Details
                    </Link>

                    {!p.isRemoved && p.status !== "approved" && (
                      <button
                        type="button"
                        onClick={() => {
                          setModalAction({ type: "approve", prop: p });
                          setReason("");
                          setModalError("");
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-100"
                      >
                        <CheckCircle2 size={12} /> Approve
                      </button>
                    )}

                    {!p.isRemoved && p.status !== "rejected" && (
                      <button
                        type="button"
                        onClick={() => {
                          setModalAction({ type: "reject", prop: p });
                          setReason("");
                          setModalError("");
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-100"
                      >
                        <XCircle size={12} /> Reject
                      </button>
                    )}

                    {!p.isRemoved && (
                      <button
                        type="button"
                        onClick={() => {
                          setModalAction({ type: "remove", prop: p });
                          setReason("");
                          setModalError("");
                        }}
                        aria-label={`Remove ${p.title}`}
                        className="ml-auto inline-flex items-center rounded-lg border border-[#E9E5DE] p-1 text-[#777777] hover:border-rose-300 hover:text-rose-700"
                      >
                        <Trash2 size={12} />
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* D. Server-Side Pagination Controls */}
      {!loading && pagination.totalPages > 1 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E9E5DE] bg-[#FFFFFF] px-4 py-3 text-xs text-[#777777]">
          <span>
            Page <strong className="text-[#252525]">{pagination.currentPage}</strong> of{" "}
            <strong className="text-[#252525]">{pagination.totalPages}</strong> (
            {pagination.totalItems} matching {pagination.totalItems === 1 ? "property" : "properties"})
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={pagination.currentPage <= 1}
              onClick={() => {
                setLoading(true);
                setPage((p) => Math.max(1, p - 1));
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-[#E9E5DE] bg-[#F7F5F0] px-3 py-1.5 font-semibold text-[#252525] transition hover:border-[#B59A70] disabled:cursor-not-allowed disabled:opacity-45"
            >
              <ChevronLeft size={14} /> Prev
            </button>
            <button
              type="button"
              disabled={pagination.currentPage >= pagination.totalPages}
              onClick={() => {
                setLoading(true);
                setPage((p) => Math.min(pagination.totalPages, p + 1));
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-[#E9E5DE] bg-[#F7F5F0] px-3 py-1.5 font-semibold text-[#252525] transition hover:border-[#B59A70] disabled:cursor-not-allowed disabled:opacity-45"
            >
              Next <ChevronRight size={14} />
            </button>
          </div>
        </div>
      )}

      {/* Action Confirmation Modal */}
      {modalAction && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div
            className="fixed inset-0 bg-[#252525]/55 backdrop-blur-xs"
            onClick={() => !busy && setModalAction(null)}
          />
          <div className="relative z-10 w-full max-w-md rounded-2xl border border-[#E9E5DE] bg-[#FFFFFF] p-6 shadow-xl">
            <h3 className="font-display text-xl font-bold capitalize text-[#252525]">
              {modalAction.type} Property
            </h3>
            <p className="mt-1 text-xs text-[#777777]">{modalAction.prop.title}</p>
            {(modalAction.type === "reject" || modalAction.type === "remove") && (
              <>
                <label
                  htmlFor="prop-action-reason"
                  className="mt-4 block text-xs font-semibold text-[#252525]"
                >
                  Reason (required)
                </label>
                <textarea
                  id="prop-action-reason"
                  rows={3}
                  value={reason}
                  onChange={(e) => {
                    setReason(e.target.value);
                    if (modalError) setModalError("");
                  }}
                  maxLength={500}
                  className="mt-1.5 w-full rounded-xl border border-[#E9E5DE] px-3 py-2 text-sm focus:border-[#B59A70] focus:outline-none"
                />
              </>
            )}
            {modalError && (
              <p
                role="alert"
                className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800"
              >
                {modalError}
              </p>
            )}
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setModalAction(null)}
                className="rounded-xl border border-[#E9E5DE] px-4 py-2 text-xs font-semibold text-[#252525]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={confirmAction}
                className={`rounded-xl px-4 py-2 text-xs font-semibold text-white disabled:opacity-60 ${
                  modalAction.type === "approve"
                    ? "bg-emerald-600"
                    : modalAction.type === "reject"
                      ? "bg-amber-600"
                      : "bg-rose-600"
                }`}
              >
                {busy ? "Processing..." : `Confirm ${modalAction.type}`}
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};

export default AdminPropertiesTab;
