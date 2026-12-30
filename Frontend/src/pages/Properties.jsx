import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  Search,
  SlidersHorizontal,
  X,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  AlertCircle,
  MapPin,
  LocateFixed,
  Building2,
  Home,
  IndianRupee,
  Sparkles,
  Flame,
  Clock,
  LayoutGrid,
  List,
} from "lucide-react";

import heroVilla from "../assets/images/promo/promo-01-modern-villa.webp";
import { getAllProperties } from "../services/propertyService";
import { getTrendingProperties } from "../services/recommendationService";
import {
  addFavorite,
  getFavorites,
  removeFavorite,
} from "../services/favoriteService";
import { recordSearch } from "../services/activityService";
import {
  aiRefineSearch,
  aiSearchProperties,
} from "../services/aiSearchService";
import ExplorePropertyCard, {
  ExplorePropertyCardSkeleton,
} from "../components/properties/ExplorePropertyCard";
import PropertyCard from "../components/buyer/PropertyCard";
import PropertyCardSkeleton from "../components/buyer/PropertyCardSkeleton";
import FilterSection from "../components/properties/FilterSection";
import ExploreAISearchBar from "../components/properties/ExploreAISearchBar";
import DiscoveryCarousels from "../components/properties/DiscoveryCarousels";
import {
  BATHROOM_OPTIONS,
  BEDROOM_OPTIONS,
  COMMON_AMENITIES,
  FURNISHING_OPTIONS,
  LISTING_TYPES,
  PROPERTY_TYPES,
  RADIUS_OPTIONS,
  SEARCH_SORT_OPTIONS,
} from "../components/buyer/propertyFormatters";
import { useAuth } from "../context/AuthContext";

const PAGE_LIMIT = 9;
const DEBOUNCE_MS = 400;

