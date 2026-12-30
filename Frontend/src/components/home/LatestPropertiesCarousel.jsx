import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ChevronLeft,
  ChevronRight,
  MapPin,
  BedDouble,
  Bath,
  Maximize,
  CheckCircle2,
  ImageOff,
  AlertCircle,
  ArrowRight,
} from "lucide-react";
import Container from "../common/Container";
import { getAllProperties } from "../../services/propertyService";
import { getCardImageUrl } from "../../utils/imageOptimizer";
import { formatLocation, formatPrice } from "../buyer/propertyFormatters";

function LatestPropertiesCarousel() {
  const navigate = useNavigate();
  const trackRef = useRef(null);
  const [properties, setProperties] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [brokenImages, setBrokenImages] = useState({});

  useEffect(() => {
    let active = true;
    getAllProperties({ page: 1, limit: 12, sort: "newest" })
      .then((data) => {
        if (!active) return;
        setProperties(data.properties || []);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err.response?.data?.message ||
            "Unable to load latest properties right now."
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const scrollTrack = (direction) => {
    trackRef.current?.scrollBy({ left: direction * 350, behavior: "smooth" });
  };

  return (
    <section className="bg-[#FFFFFF] py-16 sm:py-24">
      <Container>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#B59A70]">
              Verified Listings
            </p>
            <h2 className="mt-2 font-display text-2xl font-semibold tracking-tight text-[#252525] sm:text-4xl">
              Latest Properties for Sale / Rent
            </h2>
            <p className="mt-2 text-sm text-[#777777]">
              Live approved residences and investments directly from PropNexa.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => scrollTrack(-1)}
              aria-label="Previous property"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#E9E5DE] bg-[#FFFFFF] text-[#252525] transition hover:border-[#B59A70] hover:bg-[#B59A70] hover:text-white"
            >
              <ChevronLeft size={18} />
            </button>
            <button
              type="button"
              onClick={() => scrollTrack(1)}
              aria-label="Next property"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#E9E5DE] bg-[#FFFFFF] text-[#252525] transition hover:border-[#B59A70] hover:bg-[#B59A70] hover:text-white"
            >
              <ChevronRight size={18} />
            </button>
            <Link
              to="/properties"
              className="ml-2 inline-flex items-center gap-1.5 rounded-lg border border-[#B59A70] px-3.5 py-2 text-xs font-semibold whitespace-nowrap text-[#252525] transition hover:bg-[#B59A70] hover:text-white sm:px-4"
            >
              View All
              <ArrowRight size={14} />
            </Link>
          </div>
        </div>

        {loading && (
          <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-80 animate-pulse rounded-xl border border-[#E9E5DE] bg-[#F2EEE6]"
              />
            ))}
          </div>
        )}

        {!loading && error && (
          <div className="mt-10 flex items-center gap-2.5 rounded-xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-700">
            <AlertCircle size={18} className="shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {!loading && !error && properties.length === 0 && (
          <div className="mt-10 rounded-xl border border-dashed border-[#E9E5DE] bg-[#F7F5F0] px-6 py-12 text-center">
            <p className="text-base font-semibold text-[#252525]">
              No approved properties available yet
            </p>
            <p className="mt-1 text-sm text-[#777777]">
              Check back soon or browse the complete catalog.
            </p>
          </div>
        )}

        {!loading && !error && properties.length > 0 && (
          <div
            ref={trackRef}
            className="lux-scroll mt-10 flex items-stretch gap-6 overflow-x-auto pb-4 snap-x snap-mandatory"
          >
            {properties.map((prop) => {
              const rawImg = prop.images?.[0]?.url;
              const imgUrl = rawImg ? getCardImageUrl(rawImg) : "";
              const broken = Boolean(brokenImages[prop._id]);
              return (
                <article
                  key={prop._id}
                  onClick={() => navigate(`/properties/${prop._id}`)}
                  className="group flex w-[300px] shrink-0 snap-start cursor-pointer flex-col overflow-hidden rounded-xl border border-[#E9E5DE] bg-[#FFFFFF] shadow-2xs transition-all duration-300 hover:-translate-y-1 hover:shadow-md sm:w-[340px]"
                >
                  <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#F2EEE6]">
                    {imgUrl && !broken ? (
                      <img
                        src={imgUrl}
                        alt={prop.title}
                        width="640"
                        height="400"
                        loading="lazy"
                        decoding="async"
                        onError={() =>
                          setBrokenImages((prev) => ({
                            ...prev,
                            [prop._id]: true,
                          }))
                        }
                        className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                      />
                    ) : (
                      <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-[#777777]">
                        <ImageOff size={26} />
                        <span className="text-xs">No image available</span>
                      </div>
                    )}

                    <div className="absolute inset-x-3 top-3 flex items-center justify-between gap-2">
                      <span className="rounded-full bg-white/95 px-3 py-1 text-[11px] font-medium capitalize text-[#252525] shadow-2xs backdrop-blur-sm">
                        For {prop.listingType || "sale"}
                      </span>
                      {prop.status === "approved" && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-medium text-emerald-800 shadow-2xs backdrop-blur-sm">
                          <CheckCircle2 size={12} />
                          Verified
                        </span>
                      )}
                    </div>

                    {prop.propertyType && (
                      <span className="absolute bottom-3 left-3 rounded bg-white/92 px-2.5 py-0.5 text-[11px] font-medium capitalize text-[#252525] backdrop-blur-sm">
                        {prop.propertyType}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-1 flex-col p-5">
                    <h3 className="line-clamp-1 text-lg font-semibold text-[#252525]">
                      {prop.title}
                    </h3>
                    <p className="mt-1.5 flex items-center gap-1.5 text-sm text-[#777777]">
                      <MapPin size={14} className="shrink-0 text-[#B59A70]" />
                      <span className="truncate">{formatLocation(prop)}</span>
                    </p>
                    <p className="mt-3 text-xl font-semibold text-[#252525]">
                      {formatPrice(prop.price, prop.listingType)}
                    </p>

                    <div className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-[#E9E5DE] pt-3 text-xs text-[#777777]">
                      {prop.bedrooms > 0 && (
                        <span className="inline-flex items-center gap-1">
                          <BedDouble size={14} className="text-[#B59A70]" />
                          {prop.bedrooms} Bed
                        </span>
                      )}
                      {prop.bathrooms > 0 && (
                        <span className="inline-flex items-center gap-1">
                          <Bath size={14} className="text-[#B59A70]" />
                          {prop.bathrooms} Bath
                        </span>
                      )}
                      {prop.area && (
                        <span className="inline-flex items-center gap-1">
                          <Maximize size={14} className="text-[#B59A70]" />
                          {Number(prop.area).toLocaleString("en-IN")}{" "}
                          {prop.areaUnit || "sqft"}
                        </span>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </Container>
    </section>
  );
}

export default LatestPropertiesCarousel;
