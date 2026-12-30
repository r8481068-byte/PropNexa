import { useState } from "react";
import { Link } from "react-router-dom";
import {
  ChevronLeft,
  ChevronRight,
  Building2,
  ArrowRight,
  ImageOff,
} from "lucide-react";
import Container from "../common/Container";
import { PROMO_GALLERY_IMAGES } from "../../data/galleryImages";

function HomePromotionalGallery() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [brokenIds, setBrokenIds] = useState({});

  const total = PROMO_GALLERY_IMAGES.length;
  if (total === 0) return null;

  const current = PROMO_GALLERY_IMAGES[activeIndex];
  const nextOne = PROMO_GALLERY_IMAGES[(activeIndex + 1) % total];
  const nextTwo = PROMO_GALLERY_IMAGES[(activeIndex + 2) % total];

  const handlePrev = () =>
    setActiveIndex((prev) => (prev - 1 + total) % total);
  const handleNext = () => setActiveIndex((prev) => (prev + 1) % total);

  const renderImg = (item, className, eager = false) => {
    if (brokenIds[item.id]) {
      return (
        <div
          className={`flex flex-col items-center justify-center gap-2 bg-[#F2EEE6] text-[#777777] ${className}`}
        >
          <ImageOff size={28} />
          <span className="text-xs">Image unavailable</span>
        </div>
      );
    }
    return (
      <img
        src={item.src}
        alt={item.alt}
        loading={eager ? "eager" : "lazy"}
        decoding="async"
        onError={() =>
          setBrokenIds((prev) => ({
            ...prev,
            [item.id]: true,
          }))
        }
        className={className}
      />
    );
  };

  return (
    <section
      aria-labelledby="promo-gallery-heading"
      className="border-t border-[#E9E5DE] bg-[#FFFFFF] py-14 sm:py-16"
    >
      <Container>
        {/* Subtle Section Header Bar */}
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.22em] text-[#B59A70]">
              <Building2 size={14} aria-hidden="true" />
              PropNexa Signature Showcase
            </p>
            <h2
              id="promo-gallery-heading"
              className="mt-1.5 font-display text-2xl font-semibold tracking-tight text-[#252525] sm:text-3xl"
            >
              Experience Luxury Living with PropNexa
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrev}
              aria-label="Previous showcase photograph"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#E9E5DE] bg-[#FFFFFF] text-[#252525] transition hover:border-[#B59A70] hover:bg-[#B59A70] hover:text-white"
            >
              <ChevronLeft size={18} />
            </button>
            <button
              type="button"
              onClick={handleNext}
              aria-label="Next showcase photograph"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#E9E5DE] bg-[#FFFFFF] text-[#252525] transition hover:border-[#B59A70] hover:bg-[#B59A70] hover:text-white"
            >
              <ChevronRight size={18} />
            </button>
            <Link
              to="/gallery"
              className="ml-1 inline-flex items-center gap-1.5 rounded-lg border border-[#B59A70] px-4 py-2 text-xs font-semibold text-[#252525] transition hover:bg-[#B59A70] hover:text-white"
            >
              Explore Gallery
              <ArrowRight size={14} />
            </Link>
          </div>
        </div>

        {/* Dunes Ghana-inspired Editorial Collage Slider */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Primary Featured Slide */}
          <div className="group relative h-[320px] overflow-hidden rounded-2xl border border-[#E9E5DE] bg-[#F2EEE6] sm:h-[400px] lg:col-span-8 lg:h-[440px]">
            {renderImg(
              current,
              "h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03]",
              true
            )}

            {/* Clean low-height bottom scrim so photography remains unobstructed */}
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#1A1A1A]/82 via-[#1A1A1A]/38 to-transparent px-5 pb-5 pt-16 text-white sm:px-7 sm:pb-6">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <span className="inline-block rounded-full border border-white/25 bg-white/12 px-3 py-0.5 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#E0C28A] backdrop-blur-xs">
                    PropNexa
                  </span>
                  <p className="mt-2 font-display text-lg font-semibold leading-snug tracking-tight sm:text-2xl">
                    Discover Extraordinary Properties
                  </p>
                  <p className="mt-0.5 text-xs text-white/85 sm:text-sm">
                    {current.title}
                  </p>
                </div>
              </div>
            </div>

            {/* Overlay Prev/Next Arrows on Image */}
            <button
              type="button"
              onClick={handlePrev}
              aria-label="Previous image"
              className="absolute left-3 top-1/2 -translate-y-1/2 inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/30 bg-black/40 text-white backdrop-blur-xs transition hover:border-[#B59A70] hover:bg-[#B59A70] sm:left-4"
            >
              <ChevronLeft size={18} />
            </button>
            <button
              type="button"
              onClick={handleNext}
              aria-label="Next image"
              className="absolute right-3 top-1/2 -translate-y-1/2 inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/30 bg-black/40 text-white backdrop-blur-xs transition hover:border-[#B59A70] hover:bg-[#B59A70] sm:right-4"
            >
              <ChevronRight size={18} />
            </button>
          </div>

          {/* Right Editorial Preview Collage (Desktop) */}
          <div className="hidden gap-4 lg:col-span-4 lg:flex lg:flex-col">
            {[
              { item: nextOne, idx: (activeIndex + 1) % total },
              { item: nextTwo, idx: (activeIndex + 2) % total },
            ].map(({ item, idx }) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveIndex(idx)}
                aria-label={`View ${item.title}`}
                className="group relative h-[212px] w-full overflow-hidden rounded-2xl border border-[#E9E5DE] bg-[#F2EEE6] text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B59A70]"
              >
                {renderImg(
                  item,
                  "h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                )}
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/72 via-black/25 to-transparent p-4 pt-10 text-white">
                  <p className="text-xs font-medium text-white/95">
                    {item.title}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </div>
      </Container>
    </section>
  );
}

export default HomePromotionalGallery;
