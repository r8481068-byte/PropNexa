import { useRef, useState } from "react";
import {
  Flame,
  Clock,
  ChevronLeft,
  ChevronRight,
  Heart,
  ArrowRight,
  ImageOff,
  Building2,
} from "lucide-react";
import { formatPrice } from "../buyer/propertyFormatters";
import { getCardImageUrl } from "../../utils/imageOptimizer";

const CompactOverlayCard = ({
  property,
  onViewDetails,
  isFavorited = false,
  onToggleFavorite = null,
  favoriteBusy = false,
}) => {
  const [imgBroken, setImgBroken] = useState(false);
  const imgUrl = getCardImageUrl(property.images?.[0]?.url);
  const cityLabel =
    property.location?.city || property.city || property.address?.city || "";
  const bhkLabel =
    property.bedrooms > 0
      ? `${property.bedrooms} BHK`
      : property.propertyType || "Listing";

  return (
    <article
      onClick={() => onViewDetails(property._id)}
      className="group relative w-[200px] shrink-0 snap-start cursor-pointer overflow-hidden rounded-xl border border-[#E9E5DE] bg-[#F2EEE6] shadow-2xs transition duration-300 hover:-translate-y-0.5 hover:border-[#B59A70] hover:shadow-md sm:w-[210px]"
    >
      <div className="relative aspect-[4/3] w-full overflow-hidden">
        {imgUrl && !imgBroken ? (
          <img
            src={imgUrl}
            alt={property.title || "Property"}
            loading="lazy"
            decoding="async"
            onError={() => setImgBroken(true)}
            className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-[#777777]">
            <ImageOff size={22} />
          </div>
        )}

        {onToggleFavorite && (
          <button
            type="button"
            disabled={favoriteBusy}
            onClick={(event) => {
              event.stopPropagation();
              onToggleFavorite(property._id);
            }}
            aria-label={isFavorited ? "Remove from favorites" : "Add to favorites"}
            aria-pressed={isFavorited}
            className={`absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full shadow-xs backdrop-blur-xs transition disabled:opacity-60 ${
              isFavorited
                ? "bg-rose-500 text-white"
                : "bg-[#252525]/55 text-white hover:bg-white hover:text-rose-500"
            }`}
          >
            <Heart size={13} className={isFavorited ? "fill-current" : ""} />
          </button>
        )}

        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/82 via-black/42 to-transparent px-3 pb-2.5 pt-8 text-white">
          <p className="font-display text-sm font-bold leading-tight">
            {formatPrice(property.price, property.listingType)}
          </p>
          <p className="mt-0.5 truncate text-[11px] text-white/90">
            {bhkLabel}
            {cityLabel ? ` · ${cityLabel}` : ""}
          </p>
        </div>
      </div>

      <div className="bg-[#FFFFFF] px-3 py-2">
        <p className="truncate text-xs font-semibold text-[#252525]">
          {property.title || "Untitled Property"}
        </p>
      </div>
    </article>
  );
};

const CarouselPanel = ({
  id,
  title,
  subtitle,
  icon: Icon,
  items,
  loading,
  error,
  emptyTitle,
  emptySubtitle,
  onViewAll,
  onViewDetails,
  favoriteIds,
  onToggleFavorite,
  favoriteBusyId,
}) => {
  const trackRef = useRef(null);

  const scrollByAmount = (dir) => {
    trackRef.current?.scrollBy({ left: dir * 230, behavior: "smooth" });
  };

  return (
    <section
      id={id}
      aria-labelledby={`${id}-heading`}
      className="flex min-w-0 flex-col rounded-2xl border border-[#E9E5DE] bg-[#FFFFFF] p-4 shadow-2xs sm:p-5"
    >
      {/* Header Row */}
      <div className="mb-3.5 flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-2.5">
          <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#F2EEE6] text-[#B59A70]">
            <Icon size={17} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2
              id={`${id}-heading`}
              className="truncate font-display text-base font-bold text-[#252525] sm:text-lg"
            >
              {title}
            </h2>
            <p className="truncate text-xs text-[#777777]">{subtitle}</p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {!loading && !error && items.length > 0 && (
            <>
              <button
                type="button"
                onClick={() => scrollByAmount(-1)}
                aria-label={`Previous ${title}`}
                className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-[#E9E5DE] bg-[#FFFFFF] text-[#252525] transition hover:border-[#B59A70] hover:bg-[#B59A70] hover:text-white"
              >
                <ChevronLeft size={14} />
              </button>
              <button
                type="button"
                onClick={() => scrollByAmount(1)}
                aria-label={`Next ${title}`}
                className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-[#E9E5DE] bg-[#FFFFFF] text-[#252525] transition hover:border-[#B59A70] hover:bg-[#B59A70] hover:text-white"
              >
                <ChevronRight size={14} />
              </button>
            </>
          )}
          <button
            type="button"
            onClick={onViewAll}
            className="ml-1 inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-xs font-semibold text-[#252525] transition hover:text-[#B59A70]"
          >
            View All
            <ArrowRight size={13} />
          </button>
        </div>
      </div>

      {/* Body */}
      {loading ? (
        <div className="flex gap-3 overflow-hidden">
          {[1, 2].map((i) => (
            <div
              key={i}
              className="h-[195px] w-[200px] shrink-0 animate-pulse rounded-xl bg-[#F2EEE6]"
            />
          ))}
        </div>
      ) : error ? (
        <div className="flex flex-1 items-center justify-center rounded-xl border border-red-200 bg-red-50 px-4 py-8 text-center text-xs text-red-700">
          {error}
        </div>
      ) : items.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-[#E9E5DE] bg-[#F7F5F0] px-4 py-8 text-center">
          <Building2 size={20} className="text-[#B59A70]" />
          <p className="mt-2 text-xs font-semibold text-[#252525]">
            {emptyTitle}
          </p>
          <p className="mt-0.5 text-[11px] text-[#777777]">{emptySubtitle}</p>
        </div>
      ) : (
        <div
          ref={trackRef}
          className="lux-scroll flex gap-3 overflow-x-auto pb-1 snap-x snap-mandatory"
        >
          {items.map((prop) => (
            <CompactOverlayCard
              key={`${id}-${prop._id}`}
              property={prop}
              onViewDetails={onViewDetails}
              isFavorited={favoriteIds ? favoriteIds.has(prop._id) : false}
              onToggleFavorite={onToggleFavorite}
              favoriteBusy={favoriteBusyId === prop._id}
            />
          ))}
        </div>
      )}
    </section>
  );
};

const DiscoveryCarousels = ({
  trendingItems,
  trendingHasActivity,
  trendingLoading,
  trendingError,
  recentItems,
  recentLoading,
  recentError,
  onViewAllTrending,
  onViewAllRecent,
  onViewDetails,
  favoriteIds,
  onToggleFavorite,
  favoriteBusyId,
}) => {
  // Honest labelling rule: never fabricate popularity metrics when no live activity exists.
  const trendingTitle = trendingHasActivity
    ? "Trending Properties"
    : "Featured Properties";
  const trendingSubtitle = trendingHasActivity
    ? "Most viewed & saved properties on PropNexa"
    : "Curated approved properties (not enough activity to rank yet)";

  return (
    <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
      <CarouselPanel
        id="trending-properties"
        title={trendingTitle}
        subtitle={trendingSubtitle}
        icon={Flame}
        items={trendingItems}
        loading={trendingLoading}
        error={trendingError}
        emptyTitle="No trending activity yet"
        emptySubtitle="Views, favorites, and inquiries will surface popular homes here."
        onViewAll={onViewAllTrending}
        onViewDetails={onViewDetails}
        favoriteIds={favoriteIds}
        onToggleFavorite={onToggleFavorite}
        favoriteBusyId={favoriteBusyId}
      />

      <CarouselPanel
        id="recently-added"
        title="Recently Added"
        subtitle="Latest properties on PropNexa"
        icon={Clock}
        items={recentItems}
        loading={recentLoading}
        error={recentError}
        emptyTitle="No newly approved listings yet"
        emptySubtitle="Check back soon as new properties are verified."
        onViewAll={onViewAllRecent}
        onViewDetails={onViewDetails}
        favoriteIds={favoriteIds}
        onToggleFavorite={onToggleFavorite}
        favoriteBusyId={favoriteBusyId}
      />
    </div>
  );
};

export default DiscoveryCarousels;
