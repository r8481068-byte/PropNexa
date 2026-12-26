const PropertyCardSkeleton = () => {
  return (
    <div
      className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
      aria-hidden="true"
    >
      <div className="aspect-[16/10] w-full animate-pulse bg-slate-200" />

      <div className="space-y-4 p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="h-5 w-3/4 animate-pulse rounded bg-slate-200" />
          <div className="h-5 w-16 animate-pulse rounded-full bg-slate-200" />
        </div>

        <div className="h-4 w-1/2 animate-pulse rounded bg-slate-200" />
        <div className="h-7 w-2/5 animate-pulse rounded bg-slate-200" />

        <div className="flex gap-4 border-t border-slate-100 pt-4">
          <div className="h-4 w-16 animate-pulse rounded bg-slate-200" />
          <div className="h-4 w-16 animate-pulse rounded bg-slate-200" />
          <div className="h-4 w-20 animate-pulse rounded bg-slate-200" />
        </div>

        <div className="h-10 w-full animate-pulse rounded-xl bg-slate-200" />
      </div>
    </div>
  );
};

export default PropertyCardSkeleton;
