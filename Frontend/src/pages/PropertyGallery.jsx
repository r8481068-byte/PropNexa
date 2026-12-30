import { useMemo, useState } from "react";
import { Search, X, ImageOff, Expand, SlidersHorizontal } from "lucide-react";
import Container from "../components/common/Container";
import GalleryImageViewer from "../components/gallery/GalleryImageViewer";
import {
  PROPERTY_GALLERY_CATEGORIES,
  PROPERTY_GALLERY_IMAGES,
} from "../data/galleryImages";

function PropertyGallery() {
  const [selectedCategory, setSelectedCategory] = useState("All Properties");
  const [searchQuery, setSearchQuery] = useState("");
  const [viewerIndex, setViewerIndex] = useState(null);
  const [brokenIds, setBrokenIds] = useState({});

  const filteredImages = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return PROPERTY_GALLERY_IMAGES.filter((img) => {
      const matchesCategory =
        selectedCategory === "All Properties" ||
        img.category === selectedCategory;
      if (!matchesCategory) return false;
      if (!q) return true;
      return (
        img.category.toLowerCase().includes(q) ||
        img.title.toLowerCase().includes(q) ||
        (img.keywords || []).some((kw) => kw.toLowerCase().includes(q))
      );
    });
  }, [selectedCategory, searchQuery]);

  const hasFilters =
    selectedCategory !== "All Properties" || searchQuery.trim().length > 0;

  const handleClearFilters = () => {
    setSelectedCategory("All Properties");
    setSearchQuery("");
    setViewerIndex(null);
  };

  return (
    <div className="min-h-screen bg-[#FFFFFF] pb-20 text-[#252525]">
      {/* Header Banner */}
      <section className="border-b border-[#E9E5DE] bg-[#F7F5F0] py-14 sm:py-16">
        <Container>
          <div className="mx-auto max-w-3xl text-center">
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#B59A70]">
              Curated Photography
            </p>
            <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight text-[#252525] sm:text-5xl">
              Explore Property Gallery
            </h1>
            <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-[#777777] sm:text-base">
              Discover beautiful properties, architectural designs and inspiring
              spaces.
            </p>
          </div>

          {/* Search & Category Filter Bar */}
          <div className="mx-auto mt-8 max-w-4xl rounded-2xl border border-[#E9E5DE] bg-[#FFFFFF] p-4 shadow-sm">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-[1.1fr_1.4fr_auto] lg:items-end">
              {/* Property Type Dropdown */}
              <div>
                <label
                  htmlFor="gallery-property-type"
                  className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#777777]"
                >
                  <SlidersHorizontal size={13} className="text-[#B59A70]" />
                  Property Type
                </label>
                <select
                  id="gallery-property-type"
                  name="propertyType"
                  value={selectedCategory}
                  onChange={(e) => {
                    setSelectedCategory(e.target.value);
                    setViewerIndex(null);
                  }}
                  className="w-full rounded-xl border border-[#E9E5DE] bg-[#F7F5F0] px-3.5 py-2.5 text-sm text-[#252525] outline-none transition focus:border-[#B59A70] focus:bg-[#FFFFFF]"
                >
                  {PROPERTY_GALLERY_CATEGORIES.map((category) => (
                    <option key={category} value={category}>
                      {category}
                    </option>
                  ))}
                </select>
              </div>

              {/* Search Input */}
              <div>
                <label
                  htmlFor="gallery-search-input"
                  className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#777777]"
                >
                  Search Category
                </label>
                <div className="relative flex items-center rounded-xl border border-[#E9E5DE] bg-[#F7F5F0] px-3 py-2.5 transition focus-within:border-[#B59A70] focus-within:bg-[#FFFFFF]">
                  <Search
                    size={16}
                    className="mr-2 shrink-0 text-[#B59A70]"
                    aria-hidden="true"
                  />
                  <input
                    id="gallery-search-input"
                    name="gallerySearch"
                    type="text"
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      setViewerIndex(null);
                    }}
                    placeholder="Search property type..."
                    className="w-full min-w-0 bg-transparent text-sm text-[#252525] placeholder:text-[#777777] outline-none"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery("")}
                      aria-label="Clear search query"
                      className="ml-1 rounded-md p-0.5 text-[#777777] hover:bg-[#F2EEE6] hover:text-[#252525]"
                    >
                      <X size={15} />
                    </button>
                  )}
                </div>
              </div>

              {/* Clear Filters Button */}
              <button
                type="button"
                onClick={handleClearFilters}
                disabled={!hasFilters}
                className="inline-flex h-[42px] items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-[#E9E5DE] bg-[#FFFFFF] px-4 text-sm font-medium text-[#252525] transition hover:border-[#B59A70] hover:bg-[#F7F5F0] disabled:cursor-not-allowed disabled:opacity-45"
              >
                <X size={15} />
                Clear Filters
              </button>
            </div>
          </div>
        </Container>
      </section>

      {/* Gallery Grid */}
      <Container className="pt-10">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-2 text-xs text-[#777777] sm:text-sm">
          <p>
            Showing{" "}
            <strong className="font-semibold text-[#252525]">
              {filteredImages.length}
            </strong>{" "}
            {filteredImages.length === 1 ? "photograph" : "photographs"}
            {selectedCategory !== "All Properties"
              ? ` in ${selectedCategory}`
              : " across all categories"}
          </p>
          <p>Click any photograph to view fullscreen</p>
        </div>

        {filteredImages.length === 0 ? (
          <div className="mx-auto max-w-lg rounded-2xl border border-dashed border-[#E9E5DE] bg-[#F7F5F0] px-6 py-16 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-[#E9E5DE] bg-[#FFFFFF] text-[#B59A70]">
              <Search size={24} />
            </div>
            <h2 className="mt-4 font-display text-xl font-semibold text-[#252525]">
              No Matching Photographs Found
            </h2>
            <p className="mt-2 text-sm text-[#777777]">
              Try selecting a different property type or clearing your search
              filters.
            </p>
            <button
              type="button"
              onClick={handleClearFilters}
              className="mt-6 inline-flex items-center gap-2 rounded-lg bg-[#B59A70] px-5 py-2.5 text-sm font-medium text-white transition hover:bg-[#9F845B]"
            >
              Clear Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            {filteredImages.map((item, idx) => {
              const isBroken = Boolean(brokenIds[item.id]);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setViewerIndex(idx)}
                  aria-label={`Open ${item.title} (${item.category}) fullscreen`}
                  className="group flex flex-col overflow-hidden rounded-xl border border-[#E9E5DE] bg-[#FFFFFF] text-left shadow-2xs transition-all duration-300 hover:-translate-y-1 hover:border-[#B59A70] hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B59A70]"
                >
                  <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#F2EEE6]">
                    {!isBroken ? (
                      <img
                        src={item.src}
                        alt={item.alt}
                        loading="lazy"
                        decoding="async"
                        onError={() =>
                          setBrokenIds((prev) => ({
                            ...prev,
                            [item.id]: true,
                          }))
                        }
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                    ) : (
                      <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 text-[#777777]">
                        <ImageOff size={24} />
                        <span className="text-xs">Image unavailable</span>
                      </div>
                    )}

                    <span className="absolute right-2.5 top-2.5 inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/90 text-[#252525] opacity-0 shadow-xs backdrop-blur-xs transition group-hover:opacity-100">
                      <Expand size={14} />
                    </span>

                    <span className="absolute bottom-2.5 left-2.5 rounded-full bg-white/92 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#252525] backdrop-blur-xs">
                      {item.category}
                    </span>
                  </div>

                  <div className="p-3.5">
                    <h2 className="line-clamp-1 text-sm font-semibold text-[#252525]">
                      {item.title}
                    </h2>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </Container>

      {/* Fullscreen Image Viewer */}
      <GalleryImageViewer
        images={filteredImages}
        currentIndex={viewerIndex ?? -1}
        onClose={() => setViewerIndex(null)}
        onNavigate={(nextIdx) => setViewerIndex(nextIdx)}
      />
    </div>
  );
}

export default PropertyGallery;
