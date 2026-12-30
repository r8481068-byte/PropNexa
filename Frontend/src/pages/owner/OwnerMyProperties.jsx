import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  Building2,
  PlusSquare,
  Search,
  RotateCcw,
  LayoutGrid,
  List,
  MapPin,
  Edit3,
  Trash2,
  Eye,
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Video,
  Camera,
  X,
  BedDouble,
  Bath,
  Maximize,
  Sofa,
  Scale,
  Clock,
  Tag,
  KeyRound,
} from "lucide-react";
import {
  deleteProperty,
  getOwnerProperties,
} from "../../services/propertyService";
import {
  OWNER_PROPERTY_CATEGORIES,
  getStatusMeta,
} from "../../data/ownerPropertyCategories";
import {
  INDIAN_STATES_AND_UTS,
  getDistrictsForState,
} from "../../data/indianStatesAndDistricts";
import { formatPrice } from "../../components/buyer/propertyFormatters";
import { useCompare } from "../../context/CompareContext";

const SORT_CHOICES = [
  { value: "newest", label: "Newest First" },
  { value: "oldest", label: "Oldest First" },
  { value: "price-low", label: "Price: Low to High" },
  { value: "price-high", label: "Price: High to Low" },
  { value: "title-asc", label: "Title: A to Z" },
];

const LISTING_TYPE_OPTIONS = [
  { value: "", label: "All Types" },
  { value: "sale", label: "Sell Property" },
  { value: "rent", label: "Rent Property" },
];

