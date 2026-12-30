export const PROPERTY_TYPES = [
  { value: "apartment", label: "Apartment" },
  { value: "house", label: "House" },
  { value: "villa", label: "Villa" },
  { value: "plot", label: "Plot" },
  { value: "commercial", label: "Commercial" },
  { value: "office", label: "Office" },
  { value: "studio", label: "Studio" },
];

export const LISTING_TYPES = [
  { value: "sale", label: "Buy / Sale" },
  { value: "rent", label: "Rent" },
];

export const SORT_OPTIONS = [
  { value: "newest", label: "Newest First" },
  { value: "oldest", label: "Oldest First" },
  { value: "price-low", label: "Price: Low to High" },
  { value: "price-high", label: "Price: High to Low" },
  { value: "area-low", label: "Area: Low to High" },
  { value: "area-high", label: "Area: High to Low" },
];

export const SEARCH_SORT_OPTIONS = [
  ...SORT_OPTIONS,
  { value: "relevant", label: "Most Relevant" },
  { value: "nearest", label: "Nearest First" },
];

export const FURNISHING_OPTIONS = [
  { value: "", label: "Any Furnishing" },
  { value: "furnished", label: "Furnished" },
  { value: "semi-furnished", label: "Semi-Furnished" },
  { value: "unfurnished", label: "Unfurnished" },
];

export const BATHROOM_OPTIONS = [
  { value: "", label: "Any" },
  { value: "1", label: "1+ Baths" },
  { value: "2", label: "2+ Baths" },
  { value: "3", label: "3+ Baths" },
  { value: "4", label: "4+ Baths" },
];

export const COMMON_AMENITIES = [
  "Parking",
  "Lift",
  "Security",
  "Gym",
  "Swimming Pool",
  "Garden",
  "Power Backup",
  "Wi-Fi",
  "Clubhouse",
];

export const RADIUS_OPTIONS = [
  { value: "2", label: "2 km" },
  { value: "5", label: "5 km" },
  { value: "10", label: "10 km" },
  { value: "25", label: "25 km" },
  { value: "50", label: "50 km" },
  { value: "100", label: "100 km" },
];

export const formatPrice = (price, listingType) => {
  const numericPrice = Number(price);

  if (!Number.isFinite(numericPrice)) {
    return "Price on request";
  }

  const formatted = `₹${numericPrice.toLocaleString("en-IN")}`;
  return listingType === "rent" ? `${formatted} / mo` : formatted;
};

export const formatLocation = (property) => {
  const parts = [property?.city, property?.state].filter(
    (part) => typeof part === "string" && part.trim().length > 0
  );

  return parts.length > 0 ? parts.join(", ") : "Location not specified";
};

export const formatFullAddress = (property) => {
  const parts = [
    property?.address,
    property?.city,
    property?.state,
    property?.pincode,
    property?.country,
  ].filter((part) => typeof part === "string" && part.trim().length > 0);

  return parts.length > 0 ? parts.join(", ") : "Address not available";
};

export const isValidCoordinates = (coordinates) => {
  if (!Array.isArray(coordinates) || coordinates.length !== 2) {
    return false;
  }

  const lng = Number(coordinates[0]);
  const lat = Number(coordinates[1]);

  return (
    Number.isFinite(lng) &&
    Number.isFinite(lat) &&
    lng >= -180 &&
    lng <= 180 &&
    lat >= -90 &&
    lat <= 90
  );
};

export const formatDate = (dateValue) => {
  if (!dateValue) return null;

  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) return null;

  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

export const getDashboardPath = (role) => {
  if (role === "buyer") return "/buyer/dashboard";
  if (role === "owner") return "/owner/properties";
  if (role === "admin") return "/admin/dashboard";
  return "/";
};

export const BEDROOM_OPTIONS = [
  { value: "", label: "Any" },
  { value: "1", label: "1+ BHK" },
  { value: "2", label: "2+ BHK" },
  { value: "3", label: "3+ BHK" },
  { value: "4", label: "4+ BHK" },
  { value: "5", label: "5+ BHK" },
];

export const INQUIRY_STATUS_STYLES = {
  pending: "bg-amber-50 text-amber-800 border-amber-200",
  viewed: "bg-blue-50 text-blue-700 border-blue-200",
  replied: "bg-emerald-50 text-emerald-700 border-emerald-200",
  closed: "bg-slate-100 text-slate-600 border-slate-200",
};

export const formatRelativeTime = (dateValue) => {
  if (!dateValue) return "";
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) return "";

  const diffSec = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diffSec < 60) return "Just now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  if (diffDays < 7) return `${diffDays}d ago`;
  return formatDate(dateValue) || "";
};

export const buildSearchQueryString = (entry = {}) => {
  const params = new URLSearchParams();
  const keys = [
    "search",
    "city",
    "locality",
    "propertyType",
    "listingType",
    "furnishing",
    "minPrice",
    "maxPrice",
    "bedrooms",
    "minArea",
    "maxArea",
  ];

  keys.forEach((key) => {
    const val = entry[key];
    if (val !== undefined && val !== null && String(val).trim() !== "") {
      params.set(key, String(val).trim());
    }
  });

  return params.toString();
};

export const formatSearchEntryLabel = (entry = {}) => {
  const parts = [];
  if (entry.search) parts.push(`"${entry.search}"`);
  if (entry.locality) parts.push(entry.locality);
  if (entry.city) parts.push(entry.city);
  if (entry.listingType) parts.push(entry.listingType === "rent" ? "Rent" : "Buy");
  if (entry.propertyType) {
    parts.push(
      entry.propertyType.charAt(0).toUpperCase() + entry.propertyType.slice(1)
    );
  }
  if (entry.furnishing) {
    parts.push(
      entry.furnishing
        .split("-")
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
        .join("-")
    );
  }
  if (entry.bedrooms) parts.push(`${entry.bedrooms}+ BHK`);
  if (entry.minPrice || entry.maxPrice) {
    const min = entry.minPrice ? `₹${Number(entry.minPrice).toLocaleString("en-IN")}` : "₹0";
    const max = entry.maxPrice ? `₹${Number(entry.maxPrice).toLocaleString("en-IN")}` : "Any";
    parts.push(`${min}–${max}`);
  }
  if (entry.minArea || entry.maxArea) {
    parts.push(`${entry.minArea || 0}–${entry.maxArea || "Any"} sqft`);
  }

  return parts.length > 0 ? parts.join(" · ") : "Property Search";
};
