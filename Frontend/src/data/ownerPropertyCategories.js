// Single source of truth for Owner property categories & subtypes.
// Every subtype maps cleanly onto one of the 7 existing backend `propertyType`
// enum values so Buyer Search, AI Search, Comparison, and Admin Approval keep working.

export const PROPERTY_GROUPS = [
  {
    id: "residential",
    label: "Residential Properties",
    shortLabel: "Residential",
    description: "Flats, apartments, houses, villas, PG, and hospitality spaces.",
  },
  {
    id: "plot",
    label: "Plot / Land",
    shortLabel: "Plot / Land",
    description: "Residential, commercial, agricultural, and industrial land.",
  },
  {
    id: "commercial",
    label: "Commercial Properties",
    shortLabel: "Commercial",
    description: "Offices, shops, showrooms, commercial floors, and warehouses.",
  },
];

export const OWNER_PROPERTY_CATEGORIES = [
  // Residential (12 — includes both Independent House and House for exact filtering)
  { value: "Flat", label: "Flat", group: "residential", propertyType: "apartment" },
  { value: "Apartment", label: "Apartment", group: "residential", propertyType: "apartment" },
  { value: "Independent House", label: "Independent House", group: "residential", propertyType: "house" },
  { value: "House", label: "House", group: "residential", propertyType: "house" },
  { value: "Villa", label: "Villa", group: "residential", propertyType: "villa" },
  { value: "Builder Floor", label: "Builder Floor", group: "residential", propertyType: "house" },
  { value: "Studio Apartment", label: "Studio Apartment", group: "residential", propertyType: "studio" },
  { value: "Duplex", label: "Duplex", group: "residential", propertyType: "house" },
  { value: "Penthouse", label: "Penthouse", group: "residential", propertyType: "apartment" },
  { value: "Row House", label: "Row House", group: "residential", propertyType: "house" },
  { value: "PG", label: "PG", group: "residential", propertyType: "apartment" },
  { value: "Hotel", label: "Hotel", group: "residential", propertyType: "commercial" },

  // Plot / Land (4)
  { value: "Residential Plot", label: "Residential Plot", group: "plot", propertyType: "plot" },
  { value: "Commercial Plot", label: "Commercial Plot", group: "plot", propertyType: "plot" },
  { value: "Agricultural Land", label: "Agricultural Land", group: "plot", propertyType: "plot" },
  { value: "Industrial Land", label: "Industrial Land", group: "plot", propertyType: "plot" },

  // Commercial (5)
  { value: "Office Space", label: "Office Space", group: "commercial", propertyType: "office" },
  { value: "Shop", label: "Shop", group: "commercial", propertyType: "commercial" },
  { value: "Showroom", label: "Showroom", group: "commercial", propertyType: "commercial" },
  { value: "Commercial Space", label: "Commercial Space", group: "commercial", propertyType: "commercial" },
  { value: "Warehouse", label: "Warehouse", group: "commercial", propertyType: "commercial" },
];

export const getCategoryMeta = (subtypeOrType = "") => {
  const normalized = String(subtypeOrType).trim().toLowerCase();
  if (!normalized) return OWNER_PROPERTY_CATEGORIES[0];

  const exact = OWNER_PROPERTY_CATEGORIES.find(
    (item) => item.value.toLowerCase() === normalized
  );
  if (exact) return exact;

  const byBackendType = OWNER_PROPERTY_CATEGORIES.find(
    (item) => item.propertyType === normalized
  );
  return byBackendType || OWNER_PROPERTY_CATEGORIES[0];
};

export const getGroupForCategory = (subtypeOrType = "") =>
  getCategoryMeta(subtypeOrType).group;

export const getBackendTypeForCategory = (subtypeOrType = "") =>
  getCategoryMeta(subtypeOrType).propertyType;

export const CATEGORIES_BY_GROUP = {
  residential: OWNER_PROPERTY_CATEGORIES.filter((c) => c.group === "residential"),
  plot: OWNER_PROPERTY_CATEGORIES.filter((c) => c.group === "plot"),
  commercial: OWNER_PROPERTY_CATEGORIES.filter((c) => c.group === "commercial"),
};

export const AREA_UNITS = [
  { value: "sqft", label: "sq ft" },
  { value: "sqm", label: "sq m" },
  { value: "sqyd", label: "sq yd" },
];

export const FURNISHING_TYPES = [
  { value: "unfurnished", label: "Unfurnished" },
  { value: "semi-furnished", label: "Semi-Furnished" },
  { value: "furnished", label: "Furnished" },
];

export const PARKING_OPTIONS = [
  "None",
  "1 Covered Parking",
  "2 Covered Parking",
  "1 Open Parking",
  "2+ Open Parking",
  "Covered + Open Parking",
];

export const PLOT_FACING_OPTIONS = [
  "East",
  "West",
  "North",
  "South",
  "North-East",
  "North-West",
  "South-East",
  "South-West",
];

export const OWNER_AMENITIES = [
  "Parking",
  "Lift",
  "Security",
  "Gym",
  "Swimming Pool",
  "Garden",
  "Power Backup",
  "Wi-Fi",
  "Clubhouse",
  "CCTV",
  "Water Supply",
  "Visitor Parking",
  "Rainwater Harvesting",
  "Fire Safety",
  "Intercom",
  "Play Area",
];

export const OWNER_STATUS_META = {
  pending: {
    label: "Pending Review",
    badgeClass: "border-amber-200 bg-amber-50 text-amber-800",
    dotClass: "bg-amber-500",
  },
  approved: {
    label: "Approved",
    badgeClass: "border-emerald-200 bg-emerald-50 text-emerald-800",
    dotClass: "bg-emerald-500",
  },
  rejected: {
    label: "Rejected",
    badgeClass: "border-rose-200 bg-rose-50 text-rose-800",
    dotClass: "bg-rose-500",
  },
  sold: {
    label: "Sold",
    badgeClass: "border-[#E9E5DE] bg-[#F2EEE6] text-[#252525]",
    dotClass: "bg-[#B59A70]",
  },
  rented: {
    label: "Rented",
    badgeClass: "border-[#E9E5DE] bg-[#F2EEE6] text-[#252525]",
    dotClass: "bg-[#B59A70]",
  },
};

export const getStatusMeta = (status) =>
  OWNER_STATUS_META[status] || {
    label: status ? String(status) : "Unknown",
    badgeClass: "border-[#E9E5DE] bg-[#F7F5F0] text-[#777777]",
    dotClass: "bg-[#777777]",
  };