const OwnerMyProperties = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const { isSelected: isInCompare, toggleCompare } = useCompare();

  const [properties, setProperties] = useState([]);
  const [totalListings, setTotalListings] = useState(0);
  const [overallTotalProperties, setOverallTotalProperties] = useState(0);
  const [statusCounts, setStatusCounts] = useState({
    all: 0,
    pending: 0,
    approved: 0,
    rejected: 0,
    sold: 0,
    rented: 0,
  });
  const [pagination, setPagination] = useState({
    currentPage: 1,
    totalPages: 0,
    totalProperties: 0,
    limit: 12,
    hasNextPage: false,
    hasPrevPage: false,
  });

  // Applied filters (URL-synced)
  const [category, setCategory] = useState(searchParams.get("category") || "All");
  const [listingType, setListingType] = useState(searchParams.get("listingType") || "");
  const [status, setStatus] = useState(searchParams.get("status") || "");
  const [stateFilter, setStateFilter] = useState(searchParams.get("state") || "");
  const [districtFilter, setDistrictFilter] = useState(searchParams.get("district") || "");
  const [addressQuery, setAddressQuery] = useState(searchParams.get("address") || "");
  const [addressDraft, setAddressDraft] = useState(searchParams.get("address") || "");
  const [sort, setSort] = useState(searchParams.get("sort") || "newest");
  const [page, setPage] = useState(Number(searchParams.get("page")) || 1);
  const [viewMode, setViewMode] = useState("grid");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  // Complete dependent district list for selected State / UT
  const districtOptions = useMemo(
    () => getDistrictsForState(stateFilter),
    [stateFilter]
  );

  // Full horizontal scrollable category pills (All + all 21 supported categories)
  const categoryPills = useMemo(
    () => ["All", ...OWNER_PROPERTY_CATEGORIES.map((c) => c.value)],
    []
  );

  const loadProperties = useCallback(async () => {
    try {
      const params = {
        page,
        limit: 12,
        sort,
      };
      if (category && category !== "All") params.category = category;
      if (listingType) params.listingType = listingType;
      if (status) params.status = status;
      if (stateFilter) params.state = stateFilter;
      if (districtFilter) params.district = districtFilter;
      if (addressQuery.trim()) params.address = addressQuery.trim();

      const data = await getOwnerProperties(params);
      setProperties(data.properties || []);
      setTotalListings(data.totalListings || 0);
      if (typeof data.overallTotalProperties === "number") {
        setOverallTotalProperties(data.overallTotalProperties);
      }
      if (data.statusCounts) setStatusCounts(data.statusCounts);
      if (data.pagination) setPagination(data.pagination);
      setError("");
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to load your property listings."
      );
    } finally {
      setLoading(false);
    }
  }, [category, listingType, status, stateFilter, districtFilter, addressQuery, sort, page]);

  useEffect(() => {
    let active = true;
    const run = async () => {
      try {
        const params = {
          page,
          limit: 12,
          sort,
        };
        if (category && category !== "All") params.category = category;
        if (listingType) params.listingType = listingType;
        if (status) params.status = status;
        if (stateFilter) params.state = stateFilter;
        if (districtFilter) params.district = districtFilter;
        if (addressQuery.trim()) params.address = addressQuery.trim();

        const data = await getOwnerProperties(params);
        if (!active) return;
        setProperties(data.properties || []);
        setTotalListings(data.totalListings || 0);
        if (typeof data.overallTotalProperties === "number") {
          setOverallTotalProperties(data.overallTotalProperties);
        }
        if (data.statusCounts) setStatusCounts(data.statusCounts);
        if (data.pagination) setPagination(data.pagination);
        setError("");
      } catch (err) {
        if (!active) return;
        setError(
          err.response?.data?.message || "Unable to load your property listings."
        );
      } finally {
        if (active) setLoading(false);
      }
    };
    run();
    return () => {
      active = false;
    };
  }, [category, listingType, status, stateFilter, districtFilter, addressQuery, sort, page]);

  // Keep URL query params in sync
  useEffect(() => {
    const next = new URLSearchParams();
    if (category && category !== "All") next.set("category", category);
    if (listingType) next.set("listingType", listingType);
    if (status) next.set("status", status);
    if (stateFilter) next.set("state", stateFilter);
    if (districtFilter) next.set("district", districtFilter);
    if (addressQuery.trim()) next.set("address", addressQuery.trim());
    if (sort && sort !== "newest") next.set("sort", sort);
    if (page > 1) next.set("page", String(page));
    setSearchParams(next, { replace: true });
  }, [
    category,
    listingType,
    status,
    stateFilter,
    districtFilter,
    addressQuery,
    sort,
    page,
    setSearchParams,
  ]);

  const handleCategoryChange = (nextCat) => {
    setLoading(true);
    setCategory(nextCat);
    setPage(1);
  };

  const handleListingTypeChange = (nextType) => {
    setLoading(true);
    setListingType(nextType);
    setPage(1);
  };

  const handleStateChange = (nextState) => {
    setLoading(true);
    setStateFilter(nextState);
    // Reset incompatible district when state changes
    const nextDistricts = getDistrictsForState(nextState);
    if (
      districtFilter &&
      !nextDistricts.some((d) => d.toLowerCase() === districtFilter.toLowerCase())
    ) {
      setDistrictFilter("");
    }
    setPage(1);
  };

  const handleDistrictChange = (nextDistrict) => {
    setLoading(true);
    setDistrictFilter(nextDistrict);
    setPage(1);
  };

  const handleStatusToggle = (targetStatus) => {
    setLoading(true);
    setStatus((prev) => (prev === targetStatus ? "" : targetStatus));
    setPage(1);
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setLoading(true);
    setAddressQuery(addressDraft.trim());
    setPage(1);
  };

  const handleClearAll = () => {
    setLoading(true);
    setCategory("All");
    setListingType("");
    setStatus("");
    setStateFilter("");
    setDistrictFilter("");
    setAddressDraft("");
    setAddressQuery("");
    setSort("newest");
    setPage(1);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setError("");
    setFeedback("");
    try {
      await deleteProperty(deleteTarget._id);
      setFeedback(`"${deleteTarget.title}" was deleted successfully.`);
      setDeleteTarget(null);
      setLoading(true);
      loadProperties();
    } catch (err) {
      setError(err.response?.data?.message || "Failed to delete property.");
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const hasActiveFilters =
    category !== "All" ||
    Boolean(listingType) ||
    Boolean(status) ||
    Boolean(stateFilter) ||
    Boolean(districtFilter) ||
    Boolean(addressQuery.trim());

  // Dynamic statistics cards reflecting exact current Category + Location + Listing Type selections
  const statCards = [
    {
      key: "",
      label: "Total Listings",
      value: totalListings,
      icon: Building2,
      accent: "text-[#252525]",
      sub: "All matching listings",
    },
    {
      key: "sold",
      label: "Sold Properties",
      value: statusCounts.sold || 0,
      icon: Tag,
      accent: "text-[#B59A70]",
      sub: "Completed sales",
    },
    {
      key: "pending",
      label: "Pending Approval",
      value: statusCounts.pending || 0,
      icon: Clock,
      accent: "text-amber-700",
      sub: "Awaiting Admin review",
    },
  ];

  if ((statusCounts.rented || 0) > 0) {
    statCards.push({
      key: "rented",
      label: "Rented Properties",
      value: statusCounts.rented,
      icon: KeyRound,
      accent: "text-[#252525]",
      sub: "Currently leased out",
    });
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* 1. PAGE HEADING */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E9E5DE] pb-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#B59A70]">
            Owner Portfolio
          </p>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-[#252525]">
            My Properties
          </h1>
          <p className="mt-1 text-sm text-[#777777]">
            Filter by category, state, district, address, or listing type — statistics update automatically.
          </p>
        </div>

        <div className="min-w-[190px] rounded-2xl border border-[#E9E5DE] bg-[#F7F5F0] px-5 py-3.5 text-center shadow-2xs">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#777777]">
            Overall Total Properties
          </p>
          <p className="mt-1 font-display text-3xl font-bold text-[#252525]">
            {loading && overallTotalProperties === 0
              ? "—"
              : Number(overallTotalProperties).toLocaleString("en-IN")}
          </p>
        </div>
      </div>

      {/* Feedback Banners */}
      {feedback && (
        <div className="mt-5 flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 size={16} />
            {feedback}
          </span>
          <button
            type="button"
            onClick={() => setFeedback("")}
            className="text-emerald-700 hover:text-emerald-900"
          >
            <X size={15} />
          </button>
        </div>
      )}
      {error && (
        <div className="mt-5 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          <AlertCircle size={16} className="shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* 2. PROPERTY CATEGORY – HORIZONTAL SELECTOR */}
      <section className="mt-6" aria-label="Property categories">
        <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-[#777777]">
          Property Category
        </p>
        <div className="flex gap-2 overflow-x-auto pb-2">
          {categoryPills.map((cat) => {
            const active = category.toLowerCase() === cat.toLowerCase();
            return (
              <button
                key={cat}
                type="button"
                onClick={() => handleCategoryChange(cat)}
                className={`shrink-0 rounded-lg border px-4 py-2 text-xs font-semibold transition ${
                  active
                    ? "border-[#B59A70] bg-[#B59A70] text-white shadow-2xs"
                    : "border-[#E9E5DE] bg-[#F7F5F0] text-[#252525] hover:border-[#B59A70]"
                }`}
              >
                {cat === "All" ? "All Categories" : cat}
              </button>
            );
          })}
        </div>
      </section>

      {/* 3. LOCATION FILTERS (All 36 States/UTs + Dependent Districts + Short Address/PIN + Search + Clear All) */}
      <form
        onSubmit={handleSearchSubmit}
        className="mt-4 rounded-2xl border border-[#E9E5DE] bg-[#F7F5F0] p-4"
      >
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          {/* State Dropdown (28 States + 8 UTs) */}
          <div className="md:col-span-3">
            <label
              htmlFor="owner-filter-state"
              className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-[#777777]"
            >
              State / UT
            </label>
            <select
              id="owner-filter-state"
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

          {/* Dependent District Dropdown */}
          <div className="md:col-span-3">
            <label
              htmlFor="owner-filter-district"
              className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-[#777777]"
            >
              District
            </label>
            <select
              id="owner-filter-district"
              value={districtFilter}
              disabled={!stateFilter}
              onChange={(e) => handleDistrictChange(e.target.value)}
              className="w-full rounded-lg border border-[#E9E5DE] bg-[#FFFFFF] px-3 py-2 text-sm text-[#252525] focus:border-[#B59A70] focus:outline-none disabled:cursor-not-allowed disabled:bg-[#F2EEE6]/70 disabled:text-[#777777]"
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

          {/* Short Address / PIN Code Search */}
          <div className="md:col-span-4">
            <label
              htmlFor="owner-filter-address"
              className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-[#777777]"
            >
              Short Address / PIN Code
            </label>
            <div className="relative">
              <input
                id="owner-filter-address"
                type="text"
                value={addressDraft}
                onChange={(e) => setAddressDraft(e.target.value)}
                placeholder="e.g., Sector 75, Noida, 201301"
                className="w-full rounded-lg border border-[#E9E5DE] bg-[#FFFFFF] py-2 pl-3 pr-8 text-sm text-[#252525] placeholder-[#777777]/70 focus:border-[#B59A70] focus:outline-none"
              />
              {addressDraft && (
                <button
                  type="button"
                  aria-label="Clear address search"
                  onClick={() => {
                    setLoading(true);
                    setAddressDraft("");
                    setAddressQuery("");
                    setPage(1);
                  }}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#777777] hover:text-[#252525]"
                >
                  <X size={14} />
                </button>
              )}
            </div>
          </div>

          {/* Search & Clear All Buttons */}
          <div className="flex items-end gap-2 md:col-span-2">
            <button
              type="submit"
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#252525] px-3 py-2 text-sm font-semibold text-white transition hover:bg-[#B59A70]"
            >
              <Search size={15} />
              <span>Search</span>
            </button>
            <button
              type="button"
              onClick={handleClearAll}
              disabled={!hasActiveFilters}
              title="Clear All Filters"
              className="inline-flex items-center justify-center rounded-lg border border-[#E9E5DE] bg-[#FFFFFF] px-3 py-2 text-xs font-semibold text-[#252525] transition hover:border-[#B59A70] disabled:opacity-40"
            >
              <RotateCcw size={14} />
            </button>
          </div>
        </div>
      </form>

      {/* 4. LISTING TYPE SELECTOR */}
      <section className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E9E5DE] bg-[#FFFFFF] px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="mr-1 text-[11px] font-semibold uppercase tracking-wider text-[#777777]">
            Listing Type:
          </span>
          {LISTING_TYPE_OPTIONS.map((opt) => {
            const active = listingType === opt.value;
            return (
              <button
                key={opt.label}
                type="button"
                onClick={() => handleListingTypeChange(opt.value)}
                className={`rounded-lg border px-4 py-1.5 text-xs font-semibold transition ${
                  active
                    ? "border-[#252525] bg-[#252525] text-white"
                    : "border-[#E9E5DE] bg-[#F7F5F0] text-[#252525] hover:border-[#B59A70]"
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        {hasActiveFilters && (
          <button
            type="button"
            onClick={handleClearAll}
            className="text-xs font-semibold text-[#B59A70] hover:underline"
          >
            Clear All Filters
          </button>
        )}
      </section>

      {/* 5. DYNAMIC PROPERTY STATISTICS CARDS */}
      <section className="mt-6" aria-label="Filtered property statistics">
        <div
          className={`grid grid-cols-1 gap-3 sm:grid-cols-3 ${
            statCards.length > 3 ? "lg:grid-cols-4" : "lg:grid-cols-3"
          }`}
        >
          {statCards.map(({ key, label, value, icon: Icon, accent, sub }) => {
            const active = status === key;
            return (
              <button
                key={label}
                type="button"
                onClick={() => handleStatusToggle(key)}
                className={`flex flex-col rounded-2xl border p-4 text-left transition ${
                  active
                    ? "border-[#B59A70] bg-[#F7F5F0] ring-1 ring-[#B59A70]/40"
                    : "border-[#E9E5DE] bg-[#FFFFFF] hover:border-[#B59A70]"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[#777777]">
                    {label}
                  </span>
                  <Icon size={16} className="shrink-0 text-[#B59A70]" />
                </div>
                <p className={`mt-2 font-display text-2xl font-bold sm:text-3xl ${accent}`}>
                  {loading ? "—" : Number(value).toLocaleString("en-IN")}
                </p>
                <p className="mt-0.5 text-[11px] text-[#777777]">{sub}</p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Active filter chips + Sort & View Toggle */}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#E9E5DE] pt-5">
        <div className="flex flex-wrap items-center gap-2 text-xs text-[#777777]">
          <span className="font-semibold text-[#252525]">
            {loading
              ? "Loading..."
              : `${pagination.totalProperties} ${
                  pagination.totalProperties === 1 ? "property" : "properties"
                } shown`}
          </span>

          {category !== "All" && (
            <button
              type="button"
              onClick={() => handleCategoryChange("All")}
              className="inline-flex items-center gap-1 rounded-full border border-[#E9E5DE] bg-[#F2EEE6] px-2.5 py-0.5 font-medium text-[#252525]"
            >
              {category} <X size={11} />
            </button>
          )}
          {listingType && (
            <button
              type="button"
              onClick={() => handleListingTypeChange("")}
              className="inline-flex items-center gap-1 rounded-full border border-[#E9E5DE] bg-[#F2EEE6] px-2.5 py-0.5 font-medium text-[#252525]"
            >
              {listingType === "rent" ? "Rent Property" : "Sell Property"} <X size={11} />
            </button>
          )}
          {status && (
            <button
              type="button"
              onClick={() => handleStatusToggle(status)}
              className="inline-flex items-center gap-1 rounded-full border border-[#E9E5DE] bg-[#F2EEE6] px-2.5 py-0.5 font-medium capitalize text-[#252525]"
            >
              {getStatusMeta(status).label} <X size={11} />
            </button>
          )}
          {stateFilter && (
            <button
              type="button"
              onClick={() => handleStateChange("")}
              className="inline-flex items-center gap-1 rounded-full border border-[#E9E5DE] bg-[#F2EEE6] px-2.5 py-0.5 font-medium text-[#252525]"
            >
              {stateFilter} <X size={11} />
            </button>
          )}
          {districtFilter && (
            <button
              type="button"
              onClick={() => handleDistrictChange("")}
              className="inline-flex items-center gap-1 rounded-full border border-[#E9E5DE] bg-[#F2EEE6] px-2.5 py-0.5 font-medium text-[#252525]"
            >
              {districtFilter} <X size={11} />
            </button>
          )}
          {addressQuery && (
            <button
              type="button"
              onClick={() => {
                setLoading(true);
                setAddressDraft("");
                setAddressQuery("");
                setPage(1);
              }}
              className="inline-flex items-center gap-1 rounded-full border border-[#E9E5DE] bg-[#F2EEE6] px-2.5 py-0.5 font-medium text-[#252525]"
            >
              &ldquo;{addressQuery}&rdquo; <X size={11} />
            </button>
          )}
        </div>

        <div className="flex items-center gap-2.5">
          <select
            aria-label="Sort listings"
            value={sort}
            onChange={(e) => {
              setLoading(true);
              setSort(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-[#E9E5DE] bg-[#FFFFFF] px-3 py-1.5 text-xs font-medium text-[#252525] focus:border-[#B59A70] focus:outline-none"
          >
            {SORT_CHOICES.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          <div className="inline-flex rounded-lg border border-[#E9E5DE] bg-[#F7F5F0] p-0.5">
            <button
              type="button"
              aria-label="Grid view"
              onClick={() => setViewMode("grid")}
              className={`rounded-md p-1.5 transition ${
                viewMode === "grid"
                  ? "bg-[#FFFFFF] text-[#252525] shadow-2xs"
                  : "text-[#777777]"
              }`}
            >
              <LayoutGrid size={15} />
            </button>
            <button
              type="button"
              aria-label="List view"
              onClick={() => setViewMode("list")}
              className={`rounded-md p-1.5 transition ${
                viewMode === "list"
                  ? "bg-[#FFFFFF] text-[#252525] shadow-2xs"
                  : "text-[#777777]"
              }`}
            >
              <List size={15} />
            </button>
          </div>
        </div>
      </div>

      {/* 6. PROPERTY CARDS */}
      {loading ? (
        <div
          className={`mt-6 grid gap-5 ${
            viewMode === "grid"
              ? "grid-cols-1 md:grid-cols-2 xl:grid-cols-3"
              : "grid-cols-1"
          }`}
        >
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div
              key={i}
              className="h-80 animate-pulse rounded-2xl border border-[#E9E5DE] bg-[#F7F5F0]"
            />
          ))}
        </div>
      ) : properties.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-dashed border-[#E9E5DE] bg-[#F7F5F0]/60 px-6 py-16 text-center">
          <Building2 size={32} className="mx-auto text-[#B59A70]" />
          <h2 className="mt-4 font-display text-xl font-bold text-[#252525]">
            {hasActiveFilters
              ? "No Properties Match Your Filters"
              : "No Properties Listed Yet"}
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-[#777777]">
            {hasActiveFilters
              ? "Adjust one or more filters or clear all filters to see your full portfolio."
              : "Create your first property listing using the 5-step guided form and submit it for Admin approval."}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleClearAll}
                className="rounded-lg border border-[#E9E5DE] bg-[#FFFFFF] px-5 py-2.5 text-sm font-semibold text-[#252525] hover:border-[#B59A70]"
              >
                Clear All Filters
              </button>
            )}
            <Link
              to="/owner/add-property"
              className="inline-flex items-center gap-2 rounded-lg bg-[#252525] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#B59A70]"
            >
              <PlusSquare size={16} />
              Add New Property
            </Link>
          </div>
        </div>
      ) : (
        <div
          className={`mt-6 grid gap-5 ${
            viewMode === "grid"
              ? "grid-cols-1 md:grid-cols-2 xl:grid-cols-3"
              : "grid-cols-1"
          }`}
        >
          {properties.map((prop) => {
            const statusMeta = getStatusMeta(prop.status);
            const coverUrl = prop.images?.[0]?.url;
            const photoCount = prop.images?.length || 0;
            const videoCount = prop.videos?.length || 0;
            const categoryLabel = prop.propertySubtype || prop.propertyType;
            const inCompare = isInCompare(prop._id);
            const amenities = Array.isArray(prop.amenities) ? prop.amenities : [];

            return (
              <article
                key={prop._id}
                className={`overflow-hidden rounded-2xl border border-[#E9E5DE] bg-[#FFFFFF] transition hover:border-[#B59A70] hover:shadow-sm ${
                  viewMode === "list" ? "flex flex-col sm:flex-row" : "flex flex-col"
                }`}
              >
                {/* Cover Image */}
                <div
                  className={`relative shrink-0 bg-[#F7F5F0] ${
                    viewMode === "list" ? "h-52 sm:h-auto sm:w-72" : "h-52 w-full"
                  }`}
                >
                  {coverUrl ? (
                    <img
                      src={coverUrl}
                      alt={prop.title}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-[#B59A70]">
                      <Building2 size={32} />
                    </div>
                  )}

                  {/* Actual approval status badge — never "Admin Verified" on pending/rejected */}
                  <span
                    className={`absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold shadow-2xs ${statusMeta.badgeClass}`}
                  >
                    <span className={`h-1.5 w-1.5 rounded-full ${statusMeta.dotClass}`} />
                    {prop.status === "approved" ? "Admin Verified" : statusMeta.label}
                  </span>

                  {/* Media counts */}
                  <div className="absolute bottom-2.5 left-3 flex items-center gap-1.5">
                    <span className="inline-flex items-center gap-1 rounded-md bg-[#252525]/75 px-2 py-0.5 text-[11px] font-medium text-white backdrop-blur-xs">
                      <Camera size={11} />
                      {photoCount}
                    </span>
                    {videoCount > 0 && (
                      <span className="inline-flex items-center gap-1 rounded-md bg-[#252525]/75 px-2 py-0.5 text-[11px] font-medium text-white backdrop-blur-xs">
                        <Video size={11} />
                        {videoCount}
                      </span>
                    )}
                  </div>
                </div>

                {/* Card Content */}
                <div className="flex min-w-0 flex-1 flex-col p-4">
                  <div className="flex items-center justify-between gap-2 text-[11px] font-semibold uppercase tracking-wider">
                    <span className="truncate text-[#B59A70]">{categoryLabel}</span>
                    <span className="shrink-0 rounded bg-[#F2EEE6] px-2 py-0.5 text-[#252525]">
                      For {prop.listingType === "rent" ? "Rent" : "Sale"}
                    </span>
                  </div>

                  <h3 className="mt-1.5 truncate font-display text-lg font-bold text-[#252525]">
                    {prop.title}
                  </h3>

                  <p className="mt-1 flex items-center gap-1 truncate text-xs text-[#777777]">
                    <MapPin size={13} className="shrink-0 text-[#B59A70]" />
                    <span className="truncate">
                      {[prop.address, prop.district || prop.city, prop.state]
                        .filter(Boolean)
                        .join(", ")}
                    </span>
                  </p>

                  <p className="mt-2 font-display text-xl font-bold text-[#252525]">
                    {formatPrice(prop.price, prop.listingType)}
                  </p>

                  {/* Spec Row */}
                  <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-[#777777]">
                    {prop.bedrooms > 0 && (
                      <span className="inline-flex items-center gap-1">
                        <BedDouble size={13} className="text-[#B59A70]" />
                        {prop.bedrooms} Bed{prop.bedrooms > 1 ? "s" : ""}
                      </span>
                    )}
                    {prop.bathrooms > 0 && (
                      <span className="inline-flex items-center gap-1">
                        <Bath size={13} className="text-[#B59A70]" />
                        {prop.bathrooms} Bath{prop.bathrooms > 1 ? "s" : ""}
                      </span>
                    )}
                    {prop.area > 0 && (
                      <span className="inline-flex items-center gap-1">
                        <Maximize size={12} className="text-[#B59A70]" />
                        {Number(prop.area).toLocaleString("en-IN")} {prop.areaUnit || "sqft"}
                      </span>
                    )}
                    {prop.furnishing && prop.propertyType !== "plot" && (
                      <span className="inline-flex items-center gap-1 capitalize">
                        <Sofa size={13} className="text-[#B59A70]" />
                        {String(prop.furnishing).replace(/-/g, " ")}
                      </span>
                    )}
                  </div>

                  {/* Amenity chips */}
                  {amenities.length > 0 && (
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {amenities.slice(0, 3).map((a) => (
                        <span
                          key={a}
                          className="rounded-md border border-[#E9E5DE] bg-[#F7F5F0] px-2 py-0.5 text-[10px] font-medium text-[#252525]"
                        >
                          {a}
                        </span>
                      ))}
                      {amenities.length > 3 && (
                        <span className="rounded-md border border-[#E9E5DE] bg-[#FFFFFF] px-2 py-0.5 text-[10px] font-medium text-[#777777]">
                          +{amenities.length - 3} more
                        </span>
                      )}
                    </div>
                  )}

                  {prop.status === "rejected" && prop.rejectionReason && (
                    <div className="mt-2.5 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[11px] text-rose-800">
                      <span className="font-semibold">Admin note:</span>{" "}
                      {prop.rejectionReason}
                    </div>
                  )}

                  {/* Actions */}
                  <div className="mt-auto flex flex-wrap items-center gap-2 border-t border-[#E9E5DE] pt-3.5">
                    {prop.status === "approved" && (
                      <button
                        type="button"
                        onClick={() => toggleCompare(prop)}
                        title={inCompare ? "Remove from Compare" : "Add to Compare"}
                        className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                          inCompare
                            ? "border-[#B59A70] bg-[#B59A70] text-white"
                            : "border-[#E9E5DE] bg-[#FFFFFF] text-[#252525] hover:border-[#B59A70]"
                        }`}
                      >
                        <Scale size={13} />
                        <span className="hidden sm:inline">
                          {inCompare ? "Added" : "Compare"}
                        </span>
                      </button>
                    )}

                    {prop.status === "approved" ? (
                      <Link
                        to={`/properties/${prop._id}`}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-[#E9E5DE] bg-[#FFFFFF] px-3 py-1.5 text-xs font-semibold text-[#252525] transition hover:border-[#B59A70]"
                      >
                        <Eye size={13} />
                        View Details
                      </Link>
                    ) : (
                      <Link
                        to={`/owner/properties/${prop._id}/edit`}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-[#E9E5DE] bg-[#F7F5F0] px-3 py-1.5 text-xs font-semibold text-[#252525] transition hover:border-[#B59A70]"
                      >
                        <Eye size={13} />
                        Preview
                      </Link>
                    )}

                    <Link
                      to={`/owner/properties/${prop._id}/edit`}
                      className="inline-flex items-center justify-center gap-1 rounded-lg bg-[#252525] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#B59A70]"
                    >
                      <Edit3 size={13} />
                      Edit
                    </Link>

                    <button
                      type="button"
                      onClick={() => setDeleteTarget(prop)}
                      aria-label={`Delete ${prop.title}`}
                      className="inline-flex items-center justify-center rounded-lg border border-[#E9E5DE] px-2.5 py-1.5 text-xs font-semibold text-rose-700 transition hover:border-rose-300 hover:bg-rose-50"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Pagination */}
      {pagination.totalPages > 1 && (
        <div className="mt-8 flex items-center justify-between gap-4 border-t border-[#E9E5DE] pt-5">
          <p className="text-xs text-[#777777]">
            Page <strong className="text-[#252525]">{pagination.currentPage}</strong> of{" "}
            <strong className="text-[#252525]">{pagination.totalPages}</strong>
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={!pagination.hasPrevPage}
              onClick={() => {
                setLoading(true);
                setPage((p) => Math.max(1, p - 1));
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-[#E9E5DE] bg-[#FFFFFF] px-3 py-1.5 text-xs font-semibold text-[#252525] hover:border-[#B59A70] disabled:opacity-40"
            >
              <ChevronLeft size={14} /> Prev
            </button>
            <button
              type="button"
              disabled={!pagination.hasNextPage}
              onClick={() => {
                setLoading(true);
                setPage((p) => p + 1);
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-[#E9E5DE] bg-[#FFFFFF] px-3 py-1.5 text-xs font-semibold text-[#252525] hover:border-[#B59A70] disabled:opacity-40"
            >
              Next <ChevronRight size={14} />
            </button>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#252525]/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-[#E9E5DE] bg-[#FFFFFF] p-6 shadow-xl">
            <h2 className="font-display text-xl font-bold text-[#252525]">
              Delete Property Listing?
            </h2>
            <p className="mt-2 text-sm text-[#777777]">
              Are you sure you want to permanently delete{" "}
              <strong className="text-[#252525]">{deleteTarget.title}</strong>? All uploaded photos and videos for this listing will be removed.
            </p>
            <div className="mt-6 flex justify-end gap-2.5">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeleteTarget(null)}
                className="rounded-lg border border-[#E9E5DE] px-4 py-2 text-sm font-semibold text-[#252525] hover:bg-[#F7F5F0]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleConfirmDelete}
                className="rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
              >
                {deleting ? "Deleting..." : "Delete Permanently"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default OwnerMyProperties;
