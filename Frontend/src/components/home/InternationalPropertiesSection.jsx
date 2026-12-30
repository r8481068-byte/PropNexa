import { useRef, useState } from "react";
import { ChevronLeft, ChevronRight, MapPin, ImageOff } from "lucide-react";
import Container from "../common/Container";

// Destination inspiration/reference cards only (no invented prices, developers, or specs)
const INTERNATIONAL_DESTINATIONS = [
  {
    id: "downtown-dubai",
    name: "Downtown Dubai",
    location: "Dubai, UAE",
    image:
      "https://lagare.com/wp-content/uploads/2023/10/Downtown-Dubai-1.jpg",
  },
  {
    id: "dubai-marina",
    name: "Dubai Marina",
    location: "Dubai, UAE",
    image:
      "https://lagare.com/wp-content/uploads/2023/10/Dubai-Marina-1.jpg",
  },
  {
    id: "dubai-hills",
    name: "Dubai Hills",
    location: "Dubai, UAE",
    image:
      "https://lagare.com/wp-content/uploads/2023/10/Dubai-Hills.jpg",
  },
  {
    id: "london-mayfair",
    name: "London Skyline",
    location: "London, United Kingdom",
    image:
      "https://images.unsplash.com/photo-1513635269975-59663e0ac1ad?auto=format&fit=crop&w=1000&q=80",
  },
  {
    id: "singapore-marina",
    name: "Marina Bay",
    location: "Singapore",
    image:
      "https://images.unsplash.com/photo-1525625293386-3f8f99389edd?auto=format&fit=crop&w=1000&q=80",
  },
  {
    id: "new-york-manhattan",
    name: "Manhattan",
    location: "New York, USA",
    image:
      "https://images.unsplash.com/photo-1496442226666-8d4d0e62e6e9?auto=format&fit=crop&w=1000&q=80",
  },
];

function InternationalPropertiesSection() {
  const trackRef = useRef(null);
  const [brokenImages, setBrokenImages] = useState({});

  const scrollTrack = (direction) => {
    trackRef.current?.scrollBy({ left: direction * 360, behavior: "smooth" });
  };

  return (
    <section className="border-t border-[#E9E5DE] bg-[#FFFFFF] py-16 sm:py-24">
      <Container>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#B59A70]">
              Global Destinations
            </p>
            <h2 className="mt-2 font-display text-2xl font-semibold tracking-tight text-[#252525] sm:text-4xl">
              International Properties
            </h2>
            <p className="mt-2 max-w-2xl text-sm text-[#777777]">
              Explore remarkable residential destinations and premium
              developments around the world.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => scrollTrack(-1)}
              aria-label="Previous international destination"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#E9E5DE] bg-[#FFFFFF] text-[#252525] transition hover:border-[#B59A70] hover:bg-[#B59A70] hover:text-white"
            >
              <ChevronLeft size={18} />
            </button>
            <button
              type="button"
              onClick={() => scrollTrack(1)}
              aria-label="Next international destination"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#E9E5DE] bg-[#FFFFFF] text-[#252525] transition hover:border-[#B59A70] hover:bg-[#B59A70] hover:text-white"
            >
              <ChevronRight size={18} />
            </button>
          </div>
        </div>

        <div
          ref={trackRef}
          className="lux-scroll mt-10 flex gap-6 overflow-x-auto pb-4 snap-x snap-mandatory"
        >
          {INTERNATIONAL_DESTINATIONS.map((dest) => {
            const isBroken = Boolean(brokenImages[dest.id]);
            return (
              <article
                key={dest.id}
                className="group relative w-[290px] shrink-0 snap-start overflow-hidden rounded-xl border border-[#E9E5DE] bg-[#F2EEE6] shadow-2xs transition-all duration-300 hover:-translate-y-1 hover:shadow-md sm:w-[340px]"
              >
                <div className="relative aspect-[4/5] w-full overflow-hidden">
                  {!isBroken ? (
                    <img
                      src={dest.image}
                      alt={dest.name}
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      onError={() =>
                        setBrokenImages((prev) => ({
                          ...prev,
                          [dest.id]: true,
                        }))
                      }
                      className="h-full w-full object-cover transition duration-700 group-hover:scale-105"
                    />
                  ) : (
                    <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-[#777777]">
                      <ImageOff size={28} />
                      <span className="text-xs">Destination image unavailable</span>
                    </div>
                  )}

                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/35 to-transparent p-5 pt-16 text-white">
                    <h3 className="font-display text-xl font-semibold tracking-tight">
                      {dest.name}
                    </h3>
                    <p className="mt-1 flex items-center gap-1.5 text-xs text-white/85">
                      <MapPin size={13} className="shrink-0 text-[#E0C28A]" />
                      {dest.location}
                    </p>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </Container>
    </section>
  );
}

export default InternationalPropertiesSection;
