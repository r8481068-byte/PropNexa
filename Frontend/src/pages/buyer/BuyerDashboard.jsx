import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Home,
  Building2,
  Heart,
  MessageSquare,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  Search,
  MapPin,
  Sparkles,
  AlertCircle,
  Clock,
  History,
  Trash2,
  X,
} from "lucide-react";

import { getAllProperties } from "../../services/propertyService";
import {
  addFavorite,
  getFavorites,
  removeFavorite,
} from "../../services/favoriteService";
import {
  clearRecentlyViewed,
  clearSearchHistory,
  getRecentlyViewed,
  getSearchHistory,
} from "../../services/activityService";
import PropertyGrid from "../../components/buyer/PropertyGrid";
import PropertyCard from "../../components/buyer/PropertyCard";
import {
  buildSearchQueryString,
  formatSearchEntryLabel,
  SORT_OPTIONS,
} from "../../components/buyer/propertyFormatters";
import { useAuth } from "../../context/AuthContext";

const PAGE_LIMIT = 9;

const BuyerDashboard = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [properties, setProperties] = useState([]);
  const [recentProperties, setRecentProperties] = useState([]);
  const [recentlyViewed, setRecentlyViewed] = useState([]);
  const [searchHistory, setSearchHistory] = useState([]);
  const [favoriteIds, setFavoriteIds] = useState(new Set());
  const [favoriteBusyId, setFavoriteBusyId] = useState(null);

  const [pagination, setPagination] = useState({
    currentPage: 1,
    totalPages: 1,
    totalProperties: 0,
    limit: PAGE_LIMIT,
    hasNextPage: false,
    hasPrevPage: false,
  });

  const [page, setPage] = useState(1);
  const [sort, setSort] = useState("newest");
  const [quickCity, setQuickCity] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");

  // Fetch main paginated property feed
  useEffect(() => {
    let active = true;

    const loadProperties = async () => {
      try {
        const data = await getAllProperties({
          page,
          limit: PAGE_LIMIT,
          sort,
        });

        if (!active) return;

        const fetched = data.properties || [];
        setProperties(fetched);
        setPagination(
          data.pagination || {
            currentPage: page,
            totalPages: 1,
            totalProperties: fetched.length,
            limit: PAGE_LIMIT,
            hasNextPage: false,
            hasPrevPage: page > 1,
          }
        );
        setError("");
      } catch (err) {
        if (!active) return;
        setError(
          err.response?.data?.message ||
            "Unable to load properties. Please try again."
        );
      } finally {
        if (active) setLoading(false);
      }
    };

    loadProperties();

    return () => {
      active = false;
    };
  }, [page, sort, refreshKey]);

  // Fetch recently added, favorites, recently viewed, and search history
  useEffect(() => {
    let active = true;

    const loadExtras = async () => {
      const [recentRes, favRes, viewedRes, historyRes] =
        await Promise.allSettled([
          getAllProperties({ page: 1, limit: 3, sort: "newest" }),
          getFavorites(),
          getRecentlyViewed(),
          getSearchHistory(),
        ]);

      if (!active) return;

      if (recentRes.status === "fulfilled") {
        setRecentProperties(recentRes.value.properties || []);
      }
      if (favRes.status === "fulfilled") {
        setFavoriteIds(new Set(favRes.value.favoriteIds || []));
      }
      if (viewedRes.status === "fulfilled") {
        setRecentlyViewed(
          (viewedRes.value.recentlyViewed || [])
            .map((entry) => entry.property)
            .filter(Boolean)
        );
      }
      if (historyRes.status === "fulfilled") {
        setSearchHistory(historyRes.value.searchHistory || []);
      }
    };

    loadExtras();

    return () => {
      active = false;
    };
  }, [refreshKey]);

  const handleSortChange = (event) => {
    setLoading(true);
    setError("");
    setSort(event.target.value);
    setPage(1);
  };

  const handleRefresh = () => {
    setLoading(true);
    setError("");
    setRefreshKey((prev) => prev + 1);
  };

  const handlePrevious = () => {
    if (page <= 1) return;
    setLoading(true);
    setPage((prev) => Math.max(1, prev - 1));
  };

  const handleNext = () => {
    if (page >= pagination.totalPages) return;
    setLoading(true);
    setPage((prev) => Math.min(pagination.totalPages, prev + 1));
  };

  const handleViewDetails = (propertyId) => {
    navigate(`/properties/${propertyId}`);
  };

  const handleQuickSearch = (event) => {
    event.preventDefault();
    const trimmed = quickCity.trim();
    if (trimmed) {
      navigate(`/properties?city=${encodeURIComponent(trimmed)}`);
    } else {
      navigate("/properties");
    }
  };

  const handleToggleFavorite = async (propertyId) => {
    setFavoriteBusyId(propertyId);
    setActionError("");
    const wasFav = favoriteIds.has(propertyId);

    try {
      if (wasFav) {
        await removeFavorite(propertyId);
      } else {
        await addFavorite(propertyId);
      }

      setFavoriteIds((prev) => {
        const next = new Set(prev);
        if (wasFav) next.delete(propertyId);
        else next.add(propertyId);
        return next;
      });
    } catch (err) {
      setActionError(
        err.response?.data?.message || "Unable to update favorite status."
      );
    } finally {
      setFavoriteBusyId(null);
    }
  };

  const handleClearRecentlyViewed = async () => {
    setActionError("");
    try {
      await clearRecentlyViewed();
      setRecentlyViewed([]);
    } catch (err) {
      setActionError(
        err.response?.data?.message || "Failed to clear recently viewed history."
      );
    }
  };

  const handleClearSearchHistory = async () => {
    setActionError("");
    try {
      await clearSearchHistory();
      setSearchHistory([]);
    } catch (err) {
      setActionError(
        err.response?.data?.message || "Failed to clear search history."
      );
    }
  };

  const firstName = user?.name?.trim()?.split(" ")[0] || "Buyer";
  const showDedicatedRecent =
    recentProperties.length > 0 && (page > 1 || sort !== "newest");

  return (
    <div className="min-h-screen bg-slate-50 pb-16">
      {/* Hero / Welcome Banner */}
      <section className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-blue-700">
                <Sparkles size={13} />
                Buyer Dashboard
              </span>

              <h1 className="mt-3 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
                Welcome back, {firstName}
              </h1>

              <p className="mt-2 text-base text-slate-600">
                Browse verified, admin-approved properties, manage your wishlist,
                and track your inquiries.
              </p>
            </div>

            {/* Quick City Search */}
            <form
              onSubmit={handleQuickSearch}
              className="flex w-full max-w-xl flex-col gap-2.5 rounded-2xl border border-slate-200 bg-slate-50 p-2 sm:flex-row sm:items-center"
            >
              <div className="flex flex-1 items-center gap-2.5 rounded-xl bg-white px-3.5 py-2.5 shadow-xs">
                <MapPin size={18} className="shrink-0 text-blue-600" />
                <input
                  type="text"
                  value={quickCity}
                  onChange={(e) => setQuickCity(e.target.value)}
                  placeholder="Search by city (e.g., Delhi, Mumbai)"
                  aria-label="Search properties by city"
                  className="w-full bg-transparent text-sm text-slate-900 placeholder:text-slate-400 outline-none"
                />
              </div>

              <button
                type="submit"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-800"
              >
                <Search size={16} />
                Search
              </button>
            </form>
          </div>

          {/* Statistics & Quick Navigation Row */}
          <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-slate-600">
                  Approved Properties
                </p>
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-100 text-blue-700">
                  <Home size={20} />
                </div>
              </div>
              <p className="mt-3 text-3xl font-bold text-slate-900">
                {loading ? "—" : pagination.totalProperties}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Available listings
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-slate-600">
                  Showing This Page
                </p>
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
                  <Building2 size={20} />
                </div>
              </div>
              <p className="mt-3 text-3xl font-bold text-slate-900">
                {loading ? "—" : properties.length}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Page {pagination.currentPage} of{" "}
                {Math.max(1, pagination.totalPages)}
              </p>
            </div>

            <Link
              to="/buyer/favorites"
              className="group rounded-2xl border border-slate-200 bg-slate-50/70 p-5 transition hover:border-rose-200 hover:bg-rose-50/40"
            >
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-slate-600">
                  Saved Favorites
                </p>
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-100 text-rose-600">
                  <Heart size={20} />
                </div>
              </div>
              <p className="mt-3 text-3xl font-bold text-slate-900">
                {favoriteIds.size}
              </p>
              <p className="mt-1 text-xs font-semibold text-rose-600 group-hover:underline">
                View wishlist →
              </p>
            </Link>

            <Link
              to="/buyer/inquiries"
              className="group rounded-2xl border border-slate-200 bg-slate-50/70 p-5 transition hover:border-blue-200 hover:bg-blue-50/40"
            >
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-slate-600">
                  My Inquiries
                </p>
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-200 text-slate-700">
                  <MessageSquare size={20} />
                </div>
              </div>
              <p className="mt-3 text-lg font-bold text-slate-900">
                Track Messages
              </p>
              <p className="mt-1 text-xs font-semibold text-blue-700 group-hover:underline">
                Open inquiry history →
              </p>
            </Link>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl space-y-12 px-4 pt-10 sm:px-6 lg:px-8">
        {/* Non-blocking secondary action error banner (favorites/history) */}
        {actionError && (
          <div
            role="alert"
            className="flex items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 px-5 py-3.5 text-sm font-medium text-red-800"
          >
            <div className="flex items-center gap-2.5">
              <AlertCircle size={18} className="shrink-0 text-red-600" />
              <span>{actionError}</span>
            </div>
            <button
              type="button"
              aria-label="Dismiss error"
              onClick={() => setActionError("")}
              className="rounded-lg p-1 text-red-600 transition hover:bg-red-100"
            >
              <X size={16} />
            </button>
          </div>
        )}

        {/* Recent Searches */}
        {searchHistory.length > 0 && (
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="inline-flex items-center gap-2 text-lg font-bold text-slate-900">
                <History size={19} className="text-blue-700" />
                Recent Searches
              </h2>

              <button
                type="button"
                onClick={handleClearSearchHistory}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 transition hover:text-red-600"
              >
                <Trash2 size={14} />
                Clear history
              </button>
            </div>

            <div className="mt-4 flex flex-wrap gap-2.5">
              {searchHistory.map((entry) => {
                const qs = buildSearchQueryString(entry);
                return (
                  <button
                    key={entry._id || qs}
                    type="button"
                    onClick={() => navigate(`/properties${qs ? `?${qs}` : ""}`)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3.5 py-1.5 text-xs font-medium text-slate-700 transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-800"
                  >
                    <Search size={12} />
                    {formatSearchEntryLabel(entry)}
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* Recently Viewed Properties */}
        {recentlyViewed.length > 0 && (
          <section>
            <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="inline-flex items-center gap-2 text-xl font-bold text-slate-900 sm:text-2xl">
                  <Clock size={21} className="text-blue-700" />
                  Recently Viewed
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Pick up right where you left off.
                </p>
              </div>

              <button
                type="button"
                onClick={handleClearRecentlyViewed}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 transition hover:text-red-600"
              >
                <Trash2 size={14} />
                Clear recently viewed
              </button>
            </div>

            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-3">
              {recentlyViewed.slice(0, 3).map((property) => (
                <PropertyCard
                  key={`viewed-${property._id}`}
                  property={property}
                  onViewDetails={handleViewDetails}
                  isFavorited={favoriteIds.has(property._id)}
                  onToggleFavorite={handleToggleFavorite}
                  favoriteBusy={favoriteBusyId === property._id}
                />
              ))}
            </div>
          </section>
        )}

        {/* Recently Added (when browsing non-newest or page > 1) */}
        {showDedicatedRecent && (
          <section>
            <div className="mb-5">
              <h2 className="text-xl font-bold text-slate-900 sm:text-2xl">
                Recently Added
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Freshly approved listings on PropNexa.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-3">
              {recentProperties.map((property) => (
                <PropertyCard
                  key={`recent-${property._id}`}
                  property={property}
                  onViewDetails={handleViewDetails}
                  isFavorited={favoriteIds.has(property._id)}
                  onToggleFavorite={handleToggleFavorite}
                  favoriteBusy={favoriteBusyId === property._id}
                />
              ))}
            </div>
          </section>
        )}

        {/* Main Property Feed */}
        <section>
          <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <h2 className="text-xl font-bold text-slate-900 sm:text-2xl">
                {page === 1 && sort === "newest"
                  ? "Recently Added & All Properties"
                  : "Explore Properties"}
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                {loading
                  ? "Loading verified listings..."
                  : `${pagination.totalProperties} approved ${
                      pagination.totalProperties === 1
                        ? "property"
                        : "properties"
                    } available`}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <label htmlFor="dashboard-sort" className="sr-only">
                Sort properties
              </label>
              <select
                id="dashboard-sort"
                value={sort}
                onChange={handleSortChange}
                className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 outline-none transition focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
              >
                {SORT_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={handleRefresh}
                disabled={loading}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <RefreshCw
                  size={16}
                  className={loading ? "animate-spin" : ""}
                />
                Refresh
              </button>
            </div>
          </div>

          {!loading && error && (
            <div className="mb-6 flex flex-col items-center rounded-2xl border border-red-200 bg-red-50 px-6 py-10 text-center">
              <AlertCircle size={30} className="text-red-600" />
              <p className="mt-3 text-base font-semibold text-red-800">
                {error}
              </p>
              <button
                type="button"
                onClick={handleRefresh}
                className="mt-5 rounded-xl bg-red-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-red-700"
              >
                Try Again
              </button>
            </div>
          )}

          {!error && (
            <>
              <PropertyGrid
                properties={properties}
                loading={loading}
                skeletonCount={6}
                onViewDetails={handleViewDetails}
                favoriteIds={favoriteIds}
                onToggleFavorite={handleToggleFavorite}
                favoriteBusyId={favoriteBusyId}
                emptyTitle="No Approved Properties Yet"
                emptyMessage="Check back shortly as property owners list and admins verify new properties."
                emptyAction={
                  <button
                    type="button"
                    onClick={handleRefresh}
                    className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-800"
                  >
                    <RefreshCw size={16} />
                    Refresh Listings
                  </button>
                }
              />

              {!loading &&
                properties.length > 0 &&
                pagination.totalPages > 1 && (
                  <nav
                    aria-label="Property feed pagination"
                    className="mt-10 flex flex-wrap items-center justify-center gap-4"
                  >
                    <button
                      type="button"
                      onClick={handlePrevious}
                      disabled={page === 1}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <ChevronLeft size={18} />
                      Previous
                    </button>

                    <span className="text-sm font-medium text-slate-600">
                      Page {pagination.currentPage} of {pagination.totalPages}
                    </span>

                    <button
                      type="button"
                      onClick={handleNext}
                      disabled={page >= pagination.totalPages}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      Next
                      <ChevronRight size={18} />
                    </button>
                  </nav>
                )}
            </>
          )}
        </section>
      </div>
    </div>
  );
};

export default BuyerDashboard;
