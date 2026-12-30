import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, X, ImageOff } from "lucide-react";

function GalleryImageViewer({ images, currentIndex, onClose, onNavigate }) {
  const [failedId, setFailedId] = useState(null);
  const total = images.length;
  const activeImage =
    currentIndex >= 0 && currentIndex < total ? images[currentIndex] : null;

  useEffect(() => {
    if (!activeImage) return undefined;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        onClose();
      } else if (event.key === "ArrowLeft" && total > 1) {
        onNavigate((currentIndex - 1 + total) % total);
      } else if (event.key === "ArrowRight" && total > 1) {
        onNavigate((currentIndex + 1) % total);
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [activeImage, currentIndex, total, onClose, onNavigate]);

  if (!activeImage) return null;

  const isFailed = failedId === activeImage.id;
  const handlePrev = () => onNavigate((currentIndex - 1 + total) % total);
  const handleNext = () => onNavigate((currentIndex + 1) % total);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${activeImage.title} fullscreen preview`}
      className="fixed inset-0 z-[100] flex flex-col justify-between bg-[#141414]/94 p-4 backdrop-blur-sm sm:p-6"
      onClick={onClose}
    >
      {/* Top Bar */}
      <div
        className="flex items-center justify-between gap-4 text-white"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#E0C28A]">
            {activeImage.category}
          </p>
          <h2 className="truncate font-display text-base font-semibold sm:text-lg">
            {activeImage.title}
          </h2>
        </div>

        <div className="flex shrink-0 items-center gap-3">
          <span className="rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-medium tabular-nums text-white/90">
            {currentIndex + 1} / {total}
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close fullscreen viewer"
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/25 bg-white/10 text-white transition hover:border-[#B59A70] hover:bg-[#B59A70]"
          >
            <X size={20} />
          </button>
        </div>
      </div>

      {/* Main Image Stage */}
      <div
        className="relative my-4 flex min-h-0 flex-1 items-center justify-center"
        onClick={(e) => e.stopPropagation()}
      >
        {total > 1 && (
          <button
            type="button"
            onClick={handlePrev}
            aria-label="Previous image"
            className="absolute left-0 z-10 inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/25 bg-black/55 text-white backdrop-blur-xs transition hover:border-[#B59A70] hover:bg-[#B59A70] sm:left-2 sm:h-12 sm:w-12"
          >
            <ChevronLeft size={22} />
          </button>
        )}

        {!isFailed ? (
          <img
            src={activeImage.src}
            alt={activeImage.alt}
            onError={() => setFailedId(activeImage.id)}
            className="max-h-[76vh] max-w-[calc(100%-3rem)] rounded-lg object-contain shadow-2xl sm:max-w-[calc(100%-7rem)]"
          />
        ) : (
          <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-white/15 bg-white/5 px-10 py-16 text-white/75">
            <ImageOff size={36} />
            <p className="text-sm">Unable to load this photograph.</p>
          </div>
        )}

        {total > 1 && (
          <button
            type="button"
            onClick={handleNext}
            aria-label="Next image"
            className="absolute right-0 z-10 inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/25 bg-black/55 text-white backdrop-blur-xs transition hover:border-[#B59A70] hover:bg-[#B59A70] sm:right-2 sm:h-12 sm:w-12"
          >
            <ChevronRight size={22} />
          </button>
        )}
      </div>

      {/* Subtle Bottom Helper */}
      <div
        className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-center text-xs text-white/70"
        onClick={(e) => e.stopPropagation()}
      >
        <span>Use ← / → arrow keys to browse</span>
        <span aria-hidden="true">•</span>
        <span>Press Esc to close</span>
      </div>
    </div>
  );
}

export default GalleryImageViewer;
