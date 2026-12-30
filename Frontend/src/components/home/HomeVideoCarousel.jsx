import { useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Film, Play, VideoOff } from "lucide-react";
import Container from "../common/Container";
import { SHOWCASE_VIDEOS } from "../../data/showcaseVideos";

function HomeVideoCarousel() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [brokenIds, setBrokenIds] = useState({});
  const videoRef = useRef(null);

  const total = SHOWCASE_VIDEOS.length;

  const pauseCurrentVideo = () => {
    if (videoRef.current) {
      videoRef.current.pause();
    }
    setIsPlaying(false);
  };

  const handlePrev = () => {
    if (total <= 1) return;
    pauseCurrentVideo();
    setActiveIndex((prev) => (prev - 1 + total) % total);
  };

  const handleNext = () => {
    if (total <= 1) return;
    pauseCurrentVideo();
    setActiveIndex((prev) => (prev + 1) % total);
  };

  const handlePlayClick = () => {
    if (!videoRef.current) return;
    const playPromise = videoRef.current.play();
    if (playPromise && typeof playPromise.then === "function") {
      playPromise
        .then(() => setIsPlaying(true))
        .catch(() => setIsPlaying(false));
    } else {
      setIsPlaying(true);
    }
  };

  const current = total > 0 ? SHOWCASE_VIDEOS[activeIndex] : null;
  const isCurrentBroken = current ? Boolean(brokenIds[current.id]) : false;

  return (
    <section
      aria-labelledby="video-showcase-heading"
      className="border-t border-[#E9E5DE] bg-[#F7F5F0] py-14 sm:py-16"
    >
      <Container>
        {/* Header Bar matching Promotional Gallery */}
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.22em] text-[#B59A70]">
              <Film size={14} aria-hidden="true" />
              PropNexa Video Showcase
            </p>
            <h2
              id="video-showcase-heading"
              className="mt-1.5 font-display text-2xl font-semibold tracking-tight text-[#252525] sm:text-3xl"
            >
              Discover Properties Through Video
            </h2>
          </div>

          {total > 1 && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handlePrev}
                aria-label="Previous property video"
                className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#E9E5DE] bg-[#FFFFFF] text-[#252525] transition hover:border-[#B59A70] hover:bg-[#B59A70] hover:text-white"
              >
                <ChevronLeft size={18} />
              </button>
              <button
                type="button"
                onClick={handleNext}
                aria-label="Next property video"
                className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#E9E5DE] bg-[#FFFFFF] text-[#252525] transition hover:border-[#B59A70] hover:bg-[#B59A70] hover:text-white"
              >
                <ChevronRight size={18} />
              </button>
            </div>
          )}
        </div>

        {/* Empty State when no MP4 videos have been uploaded yet */}
        {total === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#E9E5DE] bg-[#FFFFFF] px-6 py-16 text-center shadow-2xs">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-[#E9E5DE] bg-[#F7F5F0] text-[#B59A70]">
              <Film size={26} aria-hidden="true" />
            </div>
            <h3 className="mt-4 font-display text-xl font-semibold text-[#252525]">
              Property Videos Coming Soon
            </h3>
            <p className="mt-1.5 max-w-md text-sm text-[#777777]">
              Upload your MP4 walkthrough videos to{" "}
              <code className="rounded bg-[#F2EEE6] px-1.5 py-0.5 text-xs text-[#252525]">
                Frontend/public/videos/
              </code>{" "}
              and register them in{" "}
              <code className="rounded bg-[#F2EEE6] px-1.5 py-0.5 text-xs text-[#252525]">
                showcaseVideos.js
              </code>{" "}
              to showcase playable tours here.
            </p>
          </div>
        ) : (
          /* Playable Video Carousel Frame */
          <div className="overflow-hidden rounded-2xl border border-[#E9E5DE] bg-[#FFFFFF] shadow-xs">
            <div className="relative aspect-video w-full overflow-hidden bg-[#141210]">
              {isCurrentBroken ? (
                <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-[#F2EEE6] text-[#777777]">
                  <VideoOff size={32} />
                  <p className="text-sm font-medium text-[#252525]">
                    Video source unavailable
                  </p>
                  <p className="text-xs text-[#777777]">
                    Please verify the uploaded MP4 file path.
                  </p>
                </div>
              ) : (
                <>
                  <video
                    key={current.id}
                    ref={videoRef}
                    src={current.poster ? current.src : `${current.src}#t=0.1`}
                    poster={current.poster || undefined}
                    controls={isPlaying}
                    playsInline
                    preload="metadata"
                    onPlay={() => setIsPlaying(true)}
                    onPause={() => setIsPlaying(false)}
                    onEnded={() => setIsPlaying(false)}
                    onError={() =>
                      setBrokenIds((prev) => ({
                        ...prev,
                        [current.id]: true,
                      }))
                    }
                    className="h-full w-full object-contain"
                  >
                    <source src={current.src} type="video/mp4" />
                    Your browser does not support HTML5 MP4 video playback.
                  </video>

                  {/* Custom Play Overlay (shown only while paused) */}
                  {!isPlaying && (
                    <button
                      type="button"
                      onClick={handlePlayClick}
                      aria-label={`Play video: ${current.title}`}
                      className="group absolute inset-0 flex items-center justify-center bg-[#141210]/35 transition hover:bg-[#141210]/45"
                    >
                      <span className="inline-flex h-16 w-16 items-center justify-center rounded-full border-2 border-[#E2BE68] bg-[#252525]/85 text-[#E2BE68] shadow-xl backdrop-blur-xs transition duration-200 group-hover:scale-105 group-hover:bg-[#B59A70] group-hover:text-white sm:h-20 sm:w-20">
                        <Play size={28} className="ml-1 fill-current" />
                      </span>
                    </button>
                  )}
                </>
              )}

              {/* Left / Right Overlay Carousel Arrows */}
              {total > 1 && (
                <>
                  <button
                    type="button"
                    onClick={handlePrev}
                    aria-label="Previous video"
                    className="absolute left-3 top-1/2 z-10 inline-flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-white/30 bg-black/50 text-white backdrop-blur-xs transition hover:border-[#B59A70] hover:bg-[#B59A70] sm:left-4"
                  >
                    <ChevronLeft size={18} />
                  </button>
                  <button
                    type="button"
                    onClick={handleNext}
                    aria-label="Next video"
                    className="absolute right-3 top-1/2 z-10 inline-flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-white/30 bg-black/50 text-white backdrop-blur-xs transition hover:border-[#B59A70] hover:bg-[#B59A70] sm:right-4"
                  >
                    <ChevronRight size={18} />
                  </button>
                </>
              )}
            </div>

            {/* Video Title & Description */}
            <div className="border-t border-[#E9E5DE] bg-[#FFFFFF] px-5 py-4 sm:px-6">
              <h3 className="font-display text-lg font-semibold text-[#252525]">
                {current.title}
              </h3>
              {current.description && (
                <p className="mt-1 text-sm text-[#777777]">
                  {current.description}
                </p>
              )}
            </div>
          </div>
        )}
      </Container>
    </section>
  );
}

export default HomeVideoCarousel;
