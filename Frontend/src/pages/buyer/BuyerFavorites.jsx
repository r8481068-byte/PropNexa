import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Heart, RefreshCw, AlertCircle, Search } from "lucide-react";

import {
  getFavorites,
  removeFavorite,
} from "../../services/favoriteService";
import PropertyGrid from "../../components/buyer/PropertyGrid";

const BuyerFavorites = () => {
  const navigate = useNavigate();

  const [favorites, setFavorites] = useState([]);
  const [favoriteIds, setFavoriteIds] = useState(new Set());
  const [favoriteBusyId, setFavoriteBusyId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let active = true;

    const loadFavorites = async () => {
      try {
        const data = await getFavorites();
        if (!active) return;

        const items = data.favorites || [];
        setFavorites(items);
        setFavoriteIds(new Set(data.favoriteIds || items.map((p) => p._id)));
        setError("");
      } catch (err) {
        if (!active) return;
        setError(
          err.response?.data?.message ||
            "Unable to load your saved properties. Please try again."
        );
      } finally {
        if (active) setLoading(false);
      }
    };

    loadFavorites();

    return () => {
      active = false;
    };
  }, [refreshKey]);

  const handleRemoveFavorite = async (propertyId) => {
    setFavoriteBusyId(propertyId);
    setError("");
    try {
      await removeFavorite(propertyId);
      setFavorites((prev) => prev.filter((item) => item._id !== propertyId));
      setFavoriteIds((prev) => {
        const next = new Set(prev);
        next.delete(propertyId);
        return next;
      });
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Could not remove property from favorites."
      );
    } finally {
      setFavoriteBusyId(null);
    }
  };

  const handleRefresh = () => {
    setLoading(true);
    setError("");
    setRefreshKey((prev) => prev + 1);
  };

  return (
    <div className="min-h-screen bg-slate-50 pb-16">
      <section className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 px-3 py-1 text-xs font-semibold text-rose-700">
                <Heart size={13} className="fill-current" />
                Wishlist
              </span>

              <h1 className="mt-3 text-3xl font-bold tracking-tight text-slate-900">
                Saved Favorites
              </h1>

              <p className="mt-1.5 text-sm text-slate-600">
                {loading
                  ? "Loading your saved listings..."
                  : `${favorites.length} saved ${
                      favorites.length === 1 ? "property" : "properties"
                    }`}
              </p>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={handleRefresh}
                disabled={loading}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 disabled:opacity-50"
              >
                <RefreshCw
                  size={15}
                  className={loading ? "animate-spin" : ""}
                />
                Refresh
              </button>

              <Link
                to="/properties"
                className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-800"
              >
                <Search size={15} />
                Explore More
              </Link>
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-4 pt-8 sm:px-6 lg:px-8">
        {!loading && error && (
          <div className="mb-6 flex flex-col items-center rounded-2xl border border-red-200 bg-red-50 px-6 py-8 text-center">
            <AlertCircle size={28} className="text-red-600" />
            <p className="mt-3 text-sm font-semibold text-red-800">{error}</p>
            <button
              type="button"
              onClick={handleRefresh}
              className="mt-4 rounded-xl bg-red-600 px-5 py-2 text-sm font-semibold text-white hover:bg-red-700"
            >
              Try Again
            </button>
          </div>
        )}

        <PropertyGrid
          properties={favorites}
          loading={loading}
          skeletonCount={6}
          onViewDetails={(id) => navigate(`/properties/${id}`)}
          favoriteIds={favoriteIds}
          onToggleFavorite={handleRemoveFavorite}
          favoriteBusyId={favoriteBusyId}
          emptyTitle="Your Wishlist Is Empty"
          emptyMessage="Tap the heart icon on any approved property card or listing page to save it here."
          emptyAction={
            <Link
              to="/properties"
              className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-800"
            >
              <Search size={16} />
              Browse Properties
            </Link>
          }
        />
      </div>
    </div>
  );
};

export default BuyerFavorites;
