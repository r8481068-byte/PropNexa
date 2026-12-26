
import { Building2 } from "lucide-react";

import PropertyCard from "./PropertyCard";
import PropertyCardSkeleton from "./PropertyCardSkeleton";

const PropertyGrid = ({
  properties,
  onViewDetails,
  loading = false,
  skeletonCount = 6,
  emptyTitle = "No Properties Found",
  emptyMessage = "There are currently no approved properties matching your view.",
  emptyAction = null,
  favoriteIds = null,
  onToggleFavorite = null,
  favoriteBusyId = null,
  explanations = null,
}) => {
  if (loading) {
    return (
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: skeletonCount }).map((_, index) => (
          <PropertyCardSkeleton key={index} />
        ))}
      </div>
    );
  }

  if (!properties || properties.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
          <Building2 size={28} />
        </div>

        <h3 className="mt-4 text-lg font-semibold text-slate-900">
          {emptyTitle}
        </h3>

        <p className="mt-2 max-w-md text-sm text-slate-500">
          {emptyMessage}
        </p>

        {emptyAction && <div className="mt-6">{emptyAction}</div>}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-3">
      {properties.map((property) => (
        <PropertyCard
          key={property._id}
          property={property}
          onViewDetails={onViewDetails}
          isFavorited={
            favoriteIds ? favoriteIds.has(property._id) : false
          }
          onToggleFavorite={onToggleFavorite}
          favoriteBusy={favoriteBusyId === property._id}
          matchExplanation={
            explanations ? explanations[property._id] || "" : ""
          }
        />
      ))}
    </div>
  );
};

export default PropertyGrid;
