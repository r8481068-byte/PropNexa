
import { memo, useState } from "react";
import {
  MapPin,
  BedDouble,
  Bath,
  Maximize,
  ImageOff,
  CheckCircle2,
  ArrowRight,
  Heart,
  Sparkles,
  ThumbsUp,
  ThumbsDown,
  EyeOff,
  Ban,
  Scale,
} from "lucide-react";

import { formatLocation, formatPrice } from "./propertyFormatters";
import { getCardImageUrl } from "../../utils/imageOptimizer";
import { useCompare } from "../../context/CompareContext";

const FEEDBACK_OPTIONS = [
  { type: "like", label: "Interested", Icon: ThumbsUp },
  { type: "not_interested", label: "Not interested", Icon: ThumbsDown },
  { type: "not_relevant", label: "Not relevant", Icon: Ban },
  { type: "already_seen", label: "Seen", Icon: EyeOff },
];

const SCORE_TONE_CLASSES = {
  blue: "bg-blue-700/95 text-white",
  emerald: "bg-emerald-700/95 text-white",
  amber: "bg-amber-600/95 text-white",
};

const PropertyCard = ({
  property,
  onViewDetails,
  isFavorited = false,
  onToggleFavorite = null,
  favoriteBusy = false,
  matchExplanation = "",
  scoreBadge = null,
  feedbackValue = null,
  onFeedback = null,
  feedbackBusy = false,
}) => {
  const [imageFailed, setImageFailed] = useState(false);
  const { isSelected: isInCompare, toggleCompare } = useCompare();
  const inCompare = isInCompare(property._id);

  const imageUrl = getCardImageUrl(property.images?.[0]?.url);
  const showImage = Boolean(imageUrl) && !imageFailed;
  const hasBedrooms =
    property.bedrooms !== undefined &&
    property.bedrooms !== null &&
    property.bedrooms > 0;
  const hasBathrooms =
    property.bathrooms !== undefined &&
    property.bathrooms !== null &&
    property.bathrooms > 0;
  const hasArea = property.area !== undefined && property.area !== null;

  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition duration-300 hover:-translate-y-1 hover:border-blue-200 hover:shadow-lg">
      {/* Property Image */}
      <div className="relative aspect-[16/10] w-full overflow-hidden bg-slate-100">
        {showImage ? (
          <img
            src={imageUrl}
            alt={property.title || "Property listing"}
            width="640"
            height="400"
            loading="lazy"
            decoding="async"
            onError={() => setImageFailed(true)}
            className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-slate-400">
            <ImageOff size={28} />
            <span className="text-xs font-medium">No Image Available</span>
          </div>
        )}

        {/* Top Badges */}
        <div className="absolute inset-x-3 top-3 flex items-center justify-between gap-2">
          <span
            className={`rounded-full px-3 py-1 text-xs font-semibold capitalize shadow-sm backdrop-blur-sm ${
              property.listingType === "rent"
                ? "bg-amber-50/95 text-amber-800"
                : "bg-white/95 text-slate-900"
            }`}
          >
            For {property.listingType || "Sale"}
          </span>

          <div className="flex items-center gap-2">
            {property.status === "approved" && (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50/95 px-2.5 py-1 text-xs font-semibold text-emerald-700 shadow-sm backdrop-blur-sm">
                <CheckCircle2 size={13} />
                Verified
              </span>
            )}

            {onToggleFavorite && (
              <button
                type="button"
                disabled={favoriteBusy}
                onClick={(event) => {
                  event.stopPropagation();
                  onToggleFavorite(property._id);
                }}
                aria-label={
                  isFavorited ? "Remove from favorites" : "Add to favorites"
                }
                aria-pressed={isFavorited}
                className={`flex h-8 w-8 items-center justify-center rounded-full shadow-sm backdrop-blur-sm transition disabled:opacity-60 ${
                  isFavorited
                    ? "bg-rose-500 text-white hover:bg-rose-600"
                    : "bg-white/95 text-slate-600 hover:bg-white hover:text-rose-500"
                }`}
              >
                <Heart
                  size={15}
                  className={isFavorited ? "fill-current" : ""}
                />
              </button>
            )}
          </div>
        </div>

        {/* Bottom Pills: Property Type & Optional Geo Distance */}
        <div className="absolute inset-x-3 bottom-3 flex items-center justify-between gap-2">
          {property.propertyType ? (
            <span className="rounded-lg bg-slate-900/75 px-2.5 py-1 text-xs font-medium capitalize text-white backdrop-blur-sm">
              {property.propertyType}
            </span>
          ) : (
            <span />
          )}

          {Number.isFinite(property.distanceKm) ? (
            <span className="inline-flex items-center gap-1 rounded-lg bg-blue-700/90 px-2.5 py-1 text-xs font-semibold text-white backdrop-blur-sm">
              <MapPin size={12} />
              {property.distanceKm} km away
            </span>
          ) : scoreBadge?.label ? (
            <span
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold shadow-sm backdrop-blur-sm ${
                SCORE_TONE_CLASSES[scoreBadge.tone] || SCORE_TONE_CLASSES.blue
              }`}
            >
              <Sparkles size={12} />
              {scoreBadge.label}
            </span>
          ) : null}
        </div>
      </div>

      {/* Property Details */}
      <div className="flex flex-1 flex-col p-5">
        <h3 className="line-clamp-1 text-lg font-bold text-slate-900">
          {property.title || "Untitled Property"}
        </h3>

        <div className="mt-1.5 flex items-center gap-1.5 text-sm text-slate-500">
          <MapPin size={15} className="shrink-0 text-blue-600" />
          <span className="truncate">{formatLocation(property)}</span>
        </div>

        <p className="mt-3 text-xl font-bold tracking-tight text-blue-700">
          {formatPrice(property.price, property.listingType)}
        </p>

        {/* Specifications */}
        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-slate-100 pt-3.5 text-sm text-slate-600">
          {hasBedrooms && (
            <span className="inline-flex items-center gap-1.5">
              <BedDouble size={15} className="text-slate-400" />
              {property.bedrooms} {property.bedrooms === 1 ? "Bed" : "Beds"}
            </span>
          )}

          {hasBathrooms && (
            <span className="inline-flex items-center gap-1.5">
              <Bath size={15} className="text-slate-400" />
              {property.bathrooms} {property.bathrooms === 1 ? "Bath" : "Baths"}
            </span>
          )}

          {hasArea && (
            <span className="inline-flex items-center gap-1.5">
              <Maximize size={15} className="text-slate-400" />
              {Number(property.area).toLocaleString("en-IN")}{" "}
              {property.areaUnit || "sqft"}
            </span>
          )}

          {!hasBedrooms && !hasBathrooms && !hasArea && (
            <span className="text-xs text-slate-400">
              View full details for specifications
            </span>
          )}
        </div>

        {matchExplanation && (
          <p className="mt-3 flex items-start gap-1.5 rounded-xl bg-blue-50/80 px-3 py-2 text-xs leading-5 text-blue-900">
            <Sparkles size={13} className="mt-0.5 shrink-0 text-blue-700" />
            <span>{matchExplanation}</span>
          </p>
        )}

        {onFeedback && (
          <div
            className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-3"
            onClick={(event) => event.stopPropagation()}
          >
            {FEEDBACK_OPTIONS.map(({ type, label, Icon }) => {
              const active = feedbackValue === type;
              return (
                <button
                  key={type}
                  type="button"
                  disabled={feedbackBusy}
                  aria-pressed={active}
                  onClick={(event) => {
                    event.stopPropagation();
                    onFeedback(property._id, type);
                  }}
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition disabled:opacity-50 ${
                    active
                      ? type === "like"
                        ? "border-emerald-500 bg-emerald-50 text-emerald-800"
                        : "border-slate-700 bg-slate-800 text-white"
                      : "border-slate-200 bg-slate-50 text-slate-600 hover:border-slate-300 hover:bg-slate-100"
                  }`}
                >
                  <Icon size={11} />
                  {label}
                </button>
              );
            })}
          </div>
        )}

        <div className="mt-5 flex items-center gap-2">
          <button
            type="button"
            onClick={() => onViewDetails(property._id)}
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-800 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
          >
            View Details
            <ArrowRight size={16} />
          </button>

          <button
            type="button"
            aria-pressed={inCompare}
            aria-label={
              inCompare
                ? `Remove ${property.title} from compare`
                : `Add ${property.title} to compare`
            }
            onClick={(event) => {
              event.stopPropagation();
              toggleCompare(property);
            }}
            className={`inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-semibold transition ${
              inCompare
                ? "border-blue-600 bg-blue-50 text-blue-700"
                : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            <Scale size={14} />
            <span>{inCompare ? "Added" : "Compare"}</span>
          </button>
        </div>
      </div>
    </article>
  );
};

export default memo(PropertyCard);
