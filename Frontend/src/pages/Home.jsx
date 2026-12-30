import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Search, MapPin, Building2 } from "lucide-react";

import luxuryHero from "../assets/luxury-hero.jpg";
import Container from "../components/common/Container";
import AISearchBar from "../components/buyer/AISearchBar";
import LatestPropertiesCarousel from "../components/home/LatestPropertiesCarousel";
import FeaturedProjectsSection from "../components/home/FeaturedProjectsSection";
import InternationalPropertiesSection from "../components/home/InternationalPropertiesSection";
import HomePromotionalGallery from "../components/home/HomePromotionalGallery";
import HomeVideoCarousel from "../components/home/HomeVideoCarousel";
import AmenitiesSection from "../components/home/AmenitiesSection";

const INDIAN_STATES = [
  "Uttar Pradesh",
  "Delhi",
  "Haryana",
  "Rajasthan",
  "Maharashtra",
  "Karnataka",
  "Telangana",
  "Tamil Nadu",
  "Gujarat",
  "West Bengal",
  "Punjab",
  "Madhya Pradesh",
];

const PROPERTY_TYPES = [
  { value: "", label: "All Types" },
  { value: "apartment", label: "Apartment" },
  { value: "house", label: "House" },
  { value: "villa", label: "Villa" },
  { value: "plot", label: "Plot" },
  { value: "commercial", label: "Commercial" },
  { value: "office", label: "Office" },
  { value: "studio", label: "Studio" },
];

function Home() {
  const navigate = useNavigate();

  const [stateFilter, setStateFilter] = useState("");
  const [cityQuery, setCityQuery] = useState("");
  const [propertyType, setPropertyType] = useState("");

  const handleAISearch = async (queryText) => {
    // Delegates cleanly to existing Properties page AI search flow
    navigate(`/properties?search=${encodeURIComponent(queryText)}&ai=1`);
  };

  const handlePropertySearch = (event) => {
    event.preventDefault();
    const params = new URLSearchParams();
    if (stateFilter) params.set("state", stateFilter);
    if (cityQuery.trim()) params.set("search", cityQuery.trim());
    if (propertyType) params.set("propertyType", propertyType);

    const qs = params.toString();
    navigate(qs ? `/properties?${qs}` : "/properties");
  };

  return (
    <div className="bg-[#FFFFFF] text-[#252525]">
      {/* 1. LUXURY MINIMALIST EDITORIAL HERO + AI PROPERTY SEARCH */}
      <section
        id="home"
        className="relative overflow-hidden border-b border-[#E9E5DE] bg-[#141210]"
      >
        <img
          src={luxuryHero}
          alt="Modern luxury residence"
          fetchPriority="high"
          decoding="async"
          className="absolute inset-0 h-full w-full object-cover object-center opacity-100"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#141210]/55 via-[#141210]/30 to-[#141210]/55" />

        <Container className="relative z-10 py-16 sm:py-20 lg:py-24">
          <div className="mx-auto max-w-4xl text-center">
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[#E2BE68] drop-shadow-sm">
              Curated Real Estate Platform
            </p>
            <h1 className="mt-3 font-display text-3xl font-semibold leading-tight tracking-tight text-white drop-shadow-md sm:text-5xl lg:text-6xl">
              Discover Extraordinary{" "}
              <span className="text-[#E2BE68]">Properties</span>
            </h1>
            <p className="mx-auto mt-4 max-w-2xl text-sm leading-relaxed text-white/90 drop-shadow-sm sm:text-base">
              Curated luxury residences, intelligent discovery, and direct owner
              connections across India.
            </p>
          </div>

          {/* Existing AI Search Bar component (subtitle removed, functionality preserved) */}
          <div className="mx-auto mt-9 max-w-4xl">
            <AISearchBar onSubmit={handleAISearch} />
          </div>

          {/* 2. HORIZONTAL PROPERTY SEARCH BAR */}
          <form
            onSubmit={handlePropertySearch}
            aria-label="Property search filters"
            className="mx-auto mt-5 max-w-6xl rounded-2xl border border-[#E9E5DE] bg-[#FFFFFF]/96 p-3 shadow-lg shadow-[#252525]/5 backdrop-blur-md"
          >
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-[1fr_1.6fr_1fr_auto] lg:items-center">
              {/* Field 1: State */}
              <div className="flex items-center gap-2 rounded-xl border border-[#E9E5DE] bg-[#F7F5F0] px-3 py-2.5 focus-within:border-[#B59A70] focus-within:bg-[#FFFFFF]">
                <MapPin size={16} className="shrink-0 text-[#B59A70]" />
                <select
                  id="home-search-state"
                  name="state"
                  aria-label="Select state"
                  value={stateFilter}
                  onChange={(e) => setStateFilter(e.target.value)}
                  className="w-full min-w-0 bg-transparent text-sm text-[#252525] outline-none"
                >
                  <option value="">All States</option>
                  {INDIAN_STATES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>

              {/* Field 2: City / Locality / Landmark */}
              <div className="flex items-center gap-2 rounded-xl border border-[#E9E5DE] bg-[#F7F5F0] px-3 py-2.5 focus-within:border-[#B59A70] focus-within:bg-[#FFFFFF]">
                <Search size={16} className="shrink-0 text-[#B59A70]" />
                <input
                  id="home-search-city"
                  name="search"
                  type="text"
                  aria-label="City, locality or landmark"
                  value={cityQuery}
                  onChange={(e) => setCityQuery(e.target.value)}
                  placeholder="Enter city, locality or landmark"
                  className="w-full min-w-0 bg-transparent text-sm text-[#252525] placeholder:text-[#777777] outline-none"
                />
              </div>

              {/* Field 3: Property Type */}
              <div className="flex items-center gap-2 rounded-xl border border-[#E9E5DE] bg-[#F7F5F0] px-3 py-2.5 focus-within:border-[#B59A70] focus-within:bg-[#FFFFFF]">
                <Building2 size={16} className="shrink-0 text-[#B59A70]" />
                <select
                  id="home-search-property-type"
                  name="propertyType"
                  aria-label="Select property type"
                  value={propertyType}
                  onChange={(e) => setPropertyType(e.target.value)}
                  className="w-full min-w-0 bg-transparent text-sm text-[#252525] outline-none"
                >
                  {PROPERTY_TYPES.map((pt) => (
                    <option key={pt.value || "all"} value={pt.value}>
                      {pt.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Search Button */}
              <button
                type="submit"
                className="inline-flex h-[44px] items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[#B59A70] px-6 text-sm font-semibold text-white transition hover:bg-[#9F845B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B59A70]"
              >
                <Search size={16} />
                Search
              </button>
            </div>
          </form>
        </Container>
      </section>

      {/* 3. TOP PROMOTIONAL IMAGE GALLERY */}
      <HomePromotionalGallery />

      {/* 3.5 VIDEO SHOWCASE CAROUSEL */}
      <HomeVideoCarousel />

      {/* 4. AMENITIES */}
      <AmenitiesSection />

      {/* 5. LATEST PROPERTIES FOR SALE / RENT */}
      <LatestPropertiesCarousel />

      {/* 6. FEATURED REAL ESTATE PROJECTS IN INDIA */}
      <FeaturedProjectsSection />

      {/* 7. INTERNATIONAL PROPERTIES */}
      <InternationalPropertiesSection />
    </div>
  );
}

export default Home;
