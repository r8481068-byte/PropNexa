import { useRef, useState } from "react";
import { Film, Play } from "lucide-react";

/**
 * Displays Owner-uploaded videos strictly belonging to the current property.
 * Completely hidden (returns null) when the property has no valid uploaded videos.
 * Separate from the homepage SHOWCASE_VIDEOS registry.
 */
const PropertyVideosSection = ({ videos = [], propertyTitle = "Property" }) => {
  const validVideos = Array.isArray(videos)
    ? videos.filter((vid) => typeof vid?.url === "string" && vid.url.trim().length > 0)
    : [];

  const [playingKey, setPlayingKey] = useState(null);
  const videoRefs = useRef({});

  if (validVideos.length === 0) return null;

  const pauseOthers = (activeKey) => {
    Object.entries(videoRefs.current).forEach(([key, el]) => {
      if (key !== activeKey && el && !el.paused) {
        el.pause();
      }
    });
  };

  const handlePlayOverlayClick = (key) => {
    const el = videoRefs.current[key];
    if (!el) return;
    pauseOthers(key);
    const playPromise = el.play();
    if (playPromise && typeof playPromise.then === "function") {
      playPromise
        .then(() => setPlayingKey(key))
        .catch(() => setPlayingKey(null));
    } else {
      setPlayingKey(key);
    }
  };

  return (
    <section
      aria-labelledby="property-videos-heading"
      className="mt-6 rounded-2xl border border-[#E9E5DE] bg-[#FFFFFF] p-4 shadow-sm sm:p-6"
    >
      <div className="mb-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#E9E5DE] bg-[#F7F5F0] text-[#B59A70]">
            <Film size={18} aria-hidden="true" />
          </div>
          <div>
            <h2
              id="property-videos-heading"
              className="font-display text-lg font-bold text-[#252525]"
            >
              Property Videos
            </h2>
            <p className="text-xs text-[#777777]">
              {validVideos.length === 1
                ? "1 uploaded walkthrough video"
                : `${validVideos.length} uploaded walkthrough videos`}
            </p>
          </div>
        </div>
      </div>

      <div
        className={`grid grid-cols-1 gap-4 ${
          validVideos.length > 1 ? "md:grid-cols-2" : ""
        }`}
      >
        {validVideos.map((vid, idx) => {
          const itemKey = vid.publicId || `${vid.url}-${idx}`;
          const isPlaying = playingKey === itemKey;

          return (
            <div
              key={itemKey}
              className="overflow-hidden rounded-xl border border-[#E9E5DE] bg-[#141210]"
            >
              <div className="relative aspect-video w-full">
                <video
                  ref={(node) => {
                    if (node) videoRefs.current[itemKey] = node;
                    else delete videoRefs.current[itemKey];
                  }}
                  src={vid.url.includes("#") ? vid.url : `${vid.url}#t=0.1`}
                  controls={isPlaying}
                  playsInline
                  preload="metadata"
                  onPlay={() => {
                    pauseOthers(itemKey);
                    setPlayingKey(itemKey);
                  }}
                  onPause={() => {
                    setPlayingKey((prev) => (prev === itemKey ? null : prev));
                  }}
                  onEnded={() => {
                    setPlayingKey((prev) => (prev === itemKey ? null : prev));
                  }}
                  aria-label={`${propertyTitle} video ${idx + 1}`}
                  className="h-full w-full object-contain"
                >
                  Your browser does not support HTML5 video playback.
                </video>

                {!isPlaying && (
                  <button
                    type="button"
                    onClick={() => handlePlayOverlayClick(itemKey)}
                    aria-label={`Play ${propertyTitle} video ${idx + 1}`}
                    className="group absolute inset-0 flex items-center justify-center bg-[#141210]/30 transition hover:bg-[#141210]/40"
                  >
                    <span className="inline-flex h-14 w-14 items-center justify-center rounded-full border-2 border-[#E2BE68] bg-[#252525]/85 text-[#E2BE68] shadow-xl backdrop-blur-xs transition duration-200 group-hover:scale-105 group-hover:bg-[#B59A70] group-hover:text-white sm:h-16 sm:w-16">
                      <Play size={24} className="ml-0.5 fill-current" />
                    </span>
                  </button>
                )}
              </div>

              {validVideos.length > 1 && (
                <div className="border-t border-[#E9E5DE] bg-[#F7F5F0] px-3.5 py-2 text-xs font-medium text-[#252525]">
                  Video {idx + 1}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
};

export default PropertyVideosSection;
