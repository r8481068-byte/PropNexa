import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  ChevronLeft,
  ChevronRight,
  MapPin,
  Maximize,
  Home,
  ArrowRight,
  ImageOff,
} from "lucide-react";
import Container from "../common/Container";
import { FEATURED_PROJECTS } from "../../data/featuredProjects";

function FeaturedProjectsSection() {
  const trackRef = useRef(null);
  const [brokenImages, setBrokenImages] = useState({});

  const scrollTrack = (direction) => {
    trackRef.current?.scrollBy({ left: direction * 360, behavior: "smooth" });
  };

  return (
    <section className="border-t border-[#E9E5DE] bg-[#F7F5F0] py-16 sm:py-24">
      <Container>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#B59A70]">
              External Reference Showcase
            </p>
            <h2 className="mt-2 font-display text-2xl font-semibold tracking-tight text-[#252525] sm:text-4xl">
              Featured Real Estate Projects in India
            </h2>
            <p className="mt-2 text-sm text-[#777777]">
              Curated external reference developments across India (not
              PropNexa-verified or admin-approved listings).
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => scrollTrack(-1)}
              aria-label="Previous featured project"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#E9E5DE] bg-[#FFFFFF] text-[#252525] transition hover:border-[#B59A70] hover:bg-[#B59A70] hover:text-white"
            >
              <ChevronLeft size={18} />
            </button>
            <button
              type="button"
              onClick={() => scrollTrack(1)}
              aria-label="Next featured project"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#E9E5DE] bg-[#FFFFFF] text-[#252525] transition hover:border-[#B59A70] hover:bg-[#B59A70] hover:text-white"
            >
              <ChevronRight size={18} />
            </button>
          </div>
        </div>

        <div
          ref={trackRef}
          className="lux-scroll mt-10 flex items-stretch gap-6 overflow-x-auto pb-4 snap-x snap-mandatory"
        >
          {FEATURED_PROJECTS.map((proj) => {
            const isBroken = Boolean(brokenImages[proj.id]);
            const isReady = proj.status === "Ready to Move";
            return (
              <article
                key={proj.id}
                className="group flex w-[300px] shrink-0 snap-start flex-col overflow-hidden rounded-xl border border-[#E9E5DE] bg-[#FFFFFF] shadow-2xs transition-all duration-300 hover:-translate-y-1 hover:shadow-md sm:w-[340px]"
              >
                <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#F2EEE6]">
                  {!isBroken ? (
                    <img
                      src={proj.image}
                      alt={proj.name}
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      onError={() =>
                        setBrokenImages((prev) => ({
                          ...prev,
                          [proj.id]: true,
                        }))
                      }
                      className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                    />
                  ) : (
                    <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-[#777777]">
                      <ImageOff size={26} />
                      <span className="text-xs">Project image unavailable</span>
                    </div>
                  )}

                  <span
                    className={`absolute left-3 top-3 rounded-full px-3 py-1 text-[11px] font-medium backdrop-blur-sm ${
                      isReady
                        ? "bg-white/95 text-emerald-800"
                        : "bg-[#252525]/80 text-white"
                    }`}
                  >
                    {proj.status}
                  </span>

                  <span className="absolute bottom-3 left-3 rounded bg-white/92 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider text-[#777777]">
                    External Reference
                  </span>
                </div>

                <div className="flex flex-1 flex-col p-5">
                  <h3 className="text-lg font-semibold text-[#252525]">
                    {proj.name}
                  </h3>

                  <p className="mt-1.5 flex items-center gap-1.5 text-sm text-[#777777]">
                    <MapPin size={14} className="shrink-0 text-[#B59A70]" />
                    <span className="truncate">{proj.location}</span>
                  </p>

                  <p className="mt-3 text-base font-semibold text-[#252525]">
                    {proj.price}
                  </p>

                  <div className="mt-3 space-y-1.5 border-t border-[#E9E5DE] pt-3 text-xs text-[#777777]">
                    <p className="flex items-start gap-2">
                      <Home
                        size={13}
                        className="mt-0.5 shrink-0 text-[#B59A70]"
                      />
                      <span className="line-clamp-1">{proj.type}</span>
                    </p>
                    <p className="flex items-center gap-2">
                      <Maximize
                        size={13}
                        className="shrink-0 text-[#B59A70]"
                      />
                      <span>{proj.area}</span>
                    </p>
                  </div>

                  <Link
                    to={`/featured-projects/${proj.slug}`}
                    className="mt-auto inline-flex w-full items-center justify-center gap-2 rounded-lg border border-[#B59A70] bg-transparent px-4 py-2.5 text-sm font-medium text-[#252525] transition hover:bg-[#B59A70] hover:text-white"
                  >
                    View Details
                    <ArrowRight size={14} />
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      </Container>
    </section>
  );
}

export default FeaturedProjectsSection;