const Properties = () => {
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  // Derive active query values directly from URL params (source of truth)
  const search = searchParams.get("search") || "";
  const city = searchParams.get("city") || "";
  const stateFilter = searchParams.get("state") || "";
  const locality = searchParams.get("locality") || "";
  const propertyType = searchParams.get("propertyType") || "";
  const listingType = searchParams.get("listingType") || "";
  const furnishing = searchParams.get("furnishing") || "";
  const minPrice = searchParams.get("minPrice") || "";
  const maxPrice = searchParams.get("maxPrice") || "";
  const bedrooms = searchParams.get("bedrooms") || "";
  const bathrooms = searchParams.get("bathrooms") || "";
  const minArea = searchParams.get("minArea") || "";
  const maxArea = searchParams.get("maxArea") || "";
  const amenitiesParam = searchParams.get("amenities") || "";
  const lat = searchParams.get("lat") || "";
  const lng = searchParams.get("lng") || "";
  const radius = searchParams.get("radius") || "10";
  const sort = searchParams.get("sort") || (lat && lng ? "nearest" : "newest");
  const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10) || 1);

  const selectedAmenities = useMemo(
    () =>
      amenitiesParam
        ? amenitiesParam
            .split(",")
            .map((item) => item.trim())
            .filter(Boolean)
        : [],
    [amenitiesParam]
  );

  // Draft input states avoid setState-in-effect warnings and preserve typing
  const [draftSearch, setDraftSearch] = useState(null);
  const [draftCity, setDraftCity] = useState(null);
  const [draftState, setDraftState] = useState(null);
  const [draftLocality, setDraftLocality] = useState(null);
  const [draftMinPrice, setDraftMinPrice] = useState(null);
  const [draftMaxPrice, setDraftMaxPrice] = useState(null);
  const [draftMinArea, setDraftMinArea] = useState(null);
  const [draftMaxArea, setDraftMaxArea] = useState(null);
  const [draftLat, setDraftLat] = useState(null);
  const [draftLng, setDraftLng] = useState(null);
  const [filterError, setFilterError] = useState("");
  const [geoStatus, setGeoStatus] = useState("");
  const [geoLocating, setGeoLocating] = useState(false);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const debounceRef = useRef(null);

  const searchInput = draftSearch !== null ? draftSearch : search;
  const cityInput = draftCity !== null ? draftCity : city;
  const stateInput = draftState !== null ? draftState : stateFilter;
  const localityInput = draftLocality !== null ? draftLocality : locality;
  const minPriceInput = draftMinPrice !== null ? draftMinPrice : minPrice;
  const maxPriceInput = draftMaxPrice !== null ? draftMaxPrice : maxPrice;
  const minAreaInput = draftMinArea !== null ? draftMinArea : minArea;
  const maxAreaInput = draftMaxArea !== null ? draftMaxArea : maxArea;
  const latInput = draftLat !== null ? draftLat : lat;
  const lngInput = draftLng !== null ? draftLng : lng;

  const [properties, setProperties] = useState([]);
  const [pagination, setPagination] = useState({
    currentPage: page,
    totalPages: 1,
    totalProperties: 0,
    limit: PAGE_LIMIT,
  });
  const [favoriteIds, setFavoriteIds] = useState(new Set());
  const [favoriteBusyId, setFavoriteBusyId] = useState(null);
  const [favoriteError, setFavoriteError] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  // Screenshot discovery UI states (tabs, view toggle, Trending & Recently Added)
  const [activeTab, setActiveTab] = useState("trending"); // "trending" | "recent" | "all"
  const [viewMode, setViewMode] = useState("list"); // "list" | "grid"
  const [trendingItems, setTrendingItems] = useState([]);
  const [trendingHasActivity, setTrendingHasActivity] = useState(false);
  const [trendingLoading, setTrendingLoading] = useState(true);
  const [trendingError, setTrendingError] = useState("");
  const [recentItems, setRecentItems] = useState([]);
  const [recentLoading, setRecentLoading] = useState(true);
  const [recentError, setRecentError] = useState("");

  // Phase 6.5–6.7 AI Search, explanations & conversational refinement state
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState("");
  const [aiSummary, setAiSummary] = useState("");
  const [aiClarification, setAiClarification] = useState("");
  const [aiExplanations, setAiExplanations] = useState({});
  const [aiConversation, setAiConversation] = useState([]);
  const [aiFilters, setAiFilters] = useState({});
  const [aiSort, setAiSort] = useState(null);
  const [aiSessionActive, setAiSessionActive] = useState(false);

  // Clean up pending debounce timer on unmount
  useEffect(() => {
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, []);

  // Fetch matching approved properties from backend
  useEffect(() => {
    let active = true;

    const loadProperties = async () => {
      const params = { page, limit: PAGE_LIMIT, sort };
      if (search.trim()) params.search = search.trim();
      if (city.trim()) params.city = city.trim();
      if (stateFilter.trim()) params.state = stateFilter.trim();
      if (locality.trim()) params.locality = locality.trim();
      if (propertyType) params.propertyType = propertyType;
      if (listingType) params.listingType = listingType;
      if (furnishing) params.furnishing = furnishing;
      if (minPrice !== "") params.minPrice = minPrice;
      if (maxPrice !== "") params.maxPrice = maxPrice;
      if (bedrooms !== "") params.bedrooms = bedrooms;
      if (bathrooms !== "") params.bathrooms = bathrooms;
      if (minArea !== "") params.minArea = minArea;
      if (maxArea !== "") params.maxArea = maxArea;
      if (amenitiesParam) params.amenities = amenitiesParam;
      if (lat !== "" && lng !== "") {
        params.lat = lat;
        params.lng = lng;
        params.radius = radius || "10";
      }

      try {
        const data = await getAllProperties(params);
        if (!active) return;

        const fetched = data.properties || [];
        setProperties(fetched);
        setPagination(
          data.pagination || {
            currentPage: page,
            totalPages: 1,
            totalProperties: fetched.length,
            limit: PAGE_LIMIT,
          }
        );
        setError("");
      } catch (err) {
        if (!active) return;
        setError(
          err.response?.data?.message ||
            "Unable to fetch properties. Please try again."
        );
      } finally {
        if (active) setLoading(false);
      }
    };

    loadProperties();

    return () => {
      active = false;
    };
  }, [
    search,
    city,
    stateFilter,
    locality,
    propertyType,
    listingType,
    furnishing,
    minPrice,
    maxPrice,
    bedrooms,
    bathrooms,
    minArea,
    maxArea,
    amenitiesParam,
    lat,
    lng,
    radius,
    sort,
    page,
    refreshKey,
  ]);

  // Fetch user's favorite IDs when authenticated
  useEffect(() => {
    let active = true;
    if (!isAuthenticated) return () => {};

    const loadFavs = async () => {
      try {
        const data = await getFavorites();
        if (!active) return;
        setFavoriteIds(new Set(data.favoriteIds || []));
      } catch {
        if (active) setFavoriteIds(new Set());
      }
    };

    loadFavs();

    return () => {
      active = false;
    };
  }, [isAuthenticated]);

  // Fetch Trending (honest fallback to curated newest when no live activity) & Recently Added
  useEffect(() => {
    let active = true;

    const loadDiscovery = async () => {
      const [trendRes, recentRes] = await Promise.allSettled([
        getTrendingProperties({ window: "30d", page: 1, limit: 6 }),
        getAllProperties({ page: 1, limit: 6, sort: "newest" }),
      ]);

      if (!active) return;

      if (recentRes.status === "fulfilled") {
        setRecentItems(recentRes.value.properties || []);
        setRecentError("");
      } else {
        setRecentError("Unable to load recently added listings.");
      }
      setRecentLoading(false);

      if (trendRes.status === "fulfilled") {
        const hasAct = Boolean(trendRes.value.hasActivity);
        const list = (trendRes.value.properties || [])
          .map((entry) => entry?.property || entry)
          .filter(Boolean);
        setTrendingHasActivity(hasAct);
        if (hasAct && list.length > 0) {
          setTrendingItems(list);
        } else if (recentRes.status === "fulfilled") {
          // Honest curated fallback (labelled "Featured Properties", never fake popularity)
          setTrendingItems(recentRes.value.properties || []);
        } else {
          setTrendingItems([]);
        }
        setTrendingError("");
      } else {
        setTrendingHasActivity(false);
        if (recentRes.status === "fulfilled") {
          setTrendingItems(recentRes.value.properties || []);
          setTrendingError("");
        } else {
          setTrendingError("Unable to load featured listings.");
        }
      }
      setTrendingLoading(false);
    };

    loadDiscovery();

    return () => {
      active = false;
    };
  }, [refreshKey]);

  const scrollToSection = (sectionId, tabKey) => {
    setActiveTab(tabKey);
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const updateParams = (updates, resetPage = true) => {
    const next = new URLSearchParams(searchParams);

    Object.entries(updates).forEach(([key, value]) => {
      if (value === undefined || value === null || String(value).trim() === "") {
        next.delete(key);
      } else {
        next.set(key, String(value).trim());
      }
    });

    if (resetPage) {
      next.delete("page");
    }

    const nextLat = next.get("lat") || "";
    const nextLng = next.get("lng") || "";
    const nextSort =
      next.get("sort") || (nextLat && nextLng ? "nearest" : "newest");
    const nextPage = Math.max(1, parseInt(next.get("page") || "1", 10) || 1);
    const nextRadius = next.get("radius") || "10";

    const willRefetch =
      (next.get("search") || "") !== search ||
      (next.get("city") || "") !== city ||
      (next.get("state") || "") !== stateFilter ||
      (next.get("locality") || "") !== locality ||
      (next.get("propertyType") || "") !== propertyType ||
      (next.get("listingType") || "") !== listingType ||
      (next.get("furnishing") || "") !== furnishing ||
      (next.get("minPrice") || "") !== minPrice ||
      (next.get("maxPrice") || "") !== maxPrice ||
      (next.get("bedrooms") || "") !== bedrooms ||
      (next.get("bathrooms") || "") !== bathrooms ||
      (next.get("minArea") || "") !== minArea ||
      (next.get("maxArea") || "") !== maxArea ||
      (next.get("amenities") || "") !== amenitiesParam ||
      nextLat !== lat ||
      nextLng !== lng ||
      nextRadius !== radius ||
      nextSort !== sort ||
      nextPage !== page;

    if (willRefetch) {
      setLoading(true);
      setError("");
    }
    setSearchParams(next);
  };

  const maybeRecordSearch = (payload, source = "manual") => {
    if (!isAuthenticated || user?.role !== "buyer") return;
    const activityPayload = {
      search: payload.search || "",
      city: payload.city || "",
      locality: payload.locality || "",
      propertyType: payload.propertyType || "",
      listingType: payload.listingType || "",
      furnishing: payload.furnishing || "",
      minPrice: payload.minPrice ?? "",
      maxPrice: payload.maxPrice ?? "",
      bedrooms: payload.bedrooms ?? "",
      minArea: payload.minArea ?? "",
      maxArea: payload.maxArea ?? "",
      source,
    };
    const hasFilter = Object.entries(activityPayload).some(
      ([k, v]) =>
        k !== "source" &&
        v !== undefined &&
        v !== null &&
        String(v).trim() !== ""
    );
    if (!hasFilter) return;

    recordSearch(activityPayload).catch(() => {
      // Non-blocking activity tracking
    });
  };

  // Debounced live keyword search (updates URL automatically without button click)
  const handleSearchInputChange = (value) => {
    setDraftSearch(value);

    if (debounceRef.current) clearTimeout(debounceRef.current);

    debounceRef.current = setTimeout(() => {
      const trimmed = value.trim();
      if (trimmed !== search) {
        updateParams({ search: trimmed });
      }
    }, DEBOUNCE_MS);
  };

  // Immediate keyword search submit (never blocked by invalid sidebar drafts)
  const handleKeywordSearch = (event) => {
    event?.preventDefault();
    if (debounceRef.current) clearTimeout(debounceRef.current);

    const trimmedSearch = searchInput.trim();
    setDraftSearch(null);

    if (trimmedSearch) {
      maybeRecordSearch({
        search: trimmedSearch,
        city,
        propertyType,
        listingType,
        minPrice,
        maxPrice,
        bedrooms,
        minArea,
        maxArea,
      });
    }

    updateParams({ search: trimmedSearch });
  };

  const handleApplyFilters = (event) => {
    event?.preventDefault();

    const parsedMinPrice = minPriceInput === "" ? null : Number(minPriceInput);
    const parsedMaxPrice = maxPriceInput === "" ? null : Number(maxPriceInput);
    const parsedMinArea = minAreaInput === "" ? null : Number(minAreaInput);
    const parsedMaxArea = maxAreaInput === "" ? null : Number(maxAreaInput);

    if (
      (parsedMinPrice !== null &&
        (!Number.isFinite(parsedMinPrice) || parsedMinPrice < 0)) ||
      (parsedMaxPrice !== null &&
        (!Number.isFinite(parsedMaxPrice) || parsedMaxPrice < 0))
    ) {
      setFilterError("Prices must be valid non-negative numbers.");
      return;
    }

    if (
      parsedMinPrice !== null &&
      parsedMaxPrice !== null &&
      parsedMinPrice > parsedMaxPrice
    ) {
      setFilterError("Minimum price cannot exceed maximum price.");
      return;
    }

    if (
      (parsedMinArea !== null &&
        (!Number.isFinite(parsedMinArea) || parsedMinArea < 0)) ||
      (parsedMaxArea !== null &&
        (!Number.isFinite(parsedMaxArea) || parsedMaxArea < 0))
    ) {
      setFilterError("Area values must be valid non-negative numbers.");
      return;
    }

    if (
      parsedMinArea !== null &&
      parsedMaxArea !== null &&
      parsedMinArea > parsedMaxArea
    ) {
      setFilterError("Minimum area cannot exceed maximum area.");
      return;
    }

    // Validate optional geospatial coordinates together
    const hasDraftLat = latInput.trim() !== "";
    const hasDraftLng = lngInput.trim() !== "";
    if (hasDraftLat || hasDraftLng) {
      if (!hasDraftLat || !hasDraftLng) {
        setFilterError(
          "Please enter both latitude and longitude for location search."
        );
        return;
      }
      const parsedLat = Number(latInput);
      const parsedLng = Number(lngInput);
      if (
        !Number.isFinite(parsedLat) ||
        !Number.isFinite(parsedLng) ||
        parsedLat < -90 ||
        parsedLat > 90 ||
        parsedLng < -180 ||
        parsedLng > 180
      ) {
        setFilterError(
          "Latitude must be between -90 and 90, and longitude between -180 and 180."
        );
        return;
      }
    }

    setFilterError("");
    setDraftCity(null);
    setDraftState(null);
    setDraftLocality(null);
    setDraftMinPrice(null);
    setDraftMaxPrice(null);
    setDraftMinArea(null);
    setDraftMaxArea(null);
    setDraftLat(null);
    setDraftLng(null);

    maybeRecordSearch({
      search,
      city: cityInput.trim(),
      propertyType,
      listingType,
      minPrice: minPriceInput,
      maxPrice: maxPriceInput,
      bedrooms,
      minArea: minAreaInput,
      maxArea: maxAreaInput,
    });

    const updates = {
      city: cityInput,
      state: stateInput,
      locality: localityInput,
      minPrice: minPriceInput,
      maxPrice: maxPriceInput,
      minArea: minAreaInput,
      maxArea: maxAreaInput,
      lat: latInput,
      lng: lngInput,
      radius: hasDraftLat && hasDraftLng ? radius || "10" : "",
    };

    if (hasDraftLat && hasDraftLng && !searchParams.get("sort")) {
      updates.sort = "nearest";
    }

    updateParams(updates);
    setMobileFiltersOpen(false);
  };

  const handleUseCurrentLocation = () => {
    if (!navigator.geolocation) {
      setGeoStatus("Geolocation is not supported by your browser.");
      return;
    }

    setGeoLocating(true);
    setGeoStatus("");
    setFilterError("");

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const nextLat = position.coords.latitude.toFixed(5);
        const nextLng = position.coords.longitude.toFixed(5);
        setDraftLat(null);
        setDraftLng(null);
        setGeoLocating(false);
        setGeoStatus(`Using your location (${nextLat}, ${nextLng}).`);
        updateParams({
          lat: nextLat,
          lng: nextLng,
          radius: radius || "10",
          sort: "nearest",
        });
        setMobileFiltersOpen(false);
      },
      () => {
        setGeoLocating(false);
        setGeoStatus(
          "Location access denied. You can enter latitude and longitude manually below."
        );
      },
      { timeout: 10000 }
    );
  };

  const handleToggleAmenity = (amenity) => {
    const exists = selectedAmenities.some(
      (item) => item.toLowerCase() === amenity.toLowerCase()
    );
    const nextList = exists
      ? selectedAmenities.filter(
          (item) => item.toLowerCase() !== amenity.toLowerCase()
        )
      : [...selectedAmenities, amenity];

    updateParams({ amenities: nextList.join(",") });
  };

  const applyAIFiltersToUrl = (filtersObj, sortValue) => {
    const next = new URLSearchParams();
    Object.entries(filtersObj || {}).forEach(([key, value]) => {
      if (value === undefined || value === null || value === "") return;
      if (Array.isArray(value)) {
        if (value.length > 0) next.set(key, value.join(","));
      } else {
        next.set(key, String(value));
      }
    });
    if (sortValue) {
      next.set("sort", sortValue);
    }
    setDraftSearch(null);
    setDraftCity(null);
    setDraftState(null);
    setDraftLocality(null);
    setDraftMinPrice(null);
    setDraftMaxPrice(null);
    setDraftMinArea(null);
    setDraftMaxArea(null);
    setDraftLat(null);
    setDraftLng(null);
    setFilterError("");
    setSearchParams(next);
  };

  const handleAISearchSubmit = async (queryText) => {
    setAiLoading(true);
    setAiError("");

    try {
      const response = await aiSearchProperties({
        query: queryText,
        page: 1,
        limit: PAGE_LIMIT,
      });

      const parsed = response.data;
      const results = response.searchResults || {};
      const assistantText = parsed.needsClarification
        ? parsed.clarificationQuestion
        : parsed.intent === "invalid_query"
        ? parsed.clarificationQuestion
        : results.summary || "Search updated.";

      setAiSessionActive(true);
      setAiFilters(parsed.filters || {});
      setAiSort(parsed.sort || null);
      setAiSummary(
        parsed.intent === "property_search" && !parsed.needsClarification
          ? results.summary || ""
          : ""
      );
      setAiClarification(
        parsed.needsClarification || parsed.intent === "invalid_query"
          ? parsed.clarificationQuestion || ""
          : ""
      );
      setAiConversation([
        { role: "user", text: queryText },
        {
          role: "assistant",
          text: assistantText,
          isClarification:
            parsed.needsClarification || parsed.intent === "invalid_query",
        },
      ]);

      if (parsed.intent === "property_search" && !parsed.needsClarification) {
        setAiExplanations(results.explanations || {});
        applyAIFiltersToUrl(parsed.filters || {}, parsed.sort || null);
        // Non-blocking AI search history tracking (validated filters only, never raw prompts/keys)
        maybeRecordSearch(
          { ...(parsed.filters || {}), search: queryText },
          "ai"
        );
      }
    } catch (err) {
      const msg =
        err.response?.data?.message ||
        "Unable to process your AI search right now. Please try again.";
      setAiError(msg);
      throw new Error(msg);
    } finally {
      setAiLoading(false);
    }
  };

  const getCurrentFiltersFromUrl = () => {
    const active = {};
    if (search.trim()) active.search = search.trim();
    if (city.trim()) active.city = city.trim();
    if (stateFilter.trim()) active.state = stateFilter.trim();
    if (locality.trim()) active.locality = locality.trim();
    if (propertyType) active.propertyType = propertyType;
    if (listingType) active.listingType = listingType;
    if (furnishing) active.furnishing = furnishing;
    if (bedrooms !== "") active.bedrooms = Number(bedrooms);
    if (bathrooms !== "") active.bathrooms = Number(bathrooms);
    if (minPrice !== "") active.minPrice = Number(minPrice);
    if (maxPrice !== "") active.maxPrice = Number(maxPrice);
    if (minArea !== "") active.minArea = Number(minArea);
    if (maxArea !== "") active.maxArea = Number(maxArea);
    if (selectedAmenities.length > 0) active.amenities = selectedAmenities;
    return active;
  };

  const handleAIRefine = async (messageText) => {
    setAiLoading(true);
    setAiError("");

    const liveFilters = getCurrentFiltersFromUrl();
    const validAiSorts = new Set([
      "newest",
      "oldest",
      "price-low",
      "price-high",
      "area-low",
      "area-high",
      "relevant",
    ]);
    const liveSort = validAiSorts.has(sort) ? sort : aiSort;

    try {
      const response = await aiRefineSearch({
        message: messageText,
        currentFilters: Object.keys(liveFilters).length > 0 ? liveFilters : aiFilters,
        currentSort: liveSort,
        page: 1,
        limit: PAGE_LIMIT,
      });

      const parsed = response.data;
      const results = response.searchResults || {};
      const assistantText = parsed.needsClarification
        ? parsed.clarificationQuestion
        : parsed.intent === "invalid_query"
        ? parsed.clarificationQuestion
        : results.summary || "Search updated.";

      setAiFilters(parsed.filters || {});
      setAiSort(parsed.sort || null);
      setAiSummary(
        parsed.intent === "property_search" && !parsed.needsClarification
          ? results.summary || ""
          : ""
      );
      setAiClarification(
        parsed.needsClarification || parsed.intent === "invalid_query"
          ? parsed.clarificationQuestion || ""
          : ""
      );
      setAiConversation((prev) =>
        [
          ...prev,
          { role: "user", text: messageText },
          {
            role: "assistant",
            text: assistantText,
            isClarification:
              parsed.needsClarification || parsed.intent === "invalid_query",
          },
        ].slice(-10)
      );

      if (parsed.intent === "property_search" && !parsed.needsClarification) {
        setAiExplanations(results.explanations || {});
        applyAIFiltersToUrl(parsed.filters || {}, parsed.sort || null);
        // Non-blocking AI search history tracking (validated filters only, never raw prompts/keys)
        maybeRecordSearch(
          { ...(parsed.filters || {}), search: queryText },
          "ai"
        );
      }
    } catch (err) {
      const msg =
        err.response?.data?.message ||
        "Unable to refine your search right now. Please try again.";
      setAiError(msg);
      throw new Error(msg);
    } finally {
      setAiLoading(false);
    }
  };

  const handleResetAISession = () => {
    setAiSessionActive(false);
    setAiError("");
    setAiSummary("");
    setAiClarification("");
    setAiExplanations({});
    setAiConversation([]);
    setAiFilters({});
    setAiSort(null);
  };

  const handleClearFilters = () => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    setDraftSearch(null);
    setDraftCity(null);
    setDraftState(null);
    setDraftLocality(null);
    setDraftMinPrice(null);
    setDraftMaxPrice(null);
    setDraftMinArea(null);
    setDraftMaxArea(null);
    setDraftLat(null);
    setDraftLng(null);
    setFilterError("");
    setGeoStatus("");
    handleResetAISession();
    setLoading(true);
    setError("");
    setSearchParams(
      sort !== "newest" && sort !== "nearest" && sort !== "relevant"
        ? { sort }
        : {}
    );
    setMobileFiltersOpen(false);
  };

  const handleRemoveFilter = (key, amenityToRemove = null) => {
    if (key === "search") {
      if (debounceRef.current) clearTimeout(debounceRef.current);
      setDraftSearch(null);
    }
    if (key === "city") setDraftCity(null);
    if (key === "state") setDraftState(null);
    if (key === "locality") setDraftLocality(null);
    if (key === "minPrice") setDraftMinPrice(null);
    if (key === "maxPrice") setDraftMaxPrice(null);
    if (key === "minArea") setDraftMinArea(null);
    if (key === "maxArea") setDraftMaxArea(null);

    if (key === "geo") {
      setDraftLat(null);
      setDraftLng(null);
      setGeoStatus("");
      updateParams({
        lat: "",
        lng: "",
        radius: "",
        ...(sort === "nearest" ? { sort: "newest" } : {}),
      });
      return;
    }

    if (key === "amenity" && amenityToRemove) {
      const next = selectedAmenities.filter(
        (item) => item.toLowerCase() !== amenityToRemove.toLowerCase()
      );
      updateParams({ amenities: next.join(",") });
      return;
    }

    updateParams({ [key]: "" });
  };

  const handleToggleFavorite = async (propertyId) => {
    if (!isAuthenticated) {
      navigate("/login");
      return;
    }

    setFavoriteBusyId(propertyId);
    setFavoriteError("");
    const wasFav = favoriteIds.has(propertyId);

    try {
      if (wasFav) {
        await removeFavorite(propertyId);
      } else {
        await addFavorite(propertyId);
      }

      setFavoriteIds((prev) => {
        const next = new Set(prev);
        if (wasFav) next.delete(propertyId);
        else next.add(propertyId);
        return next;
      });
    } catch (err) {
      setFavoriteError(
        err.response?.data?.message || "Unable to update favorite status."
      );
    } finally {
      setFavoriteBusyId(null);
    }
  };

  const availableSortOptions = useMemo(
    () =>
      SEARCH_SORT_OPTIONS.filter((option) => {
        if (option.value === "nearest") return Boolean(lat && lng);
        if (option.value === "relevant") return Boolean(search.trim());
        return true;
      }),
    [lat, lng, search]
  );

  const activeFilters = useMemo(() => {
    const list = [];
    if (search) list.push({ key: "search", label: `Keyword: ${search}` });
    if (city) list.push({ key: "city", label: `City: ${city}` });
    if (stateFilter) list.push({ key: "state", label: `State: ${stateFilter}` });
    if (locality) list.push({ key: "locality", label: `Locality: ${locality}` });
    if (listingType) {
      list.push({
        key: "listingType",
        label: listingType === "rent" ? "Rent" : "Buy / Sale",
      });
    }
    if (propertyType) {
      list.push({
        key: "propertyType",
        label: `Type: ${
          propertyType.charAt(0).toUpperCase() + propertyType.slice(1)
        }`,
      });
    }
    if (furnishing) {
      list.push({
        key: "furnishing",
        label: `Furnishing: ${
          furnishing.charAt(0).toUpperCase() + furnishing.slice(1)
        }`,
      });
    }
    if (bedrooms !== "") {
      list.push({ key: "bedrooms", label: `${bedrooms}+ BHK` });
    }
    if (bathrooms !== "") {
      list.push({ key: "bathrooms", label: `${bathrooms}+ Baths` });
    }
    if (minPrice !== "") {
      list.push({
        key: "minPrice",
        label: `Min Price: ₹${Number(minPrice).toLocaleString("en-IN")}`,
      });
    }
    if (maxPrice !== "") {
      list.push({
        key: "maxPrice",
        label: `Max Price: ₹${Number(maxPrice).toLocaleString("en-IN")}`,
      });
    }
    if (minArea !== "") {
      list.push({ key: "minArea", label: `Min Area: ${minArea} sqft` });
    }
    if (maxArea !== "") {
      list.push({ key: "maxArea", label: `Max Area: ${maxArea} sqft` });
    }
    selectedAmenities.forEach((amenity) => {
      list.push({
        key: `amenity:${amenity}`,
        filterKey: "amenity",
        amenityValue: amenity,
        label: `Amenity: ${amenity}`,
      });
    });
    if (lat !== "" && lng !== "") {
      list.push({
        key: "geo",
        label: `Within ${radius || "10"} km of (${Number(lat).toFixed(2)}, ${Number(lng).toFixed(2)})`,
      });
    }
    return list;
  }, [
    search,
    city,
    stateFilter,
    locality,
    listingType,
    propertyType,
    furnishing,
    bedrooms,
    bathrooms,
    minPrice,
    maxPrice,
    minArea,
    maxArea,
    selectedAmenities,
    lat,
    lng,
    radius,
  ]);

  const locationContext = useMemo(() => {
    const parts = [locality, city, stateFilter]
      .map((s) => s.trim())
      .filter(Boolean);
    if (parts.length > 0) return parts.join(", ");
    if (lat !== "" && lng !== "") {
      return `Within ${radius || "10"} km of (${Number(lat).toFixed(2)}, ${Number(lng).toFixed(2)})`;
    }
    return "All Locations across India";
  }, [locality, city, stateFilter, lat, lng, radius]);

  const inputClass =
    "w-full rounded-xl border border-[#E9E5DE] bg-[#F7F5F0] px-3 py-2.5 text-sm text-[#252525] placeholder:text-[#777777] outline-none transition focus:border-[#B59A70] focus:bg-[#FFFFFF]";

  const renderFilterForm = (idPrefix) => (
    <form onSubmit={handleApplyFilters} className="space-y-4">
      {/* Group 1: Location */}
      <FilterSection
        title="Location"
        icon={MapPin}
        defaultOpen={true}
        badge={[city, stateFilter, locality].filter(Boolean).length || null}
      >
        <div>
          <label
            htmlFor={`${idPrefix}-filter-city`}
            className="block text-xs font-semibold text-[#252525]"
          >
            City
          </label>
          <div className="mt-1.5 flex items-center gap-2 rounded-xl border border-[#E9E5DE] bg-[#F7F5F0] px-3 py-2.5 transition focus-within:border-[#B59A70] focus-within:bg-[#FFFFFF]">
            <MapPin size={15} className="shrink-0 text-[#B59A70]" />
            <input
              id={`${idPrefix}-filter-city`}
              name="city"
              type="text"
              value={cityInput}
              onChange={(e) => setDraftCity(e.target.value)}
              placeholder="e.g., Greater Noida"
              className="w-full min-w-0 bg-transparent text-sm text-[#252525] placeholder:text-[#777777] outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-1">
          <div>
            <label
              htmlFor={`${idPrefix}-filter-state`}
              className="block text-xs font-semibold text-[#252525]"
            >
              State
            </label>
            <input
              id={`${idPrefix}-filter-state`}
              name="state"
              type="text"
              value={stateInput}
              onChange={(e) => setDraftState(e.target.value)}
              placeholder="e.g., Uttar Pradesh"
              className={`mt-1.5 ${inputClass}`}
            />
          </div>

          <div>
            <label
              htmlFor={`${idPrefix}-filter-locality`}
              className="block text-xs font-semibold text-[#252525]"
            >
              Locality / Address
            </label>
            <input
              id={`${idPrefix}-filter-locality`}
              name="locality"
              type="text"
              value={localityInput}
              onChange={(e) => setDraftLocality(e.target.value)}
              placeholder="e.g., Green Park"
              className={`mt-1.5 ${inputClass}`}
            />
          </div>
        </div>
      </FilterSection>

      {/* Group 2: Budget & Area */}
      <FilterSection
        title="Budget & Area"
        icon={IndianRupee}
        defaultOpen={true}
        badge={[minPrice, maxPrice, minArea, maxArea].filter((v) => v !== "").length || null}
      >
        <div>
          <p className="text-xs font-semibold text-[#252525]">Price Range (₹)</p>
          <div className="mt-1.5 grid grid-cols-2 gap-2.5">
            <div>
              <label htmlFor={`${idPrefix}-filter-min-price`} className="sr-only">
                Minimum price
              </label>
              <input
                id={`${idPrefix}-filter-min-price`}
                name="minPrice"
                type="number"
                min="0"
                value={minPriceInput}
                onChange={(e) => {
                  setDraftMinPrice(e.target.value);
                  setFilterError("");
                }}
                placeholder="Min"
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor={`${idPrefix}-filter-max-price`} className="sr-only">
                Maximum price
              </label>
              <input
                id={`${idPrefix}-filter-max-price`}
                name="maxPrice"
                type="number"
                min="0"
                value={maxPriceInput}
                onChange={(e) => {
                  setDraftMaxPrice(e.target.value);
                  setFilterError("");
                }}
                placeholder="Max"
                className={inputClass}
              />
            </div>
          </div>
        </div>

        <div>
          <p className="text-xs font-semibold text-[#252525]">Area (sqft)</p>
          <div className="mt-1.5 grid grid-cols-2 gap-2.5">
            <div>
              <label htmlFor={`${idPrefix}-filter-min-area`} className="sr-only">
                Minimum area
              </label>
              <input
                id={`${idPrefix}-filter-min-area`}
                name="minArea"
                type="number"
                min="0"
                value={minAreaInput}
                onChange={(e) => {
                  setDraftMinArea(e.target.value);
                  setFilterError("");
                }}
                placeholder="Min"
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor={`${idPrefix}-filter-max-area`} className="sr-only">
                Maximum area
              </label>
              <input
                id={`${idPrefix}-filter-max-area`}
                name="maxArea"
                type="number"
                min="0"
                value={maxAreaInput}
                onChange={(e) => {
                  setDraftMaxArea(e.target.value);
                  setFilterError("");
                }}
                placeholder="Max"
                className={inputClass}
              />
            </div>
          </div>
        </div>
      </FilterSection>

      {/* Group 3: Property Details */}
      <FilterSection
        title="Property Details"
        icon={Home}
        defaultOpen={true}
        badge={
          [listingType, propertyType, furnishing, bedrooms, bathrooms].filter(
            (v) => v !== ""
          ).length || null
        }
      >
        <div>
          <p className="text-xs font-semibold text-[#252525]">Listing Type</p>
          <div className="mt-1.5 grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => {
                maybeRecordSearch({
                  search,
                  city,
                  propertyType,
                  listingType: "",
                  minPrice,
                  maxPrice,
                  bedrooms,
                  minArea,
                  maxArea,
                });
                updateParams({ listingType: "" });
              }}
              className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                !listingType
                  ? "border-[#B59A70] bg-[#B59A70] text-white"
                  : "border-[#E9E5DE] bg-[#F7F5F0] text-[#252525] hover:border-[#B59A70] hover:bg-[#FFFFFF]"
              }`}
            >
              All
            </button>
            {LISTING_TYPES.map((item) => (
              <button
                key={item.value}
                type="button"
                onClick={() => {
                  maybeRecordSearch({
                    search,
                    city,
                    propertyType,
                    listingType: item.value,
                    minPrice,
                    maxPrice,
                    bedrooms,
                    minArea,
                    maxArea,
                  });
                  updateParams({ listingType: item.value });
                }}
                className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                  listingType === item.value
                    ? "border-[#B59A70] bg-[#B59A70] text-white"
                    : "border-[#E9E5DE] bg-[#F7F5F0] text-[#252525] hover:border-[#B59A70] hover:bg-[#FFFFFF]"
                }`}
              >
                {item.value === "sale" ? "Buy" : "Rent"}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label
            htmlFor={`${idPrefix}-filter-property-type`}
            className="block text-xs font-semibold text-[#252525]"
          >
            Property Type
          </label>
          <select
            id={`${idPrefix}-filter-property-type`}
            name="propertyType"
            value={propertyType}
            onChange={(e) => updateParams({ propertyType: e.target.value })}
            className={`mt-1.5 ${inputClass}`}
          >
            <option value="">All Property Types</option>
            {PROPERTY_TYPES.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor={`${idPrefix}-filter-furnishing`}
            className="block text-xs font-semibold text-[#252525]"
          >
            Furnishing
          </label>
          <select
            id={`${idPrefix}-filter-furnishing`}
            name="furnishing"
            value={furnishing}
            onChange={(e) => updateParams({ furnishing: e.target.value })}
            className={`mt-1.5 ${inputClass}`}
          >
            {FURNISHING_OPTIONS.map((item) => (
              <option key={item.value || "any"} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label
              htmlFor={`${idPrefix}-filter-bedrooms`}
              className="block text-xs font-semibold text-[#252525]"
            >
              Bedrooms
            </label>
            <select
              id={`${idPrefix}-filter-bedrooms`}
              name="bedrooms"
              value={bedrooms}
              onChange={(e) => updateParams({ bedrooms: e.target.value })}
              className={`mt-1.5 ${inputClass}`}
            >
              {BEDROOM_OPTIONS.map((item) => (
                <option key={item.value || "any"} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor={`${idPrefix}-filter-bathrooms`}
              className="block text-xs font-semibold text-[#252525]"
            >
              Bathrooms
            </label>
            <select
              id={`${idPrefix}-filter-bathrooms`}
              name="bathrooms"
              value={bathrooms}
              onChange={(e) => updateParams({ bathrooms: e.target.value })}
              className={`mt-1.5 ${inputClass}`}
            >
              {BATHROOM_OPTIONS.map((item) => (
                <option key={item.value || "any"} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </FilterSection>

      {/* Group 4: Amenities */}
      <FilterSection
        title="Amenities"
        icon={Sparkles}
        defaultOpen={true}
        badge={selectedAmenities.length || null}
      >
        <div className="grid grid-cols-2 gap-1.5">
          {COMMON_AMENITIES.map((amenity) => {
            const active = selectedAmenities.some(
              (item) => item.toLowerCase() === amenity.toLowerCase()
            );
            return (
              <button
                key={amenity}
                type="button"
                aria-pressed={active}
                onClick={() => handleToggleAmenity(amenity)}
                className={`truncate rounded-lg border px-2.5 py-1.5 text-left text-[11px] font-medium transition ${
                  active
                    ? "border-[#B59A70] bg-[#B59A70] text-white"
                    : "border-[#E9E5DE] bg-[#F7F5F0] text-[#252525] hover:border-[#B59A70] hover:bg-[#F2EEE6]"
                }`}
              >
                {amenity}
              </button>
            );
          })}
        </div>
      </FilterSection>

      {/* Group 5: Near Location (GeoJSON) */}
      <FilterSection
        title="Near Location"
        icon={LocateFixed}
        defaultOpen={Boolean(lat || lng)}
        badge={lat && lng ? "On" : null}
      >
        <div className="rounded-xl border border-[#E9E5DE] bg-[#F7F5F0] p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[#777777]">
              Geo-radius search
            </span>
            <button
              type="button"
              disabled={geoLocating}
              onClick={handleUseCurrentLocation}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#B59A70] hover:underline disabled:opacity-50"
            >
              <LocateFixed size={13} />
              {geoLocating ? "Locating..." : "Near Me"}
            </button>
          </div>

          <div className="mt-2.5 grid grid-cols-2 gap-2">
            <div>
              <label htmlFor={`${idPrefix}-filter-lat`} className="sr-only">
                Latitude
              </label>
              <input
                id={`${idPrefix}-filter-lat`}
                name="lat"
                type="number"
                step="any"
                value={latInput}
                onChange={(e) => {
                  setDraftLat(e.target.value);
                  setFilterError("");
                }}
                placeholder="Latitude"
                className="w-full rounded-lg border border-[#E9E5DE] bg-[#FFFFFF] px-2.5 py-2 text-xs text-[#252525] placeholder:text-[#777777] outline-none focus:border-[#B59A70]"
              />
            </div>

            <div>
              <label htmlFor={`${idPrefix}-filter-lng`} className="sr-only">
                Longitude
              </label>
              <input
                id={`${idPrefix}-filter-lng`}
                name="lng"
                type="number"
                step="any"
                value={lngInput}
                onChange={(e) => {
                  setDraftLng(e.target.value);
                  setFilterError("");
                }}
                placeholder="Longitude"
                className="w-full rounded-lg border border-[#E9E5DE] bg-[#FFFFFF] px-2.5 py-2 text-xs text-[#252525] placeholder:text-[#777777] outline-none focus:border-[#B59A70]"
              />
            </div>
          </div>

          <div className="mt-2">
            <label htmlFor={`${idPrefix}-filter-radius`} className="sr-only">
              Search radius
            </label>
            <select
              id={`${idPrefix}-filter-radius`}
              name="radius"
              value={radius}
              onChange={(e) => {
                const nextRadius = e.target.value;
                if (lat && lng) {
                  updateParams({ radius: nextRadius });
                } else {
                  updateParams({ radius: nextRadius }, false);
                }
              }}
              className="w-full rounded-lg border border-[#E9E5DE] bg-[#FFFFFF] px-2.5 py-2 text-xs text-[#252525] outline-none focus:border-[#B59A70]"
            >
              {RADIUS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  Radius: {opt.label}
                </option>
              ))}
            </select>
          </div>

          {geoStatus && (
            <p className="mt-2 text-[11px] leading-4 text-[#777777]">
              {geoStatus}
            </p>
          )}
        </div>
      </FilterSection>

      {filterError && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
          {filterError}
        </p>
      )}

      <div className="flex flex-col gap-2.5 pt-2">
        <button
          type="submit"
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#B59A70] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#9F845B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B59A70]"
        >
          <Search size={15} />
          Apply Filters
        </button>

        <button
          type="button"
          onClick={handleClearFilters}
          className="w-full rounded-xl border border-[#E9E5DE] bg-[#FFFFFF] px-4 py-2.5 text-sm font-semibold text-[#252525] transition hover:border-[#B59A70] hover:bg-[#F7F5F0]"
        >
          Clear All
        </button>
      </div>
    </form>
  );

  return (
    <div className="min-h-screen bg-[#F7F5F0] pb-20 text-[#252525]">
      {/* 1. Full-Width Golden-Hour Hero Section (matching screenshot) */}
      <section className="relative bg-[#F7F5F0]">
        <div className="relative overflow-hidden">
          <img
            src={heroVilla}
            alt="Modern luxury travertine villa at golden hour"
            fetchPriority="high"
            decoding="async"
            className="absolute inset-0 h-full w-full object-cover object-center sm:object-[65%_center]"
          />
          {/* Subtle warm dark gradient scrim on left so serif headline stays crisp */}
          <div className="absolute inset-0 bg-gradient-to-r from-[#231D16]/82 via-[#231D16]/52 to-[#231D16]/18" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#231D16]/55 via-transparent to-transparent" />

          <div className="relative z-10 mx-auto max-w-7xl px-4 pb-20 pt-10 sm:px-6 sm:pb-24 sm:pt-12 lg:px-8 lg:pb-28 lg:pt-14">
            <div className="max-w-2xl">
              <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#E9DFC9]">
                Curated Modern Residential Architecture • Verified Marketplace
              </p>
              <h1 className="mt-2 font-display text-4xl font-semibold leading-[1.08] tracking-tight text-white sm:text-5xl lg:text-6xl">
                Explore Properties
              </h1>
              <p className="mt-3 max-w-xl text-sm leading-relaxed text-white/90 sm:text-base">
                Search verified, admin-approved homes, villas, plots, and
                commercial spaces across India.
              </p>
            </div>
          </div>
        </div>

        {/* 2. Overlapping Horizontal AI Property Search Panel */}
        <div className="relative z-20 mx-auto -mt-12 max-w-7xl px-4 sm:-mt-14 sm:px-6 lg:px-8">
          <ExploreAISearchBar
            onSubmit={handleAISearchSubmit}
            onRefine={handleAIRefine}
            onResetSession={handleResetAISession}
            loading={aiLoading}
            error={aiError}
            summary={aiSummary}
            clarification={aiClarification}
            conversation={aiConversation}
            hasActiveSession={aiSessionActive}
          />
        </div>

        {/* 3. Keyword Search Bar Beneath AI Search */}
        <div className="mx-auto max-w-7xl px-4 pb-6 pt-4 sm:px-6 lg:px-8">
          <form
            onSubmit={handleKeywordSearch}
            className="flex flex-col gap-2.5 sm:flex-row sm:items-center"
          >
            <div className="flex flex-1 items-center gap-2.5 rounded-xl border border-[#E9E5DE] bg-[#FFFFFF] px-4 py-3 shadow-2xs transition focus-within:border-[#B59A70]">
              <Search size={17} className="shrink-0 text-[#B59A70]" />
              <label htmlFor="properties-keyword-search" className="sr-only">
                Search properties by keyword
              </label>
              <input
                id="properties-keyword-search"
                name="search"
                type="text"
                maxLength={100}
                value={searchInput}
                onChange={(e) => handleSearchInputChange(e.target.value)}
                placeholder="Try 'Apartment in Greater Noida', title, address, or pincode"
                className="w-full min-w-0 bg-transparent text-sm text-[#252525] placeholder:text-[#777777] outline-none"
              />
              {searchInput && (
                <button
                  type="button"
                  aria-label="Clear search keyword"
                  onClick={() => {
                    if (debounceRef.current) clearTimeout(debounceRef.current);
                    setDraftSearch(null);
                    if (search) updateParams({ search: "" });
                  }}
                  className="text-[#777777] hover:text-[#252525]"
                >
                  <X size={16} />
                </button>
              )}
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(true)}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-[#E9E5DE] bg-[#FFFFFF] px-4 py-3 text-sm font-semibold text-[#252525] transition hover:border-[#B59A70] lg:hidden"
              >
                <SlidersHorizontal size={15} className="text-[#B59A70]" />
                Filters
                {activeFilters.length > 0 && (
                  <span className="rounded-full bg-[#B59A70] px-2 py-0.5 text-[11px] font-bold text-white">
                    {activeFilters.length}
                  </span>
                )}
              </button>

              <button
                type="submit"
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#252525] px-7 py-3 text-sm font-semibold text-white transition hover:bg-[#3A3A3A] sm:flex-none"
              >
                Search
              </button>
            </div>
          </form>
        </div>
      </section>

      {/* Main Two-Column Marketplace Layout */}
      <div className="mx-auto max-w-7xl px-4 pt-2 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[285px_1fr]">
          {/* Left Column: Sticky Collapsible Filters Sidebar */}
          <aside className="hidden lg:block">
            <div className="lux-scroll sticky top-[84px] max-h-[calc(100vh-6rem)] overflow-y-auto rounded-2xl border border-[#E9E5DE] bg-[#FFFFFF] p-4 pb-6 shadow-2xs">
              <div className="mb-3.5 flex items-center justify-between border-b border-[#E9E5DE] pb-3">
                <h2 className="inline-flex items-center gap-2 font-display text-base font-bold text-[#252525]">
                  <SlidersHorizontal size={16} className="text-[#B59A70]" />
                  Filters
                </h2>
                <button
                  type="button"
                  onClick={handleClearFilters}
                  className="text-xs font-semibold text-[#B59A70] hover:underline"
                >
                  Clear All
                </button>
              </div>

              {renderFilterForm("desktop")}
            </div>
          </aside>

          {/* Right Column: Discovery Tabs, Carousels, All Properties, External Sample References */}
          <main className="min-w-0 space-y-6">
            {/* 3-Tab Discovery Navigation + Sort / Refresh / View Toggle */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E9E5DE] bg-[#FFFFFF] px-3 py-2.5 shadow-2xs">
              <nav
                aria-label="Property discovery sections"
                className="flex flex-wrap items-center gap-1.5"
              >
                {[
                  {
                    key: "trending",
                    label: trendingHasActivity
                      ? "Trending Properties"
                      : "Featured Properties",
                    targetId: "trending-properties",
                    Icon: Flame,
                  },
                  {
                    key: "recent",
                    label: "Recently Added",
                    targetId: "recently-added",
                    Icon: Clock,
                  },
                  {
                    key: "all",
                    label: "All Properties",
                    targetId: "all-properties",
                    Icon: LayoutGrid,
                  },
                ].map(({ key, label, targetId, Icon }) => {
                  const isActive = activeTab === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      aria-current={isActive ? "true" : undefined}
                      onClick={() => scrollToSection(targetId, key)}
                      className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition sm:text-sm ${
                        isActive
                          ? "bg-[#B59A70] text-white shadow-2xs"
                          : "text-[#252525] hover:bg-[#F7F5F0]"
                      }`}
                    >
                      <Icon
                        size={14}
                        className={isActive ? "text-white" : "text-[#B59A70]"}
                        aria-hidden="true"
                      />
                      <span>{label}</span>
                    </button>
                  );
                })}
              </nav>

              <div className="flex flex-wrap items-center gap-2">
                <label
                  htmlFor="properties-sort"
                  className="hidden text-xs font-medium text-[#777777] sm:inline"
                >
                  Sort results:
                </label>
                <select
                  id="properties-sort"
                  name="sort"
                  value={sort}
                  onChange={(e) => updateParams({ sort: e.target.value })}
                  className="rounded-lg border border-[#E9E5DE] bg-[#F7F5F0] px-3 py-1.5 text-xs font-medium text-[#252525] outline-none transition focus:border-[#B59A70] focus:bg-[#FFFFFF]"
                >
                  {availableSortOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={() => {
                    setLoading(true);
                    setTrendingLoading(true);
                    setRecentLoading(true);
                    setError("");
                    setRefreshKey((prev) => prev + 1);
                  }}
                  disabled={loading}
                  aria-label="Refresh results"
                  title="Refresh results"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E9E5DE] bg-[#FFFFFF] text-[#252525] transition hover:border-[#B59A70] hover:bg-[#F7F5F0] disabled:opacity-50"
                >
                  <RefreshCw
                    size={14}
                    className={`text-[#B59A70] ${loading ? "animate-spin" : ""}`}
                  />
                </button>

                {/* Grid / List View Toggle */}
                <div
                  role="group"
                  aria-label="Toggle listing view layout"
                  className="inline-flex rounded-lg border border-[#E9E5DE] bg-[#F7F5F0] p-0.5"
                >
                  <button
                    type="button"
                    aria-pressed={viewMode === "grid"}
                    aria-label="Grid view"
                    title="Grid view"
                    onClick={() => setViewMode("grid")}
                    className={`inline-flex h-7 w-7 items-center justify-center rounded-md transition ${
                      viewMode === "grid"
                        ? "bg-[#FFFFFF] text-[#252525] shadow-2xs"
                        : "text-[#777777] hover:text-[#252525]"
                    }`}
                  >
                    <LayoutGrid size={14} />
                  </button>
                  <button
                    type="button"
                    aria-pressed={viewMode === "list"}
                    aria-label="List view"
                    title="List view"
                    onClick={() => setViewMode("list")}
                    className={`inline-flex h-7 w-7 items-center justify-center rounded-md transition ${
                      viewMode === "list"
                        ? "bg-[#B59A70] text-white shadow-2xs"
                        : "text-[#777777] hover:text-[#252525]"
                    }`}
                  >
                    <List size={14} />
                  </button>
                </div>
              </div>
            </div>

            {/* Side-by-Side Trending Properties & Recently Added Carousels */}
            <DiscoveryCarousels
              trendingItems={trendingItems}
              trendingHasActivity={trendingHasActivity}
              trendingLoading={trendingLoading}
              trendingError={trendingError}
              recentItems={recentItems}
              recentLoading={recentLoading}
              recentError={recentError}
              onViewAllTrending={() => {
                scrollToSection("all-properties", "all");
              }}
              onViewAllRecent={() => {
                if (sort !== "newest") {
                  updateParams({ sort: "newest" });
                }
                scrollToSection("all-properties", "all");
              }}
              onViewDetails={(id) => navigate(`/properties/${id}`)}
              favoriteIds={favoriteIds}
              onToggleFavorite={handleToggleFavorite}
              favoriteBusyId={favoriteBusyId}
            />

            {/* All Properties (Real Approved PropNexa Listings) */}
            <section id="all-properties" aria-labelledby="all-properties-heading">
              <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h2
                    id="all-properties-heading"
                    className="inline-flex items-center gap-2 font-display text-xl font-bold text-[#252525]"
                  >
                    <MapPin size={18} className="text-[#B59A70]" />
                    {loading
                      ? "Searching properties..."
                      : `${pagination.totalProperties} ${
                          pagination.totalProperties === 1
                            ? "Property"
                            : "Properties"
                        } Found`}
                  </h2>
                  <p className="mt-0.5 flex items-center gap-1.5 text-xs text-[#777777]">
                    <span>{locationContext}</span>
                    <span>•</span>
                    <span>PropNexa Admin Verified Listings</span>
                  </p>
                </div>

                {activeFilters.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    {activeFilters.map((filter) => (
                      <button
                        key={filter.key}
                        type="button"
                        onClick={() =>
                          handleRemoveFilter(
                            filter.filterKey || filter.key,
                            filter.amenityValue
                          )
                        }
                        className="inline-flex items-center gap-1.5 rounded-full border border-[#E9E5DE] bg-[#F2EEE6] px-3 py-1 text-xs font-medium text-[#252525] transition hover:border-[#B59A70]"
                      >
                        {filter.label}
                        <X size={12} className="text-[#777777]" />
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={handleClearFilters}
                      className="ml-1 text-xs font-semibold text-[#B59A70] hover:underline"
                    >
                      Clear All
                    </button>
                  </div>
                )}
              </div>

              {favoriteError && (
                <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">
                  {favoriteError}
                </div>
              )}

              {/* Error State */}
              {!loading && error && (
                <div className="flex flex-col items-center rounded-2xl border border-red-200 bg-red-50 px-6 py-12 text-center">
                  <AlertCircle size={28} className="text-red-600" />
                  <p className="mt-3 text-base font-semibold text-red-800">
                    {error}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setLoading(true);
                      setError("");
                      setRefreshKey((prev) => prev + 1);
                    }}
                    className="mt-5 rounded-xl bg-red-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-red-700"
                  >
                    Try Again
                  </button>
                </div>
              )}

              {/* Results */}
              {!error && (
                <>
                  {loading ? (
                    viewMode === "grid" ? (
                      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                        {Array.from({ length: 4 }).map((_, index) => (
                          <PropertyCardSkeleton key={index} />
                        ))}
                      </div>
                    ) : (
                      <div className="space-y-5">
                        {Array.from({ length: 3 }).map((_, index) => (
                          <ExplorePropertyCardSkeleton key={index} />
                        ))}
                      </div>
                    )
                  ) : properties.length === 0 ? (
                    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#E9E5DE] bg-[#FFFFFF] px-6 py-14 text-center">
                      <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-[#E9E5DE] bg-[#F7F5F0] text-[#B59A70]">
                        <Building2 size={28} />
                      </div>
                      <h3 className="mt-4 font-display text-xl font-semibold text-[#252525]">
                        {activeFilters.length > 0
                          ? "No Matching Properties"
                          : "No Approved Properties Found"}
                      </h3>
                      <p className="mt-2 max-w-md text-sm text-[#777777]">
                        {activeFilters.length > 0
                          ? "Try adjusting or clearing your filters to explore more available properties."
                          : "There are currently no approved properties available."}
                      </p>
                      {activeFilters.length > 0 && (
                        <button
                          type="button"
                          onClick={handleClearFilters}
                          className="mt-6 rounded-xl bg-[#B59A70] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#9F845B]"
                        >
                          Clear All Filters
                        </button>
                      )}
                    </div>
                  ) : viewMode === "grid" ? (
                    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                      {properties.map((property) => (
                        <PropertyCard
                          key={property._id}
                          property={property}
                          onViewDetails={(id) => navigate(`/properties/${id}`)}
                          isFavorited={favoriteIds.has(property._id)}
                          onToggleFavorite={handleToggleFavorite}
                          favoriteBusy={favoriteBusyId === property._id}
                          matchExplanation={aiExplanations[property._id] || ""}
                        />
                      ))}
                    </div>
                  ) : (
                    <div className="space-y-5">
                      {properties.map((property) => (
                        <ExplorePropertyCard
                          key={property._id}
                          property={property}
                          onViewDetails={(id) => navigate(`/properties/${id}`)}
                          isFavorited={favoriteIds.has(property._id)}
                          onToggleFavorite={handleToggleFavorite}
                          favoriteBusy={favoriteBusyId === property._id}
                          matchExplanation={aiExplanations[property._id] || ""}
                        />
                      ))}
                    </div>
                  )}

                  {/* Pagination */}
                  {!loading &&
                    properties.length > 0 &&
                    pagination.totalPages > 1 && (
                      <nav
                        aria-label="Search results pagination"
                        className="mt-8 flex flex-wrap items-center justify-center gap-4"
                      >
                        <button
                          type="button"
                          onClick={() => updateParams({ page: page - 1 }, false)}
                          disabled={page <= 1}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-[#E9E5DE] bg-[#FFFFFF] px-4 py-2.5 text-sm font-semibold text-[#252525] transition hover:border-[#B59A70] hover:bg-[#F7F5F0] disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          <ChevronLeft size={18} />
                          Previous
                        </button>

                        <span className="text-sm font-medium text-[#777777]">
                          Page{" "}
                          <strong className="text-[#252525]">
                            {pagination.currentPage}
                          </strong>{" "}
                          of {pagination.totalPages}
                        </span>

                        <button
                          type="button"
                          onClick={() => updateParams({ page: page + 1 }, false)}
                          disabled={page >= pagination.totalPages}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-[#E9E5DE] bg-[#FFFFFF] px-4 py-2.5 text-sm font-semibold text-[#252525] transition hover:border-[#B59A70] hover:bg-[#F7F5F0] disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          Next
                          <ChevronRight size={18} />
                        </button>
                      </nav>
                    )}
                </>
              )}
            </section>
          </main>
        </div>
      </div>

      {/* Mobile / Tablet Filter Drawer */}
      {mobileFiltersOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Filter properties"
        >
          <div
            className="fixed inset-0 bg-[#252525]/35 backdrop-blur-xs"
            onClick={() => setMobileFiltersOpen(false)}
          />
          <div className="relative ml-auto flex h-full w-full max-w-xs flex-col overflow-y-auto border-l border-[#E9E5DE] bg-[#FFFFFF] p-5 shadow-2xl">
            <div className="mb-4 flex items-center justify-between border-b border-[#E9E5DE] pb-3.5">
              <h2 className="inline-flex items-center gap-2 font-display text-base font-semibold text-[#252525]">
                <SlidersHorizontal size={16} className="text-[#B59A70]" />
                Filters
              </h2>
              <button
                type="button"
                aria-label="Close filters"
                onClick={() => setMobileFiltersOpen(false)}
                className="rounded-lg p-1.5 text-[#777777] hover:bg-[#F7F5F0] hover:text-[#252525]"
              >
                <X size={20} />
              </button>
            </div>

            {renderFilterForm("mobile")}
          </div>
        </div>
      )}
    </div>
  );
};

export default Properties;
