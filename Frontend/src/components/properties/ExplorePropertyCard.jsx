import { memo, useState } from "react";
import {
  MapPin,
  BedDouble,
  Bath,
  Maximize,
  ImageOff,
  Images,
  CheckCircle2,
  ArrowRight,
  Heart,
  Sparkles,
  Scale,
  Sofa,
  Compass,
  Car,
} from "lucide-react";

import { formatLocation, formatPrice } from "../buyer/propertyFormatters";
import { getCardImageUrl } from "../../utils/imageOptimizer";
import { useCompare } from "../../context/CompareContext";

export const ExplorePropertyCardSkeleton = () => (
  <div className="flex animate-pulse flex-col overflow-hidden rounded-2xl border border-[#E9E5DE] bg-[#FFFFFF] md:flex-row">
    <div className="aspect-[16/10] w-full shrink-0 bg-[#F2EEE6] md:aspect-auto md:h-[250px] md:w-[300px] lg:w-[340px]" />
    <div className="flex flex-1 flex-col justify-between p-5 sm:p-6">
      <div className="space-y-3">
        <div className="flex gap-2">
          <div className="h-5 w-20 rounded-full bg-[#F2EEE6]" />
          <div className="h-5 w-24 rounded-full bg-[#F2EEE6]" />
        </div>
        <div className="h-6 w-3/4 rounded-lg bg-[#F2EEE6]" />
        <div className="h-4 w-1/2 rounded-lg bg-[#F2EEE6]" />
        <div className="grid grid-cols-2 gap-3 pt-2 sm:grid-cols-4">
          <div className="h-12 rounded-xl bg-[#F7F5F0]" />
          <div className="h-12 rounded-xl bg-[#F7F5F0]" />
          <div className="h-12 rounded-xl bg-[#F7F5F0]" />
          <div className="h-12 rounded-xl bg-[#F7F5F0]" />
        </div>
      </div>
      <div className="mt-5 flex justify-end gap-3">
        <div className="h-10 w-28 rounded-xl bg-[#F2EEE6]" />
        <div className="h-10 w-36 rounded-xl bg-[#F2EEE6]" />
      </div>
    </div>
  </div>
);

const computePricePerSqft = (property) => {
  if (property?.listingType !== "sale") return null;
  const price = Number(property?.price);
  const area = Number(property?.area);
  const unit = (property?.areaUnit || "sqft").toLowerCase();
  if (!Number.isFinite(price) || price <= 0) return null;
  if (!Number.isFinite(area) || area <= 0) return null;
  if (unit !== "sqft" && unit !== "sq.ft" && unit !== "sq ft") return null;
  return Math.round(price / area);
};

