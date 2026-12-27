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
} from "lucide-react";

import { getAllProperties } from "../services/propertyService";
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
import PropertyGrid from "../components/buyer/PropertyGrid";
import AISearchBar from "../components/buyer/AISearchBar";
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

    setLoading(true);
    setError("");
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

  const renderFilterForm = (idPrefix) => (
    <form onSubmit={handleApplyFilters} className="space-y-5">
      {/* City */}
      <div>
        <label
          htmlFor={`${idPrefix}-filter-city`}
          className="block text-sm font-semibold text-slate-800"
        >
          City
        </label>
        <div className="mt-2 flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-3 py-2.5 focus-within:border-blue-600 focus-within:ring-2 focus-within:ring-blue-100">
          <MapPin size={16} className="shrink-0 text-slate-400" />
          <input
            id={`${idPrefix}-filter-city`}
            name="city"
            type="text"
            value={cityInput}
            onChange={(e) => setDraftCity(e.target.value)}
            placeholder="e.g., Greater Noida"
            className="w-full bg-transparent text-sm text-slate-900 placeholder:text-slate-400 outline-none"
          />
        </div>
      </div>

      {/* State & Locality */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-1">
        <div>
          <label
            htmlFor={`${idPrefix}-filter-state`}
            className="block text-sm font-semibold text-slate-800"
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
            className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
          />
        </div>

        <div>
          <label
            htmlFor={`${idPrefix}-filter-locality`}
            className="block text-sm font-semibold text-slate-800"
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
            className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
          />
        </div>
      </div>

      {/* Listing Type */}
      <div>
        <p className="text-sm font-semibold text-slate-800">Listing Type</p>
        <div className="mt-2 grid grid-cols-3 gap-2">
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
                ? "border-blue-700 bg-blue-700 text-white"
                : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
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
                  ? "border-blue-700 bg-blue-700 text-white"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              {item.value === "sale" ? "Buy" : "Rent"}
            </button>
          ))}
        </div>
      </div>

      {/* Property Type & Furnishing */}
      <div>
        <label
          htmlFor={`${idPrefix}-filter-property-type`}
          className="block text-sm font-semibold text-slate-800"
        >
          Property Type
        </label>
        <select
          id={`${idPrefix}-filter-property-type`}
          name="propertyType"
          value={propertyType}
          onChange={(e) => updateParams({ propertyType: e.target.value })}
          className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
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
          className="block text-sm font-semibold text-slate-800"
        >
          Furnishing
        </label>
        <select
          id={`${idPrefix}-filter-furnishing`}
          name="furnishing"
          value={furnishing}
          onChange={(e) => updateParams({ furnishing: e.target.value })}
          className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
        >
          {FURNISHING_OPTIONS.map((item) => (
            <option key={item.value || "any"} value={item.value}>
              {item.label}
            </option>
          ))}
        </select>
      </div>

      {/* Bedrooms & Bathrooms */}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label
            htmlFor={`${idPrefix}-filter-bedrooms`}
            className="block text-sm font-semibold text-slate-800"
          >
            Bedrooms
          </label>
          <select
            id={`${idPrefix}-filter-bedrooms`}
            name="bedrooms"
            value={bedrooms}
            onChange={(e) => updateParams({ bedrooms: e.target.value })}
            className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2.5 text-sm text-slate-800 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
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
            className="block text-sm font-semibold text-slate-800"
          >
            Bathrooms
          </label>
          <select
            id={`${idPrefix}-filter-bathrooms`}
            name="bathrooms"
            value={bathrooms}
            onChange={(e) => updateParams({ bathrooms: e.target.value })}
            className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2.5 text-sm text-slate-800 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
          >
            {BATHROOM_OPTIONS.map((item) => (
              <option key={item.value || "any"} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Price Range */}
      <div>
        <p className="text-sm font-semibold text-slate-800">Price Range (₹)</p>
        <div className="mt-2 grid grid-cols-2 gap-3">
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
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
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
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
            />
          </div>
        </div>
      </div>

      {/* Area Range */}
      <div>
        <p className="text-sm font-semibold text-slate-800">Area (sqft)</p>
        <div className="mt-2 grid grid-cols-2 gap-3">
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
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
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
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
            />
          </div>
        </div>
      </div>

      {/* Amenities */}
      <div>
        <p className="text-sm font-semibold text-slate-800">Amenities</p>
        <div className="mt-2 flex flex-wrap gap-2">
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
                className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                  active
                    ? "border-blue-700 bg-blue-700 text-white"
                    : "border-slate-200 bg-slate-50 text-slate-700 hover:border-blue-300 hover:bg-blue-50"
                }`}
              >
                {amenity}
              </button>
            );
          })}
        </div>
      </div>

      {/* Location-Based Search (GeoJSON) */}
      <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm font-semibold text-slate-800">Near Location</p>
          <button
            type="button"
            disabled={geoLocating}
            onClick={handleUseCurrentLocation}
            className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:underline disabled:opacity-50"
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
              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-900 placeholder:text-slate-400 outline-none focus:border-blue-600"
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
              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-900 placeholder:text-slate-400 outline-none focus:border-blue-600"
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
            className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-800 outline-none focus:border-blue-600"
          >
            {RADIUS_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                Radius: {opt.label}
              </option>
            ))}
          </select>
        </div>

        {geoStatus && (
          <p className="mt-2 text-[11px] leading-4 text-slate-600">
            {geoStatus}
          </p>
        )}
      </div>

      {filterError && (
        <p role="alert" className="text-xs font-medium text-red-600">
          {filterError}
        </p>
      )}

      <div className="flex flex-col gap-2.5 pt-1">
        <button
          type="submit"
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-800"
        >
          <Search size={16} />
          Apply Filters
        </button>

        <button
          type="button"
          onClick={handleClearFilters}
          className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
        >
          Clear All Filters
        </button>
      </div>
    </form>
  );

  return (
    <div className="min-h-screen bg-slate-50 pb-16">
      {/* Header */}
      <section className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">
            Explore Properties
          </h1>
          <p className="mt-2 text-sm text-slate-600 sm:text-base">
            Search verified, admin-approved homes, villas, plots, and
            commercial spaces across India.
          </p>

          {/* Phase 6.4–6.7 – Live AI Natural Language Search, Explanations & Refinement */}
          <AISearchBar
            className="mt-6"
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

          {/* Top Keyword Search Bar (debounced + immediate submit) */}
          <form
            onSubmit={handleKeywordSearch}
            className="mt-5 flex flex-col gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-2 sm:flex-row sm:items-center"
          >
            <div className="flex flex-1 items-center gap-2.5 rounded-xl bg-white px-4 py-2.5 shadow-xs">
              <Search size={18} className="shrink-0 text-blue-600" />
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
                className="w-full bg-transparent text-sm text-slate-900 placeholder:text-slate-400 outline-none"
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
                  className="text-slate-400 hover:text-slate-700"
                >
                  <X size={16} />
                </button>
              )}
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(true)}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 lg:hidden"
              >
                <SlidersHorizontal size={16} />
                Filters
                {activeFilters.length > 0 && (
                  <span className="rounded-full bg-blue-700 px-2 py-0.5 text-xs text-white">
                    {activeFilters.length}
                  </span>
                )}
              </button>

              <button
                type="submit"
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-blue-700 px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-800 sm:flex-none"
              >
                Search
              </button>
            </div>
          </form>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-4 pt-8 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-[290px_1fr]">
          {/* Desktop Sidebar Filters */}
          <aside className="hidden lg:block">
            <div className="sticky top-24 max-h-[calc(100vh-7rem)] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="mb-5 flex items-center justify-between">
                <h2 className="inline-flex items-center gap-2 text-base font-bold text-slate-900">
                  <SlidersHorizontal size={17} className="text-blue-700" />
                  Filters
                </h2>
                {activeFilters.length > 0 && (
                  <button
                    type="button"
                    onClick={handleClearFilters}
                    className="text-xs font-semibold text-blue-700 hover:underline"
                  >
                    Reset
                  </button>
                )}
              </div>

              {renderFilterForm("desktop")}
            </div>
          </aside>

          {/* Results Column */}
          <main className="min-w-0">
            {/* Toolbar */}
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm font-medium text-slate-600">
                {loading
                  ? "Searching properties..."
                  : `${pagination.totalProperties} ${
                      pagination.totalProperties === 1
                        ? "property"
                        : "properties"
                    } found`}
              </p>

              <div className="flex flex-wrap items-center gap-2.5">
                <label htmlFor="properties-sort" className="sr-only">
                  Sort results
                </label>
                <select
                  id="properties-sort"
                  value={sort}
                  onChange={(e) => updateParams({ sort: e.target.value })}
                  className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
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
                    setError("");
                    setRefreshKey((prev) => prev + 1);
                  }}
                  disabled={loading}
                  aria-label="Refresh results"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 disabled:opacity-50"
                >
                  <RefreshCw
                    size={15}
                    className={loading ? "animate-spin" : ""}
                  />
                  Refresh
                </button>
              </div>
            </div>

            {favoriteError && (
              <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">
                {favoriteError}
              </div>
            )}

            {/* Active Filter Chips */}
            {activeFilters.length > 0 && (
              <div className="mb-6 flex flex-wrap items-center gap-2">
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
                    className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-800 transition hover:bg-blue-100"
                  >
                    {filter.label}
                    <X size={13} />
                  </button>
                ))}

                <button
                  type="button"
                  onClick={handleClearFilters}
                  className="ml-1 text-xs font-semibold text-slate-600 hover:text-slate-900 hover:underline"
                >
                  Clear all
                </button>
              </div>
            )}

            {/* Error State */}
            {!loading && error && (
              <div className="flex flex-col items-center rounded-2xl border border-red-200 bg-red-50 px-6 py-10 text-center">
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

            {/* Property Results Grid */}
            {!error && (
              <>
                <PropertyGrid
                  properties={properties}
                  loading={loading}
                  skeletonCount={6}
                  onViewDetails={(id) => navigate(`/properties/${id}`)}
                  favoriteIds={favoriteIds}
                  onToggleFavorite={handleToggleFavorite}
                  favoriteBusyId={favoriteBusyId}
                  explanations={aiExplanations}
                  emptyTitle={
                    activeFilters.length > 0
                      ? "No Matching Properties"
                      : "No Approved Properties Found"
                  }
                  emptyMessage={
                    activeFilters.length > 0
                      ? "Try adjusting or clearing your filters to explore more available properties."
                      : "There are currently no approved properties available."
                  }
                  emptyAction={
                    activeFilters.length > 0 ? (
                      <button
                        type="button"
                        onClick={handleClearFilters}
                        className="rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-800"
                      >
                        Clear All Filters
                      </button>
                    ) : null
                  }
                />

                {/* Pagination */}
                {!loading &&
                  properties.length > 0 &&
                  pagination.totalPages > 1 && (
                    <nav
                      aria-label="Search results pagination"
                      className="mt-10 flex flex-wrap items-center justify-center gap-4"
                    >
                      <button
                        type="button"
                        onClick={() => updateParams({ page: page - 1 }, false)}
                        disabled={page <= 1}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <ChevronLeft size={18} />
                        Previous
                      </button>

                      <span className="text-sm font-medium text-slate-600">
                        Page {pagination.currentPage} of {pagination.totalPages}
                      </span>

                      <button
                        type="button"
                        onClick={() => updateParams({ page: page + 1 }, false)}
                        disabled={page >= pagination.totalPages}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        Next
                        <ChevronRight size={18} />
                      </button>
                    </nav>
                  )}
              </>
            )}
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
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs"
            onClick={() => setMobileFiltersOpen(false)}
          />
          <div className="relative ml-auto flex h-full w-full max-w-xs flex-col overflow-y-auto bg-white p-6 shadow-xl">
            <div className="mb-5 flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">Filters</h2>
              <button
                type="button"
                aria-label="Close filters"
                onClick={() => setMobileFiltersOpen(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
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