const ExplorePropertyCard = ({
  property,
  onViewDetails,
  isFavorited = false,
  onToggleFavorite = null,
  favoriteBusy = false,
  matchExplanation = "",
}) => {
  const [imageFailed, setImageFailed] = useState(false);
  const { isSelected: isInCompare, toggleCompare } = useCompare();
  const inCompare = isInCompare(property._id);

  const imageCount = Array.isArray(property.images)
    ? property.images.filter((img) => Boolean(img?.url)).length
    : 0;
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
  const hasArea = property.area !== undefined && property.area !== null && property.area > 0;
  const hasFurnishing = Boolean(property.furnishing);
  const rawFacing = property.details?.plotFacing || property.facing || "";
  const hasFacing = Boolean(String(rawFacing).trim());
  const rawParking =
    property.details?.parking !== undefined && property.details?.parking !== ""
      ? property.details.parking
      : property.parking;
  const parkingText = typeof rawParking === "string" ? rawParking.trim() : "";
  const hasParking =
    rawParking !== undefined &&
    rawParking !== null &&
    rawParking !== false &&
    rawParking !== 0 &&
    (typeof rawParking !== "string" ||
      (parkingText !== "" &&
        !["none", "no", "false", "0"].includes(parkingText.toLowerCase())));

  const pricePerSqft = computePricePerSqft(property);

  const specTiles = [];
  if (hasBedrooms) {
    specTiles.push({
      key: "beds",
      label: "Bedrooms",
      value: `${property.bedrooms} ${property.bedrooms === 1 ? "Bed" : "Beds"}`,
      Icon: BedDouble,
    });
  }
  if (hasBathrooms) {
    specTiles.push({
      key: "baths",
      label: "Bathrooms",
      value: `${property.bathrooms} ${property.bathrooms === 1 ? "Bath" : "Baths"}`,
      Icon: Bath,
    });
  }
  if (hasArea) {
    specTiles.push({
      key: "area",
      label: "Area",
      value: `${Number(property.area).toLocaleString("en-IN")} ${property.areaUnit || "sqft"}`,
      Icon: Maximize,
    });
  }
  if (hasFurnishing) {
    specTiles.push({
      key: "furnishing",
      label: "Furnishing",
      value: String(property.furnishing).replace(/-/g, " "),
      Icon: Sofa,
      capitalize: true,
    });
  }
  if (hasFacing) {
    specTiles.push({
      key: "facing",
      label: "Facing",
      value: String(rawFacing).trim(),
      Icon: Compass,
      capitalize: true,
    });
  }
  if (hasParking) {
    specTiles.push({
      key: "parking",
      label: "Parking",
      value:
        typeof rawParking === "number"
          ? `${rawParking} Space${rawParking > 1 ? "s" : ""}`
          : parkingText || "Available",
      Icon: Car,
    });
  }

  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-[#E9E5DE] bg-[#FFFFFF] shadow-2xs transition-all duration-300 hover:border-[#B59A70]/70 hover:shadow-md md:flex-row">
      {/* Left Side: Large Property Image */}
      <div
        onClick={() => onViewDetails(property._id)}
        className="relative aspect-[16/10] w-full shrink-0 cursor-pointer overflow-hidden bg-[#F2EEE6] md:aspect-auto md:min-h-[245px] md:w-[285px] lg:w-[310px]"
      >
        {showImage ? (
          <img
            src={imageUrl}
            alt={property.title || "Property listing"}
            width="680"
            height="460"
            loading="lazy"
            decoding="async"
            onError={() => setImageFailed(true)}
            className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-[#777777]">
            <ImageOff size={28} />
            <span className="text-xs font-medium">No Image Available</span>
          </div>
        )}

        {/* Top Left: Verified Badge (only when actually admin-approved) */}
        <div className="absolute left-3 top-3 flex flex-wrap items-center gap-1.5">
          {property.status === "approved" && (
            <span className="inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-semibold text-emerald-800 shadow-xs backdrop-blur-xs">
              <CheckCircle2 size={12} />
              PropNexa Admin Verified
            </span>
          )}
        </div>

        {/* Top Right: Favorite Button */}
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
            className={`absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full shadow-xs backdrop-blur-xs transition disabled:opacity-60 ${
              isFavorited
                ? "bg-rose-500 text-white hover:bg-rose-600"
                : "bg-white/95 text-[#252525] hover:bg-white hover:text-rose-500"
            }`}
          >
            <Heart size={16} className={isFavorited ? "fill-current" : ""} />
          </button>
        )}

        {/* Bottom Left: Image Count Indicator */}
        <div className="absolute inset-x-3 bottom-3 flex items-center justify-between gap-2">
          {imageCount > 0 ? (
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#252525]/78 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur-xs">
              <Images size={12} />
              {imageCount} {imageCount === 1 ? "Photo" : "Photos"}
            </span>
          ) : (
            <span />
          )}

          {Number.isFinite(property.distanceKm) && (
            <span className="inline-flex items-center gap-1 rounded-lg bg-[#B59A70] px-2.5 py-1 text-[11px] font-semibold text-white shadow-xs">
              <MapPin size={11} />
              {property.distanceKm} km away
            </span>
          )}
        </div>
      </div>

      {/* Right Side: Listing Details */}
      <div className="flex min-w-0 flex-1 flex-col justify-between p-5 sm:p-6">
        <div>
          {/* Top Metadata Row + Price */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full border border-[#E9E5DE] bg-[#F2EEE6] px-2.5 py-0.5 text-[11px] font-semibold capitalize text-[#252525]">
                  For {property.listingType || "Sale"}
                </span>
                {property.propertyType && (
                  <span className="rounded-full border border-[#E9E5DE] bg-[#FFFFFF] px-2.5 py-0.5 text-[11px] font-medium capitalize text-[#777777]">
                    {property.propertyType}
                  </span>
                )}
              </div>

              <h3 className="mt-2.5 line-clamp-2 font-display text-lg font-semibold leading-snug text-[#252525] sm:text-xl">
                <button
                  type="button"
                  onClick={() => onViewDetails(property._id)}
                  className="text-left transition-colors hover:text-[#B59A70] focus-visible:outline-none focus-visible:underline"
                >
                  {property.title || "Untitled Property"}
                </button>
              </h3>

              <p className="mt-1.5 flex items-center gap-1.5 text-sm text-[#777777]">
                <MapPin size={14} className="shrink-0 text-[#B59A70]" />
                <span className="truncate">{formatLocation(property)}</span>
              </p>
            </div>

            {/* Prominent Price Block */}
            <div className="shrink-0 border-t border-[#E9E5DE] pt-3 sm:border-t-0 sm:pt-0 sm:text-right">
              <p className="font-display text-2xl font-bold tracking-tight text-[#252525]">
                {formatPrice(property.price, property.listingType)}
              </p>
              {pricePerSqft !== null && (
                <p className="mt-0.5 text-xs font-medium text-[#777777]">
                  ₹{pricePerSqft.toLocaleString("en-IN")} / sqft
                </p>
              )}
            </div>
          </div>

          {/* Specification Strip */}
          {specTiles.length > 0 ? (
            <div className="mt-4 grid grid-cols-2 gap-2.5 xl:grid-cols-4">
              {specTiles.slice(0, 4).map(({ key, label, value, Icon, capitalize }) => (
                <div
                  key={key}
                  className="min-w-0 rounded-xl border border-[#E9E5DE] bg-[#F7F5F0] px-2.5 py-2"
                >
                  <span className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-[#777777]">
                    <Icon size={12} className="shrink-0 text-[#B59A70]" aria-hidden="true" />
                    {label}
                  </span>
                  <p
                    className={`mt-0.5 text-xs font-semibold leading-snug text-[#252525] sm:text-[13px] ${
                      capitalize ? "capitalize" : ""
                    }`}
                  >
                    {value}
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <p className="mt-4 rounded-xl border border-[#E9E5DE] bg-[#F7F5F0] px-3.5 py-2.5 text-xs text-[#777777]">
              View full details for complete property specifications.
            </p>
          )}

          {/* Extra Amenities / Description Snippet (real data only) */}
          {property.description ? (
            <p className="mt-3 line-clamp-2 text-xs leading-relaxed text-[#777777] sm:text-sm">
              {property.description}
            </p>
          ) : null}

          {matchExplanation && (
            <p className="mt-3 flex items-start gap-1.5 rounded-xl border border-[#E9E5DE] bg-[#F2EEE6] px-3.5 py-2 text-xs leading-5 text-[#252525]">
              <Sparkles size={13} className="mt-0.5 shrink-0 text-[#B59A70]" />
              <span>{matchExplanation}</span>
            </p>
          )}
        </div>

        {/* Bottom Actions */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#E9E5DE] pt-4">
          <div className="flex flex-wrap items-center gap-1.5">
            {Array.isArray(property.amenities) &&
              property.amenities.slice(0, 3).map((amenity) => (
                <span
                  key={amenity}
                  className="rounded-full border border-[#E9E5DE] bg-[#FFFFFF] px-2.5 py-0.5 text-[11px] text-[#777777]"
                >
                  {amenity}
                </span>
              ))}
            {Array.isArray(property.amenities) && property.amenities.length > 3 && (
              <span className="text-[11px] font-medium text-[#777777]">
                +{property.amenities.length - 3} more
              </span>
            )}
          </div>

          <div className="flex w-full items-center gap-2.5 sm:w-auto">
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
              className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border px-4 py-2.5 text-xs font-semibold transition sm:flex-none ${
                inCompare
                  ? "border-[#B59A70] bg-[#F2EEE6] text-[#252525]"
                  : "border-[#E9E5DE] bg-[#FFFFFF] text-[#252525] hover:border-[#B59A70] hover:bg-[#F7F5F0]"
              }`}
            >
              <Scale size={14} className={inCompare ? "text-[#B59A70]" : "text-[#777777]"} />
              <span>{inCompare ? "Added to Compare" : "Compare"}</span>
            </button>

            <button
              type="button"
              onClick={() => onViewDetails(property._id)}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#B59A70] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#9F845B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B59A70] sm:flex-none"
            >
              View Details
              <ArrowRight size={15} />
            </button>
          </div>
        </div>
      </div>
    </article>
  );
};

export default memo(ExplorePropertyCard);
