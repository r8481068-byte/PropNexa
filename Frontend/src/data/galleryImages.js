// Home Page Promotional Gallery (6 unique local WebP images)
import promo01 from "../assets/images/promo/promo-01-modern-villa.webp";
import promo02 from "../assets/images/promo/promo-02-twilight-estate.webp";
import promo03 from "../assets/images/promo/promo-03-residential-arch.webp";
import promo04 from "../assets/images/promo/promo-04-luxury-living.webp";
import promo05 from "../assets/images/promo/promo-05-pool-landscape.webp";
import promo06 from "../assets/images/promo/promo-06-resort-villa.webp";

// Property Gallery Page (27 unique local WebP images covering all 21 required categories)
import flat01 from "../assets/images/gallery/flat-01.webp";
import flat02 from "../assets/images/gallery/flat-02.webp";
import apartment01 from "../assets/images/gallery/apartment-01.webp";
import apartment02 from "../assets/images/gallery/apartment-02.webp";
import villa01 from "../assets/images/gallery/villa-01.webp";
import villa02 from "../assets/images/gallery/villa-02.webp";
import house01 from "../assets/images/gallery/house-01.webp";
import pg01 from "../assets/images/gallery/pg-01.webp";
import plot01 from "../assets/images/gallery/plot-01.webp";
import duplex01 from "../assets/images/gallery/duplex-01.webp";
import duplex02 from "../assets/images/gallery/duplex-02.webp";
import penthouse01 from "../assets/images/gallery/penthouse-01.webp";
import studio01 from "../assets/images/gallery/studio-01.webp";
import farmhouse01 from "../assets/images/gallery/farmhouse-01.webp";
import townhouse01 from "../assets/images/gallery/townhouse-01.webp";
import commercialShop01 from "../assets/images/gallery/commercial-shop-01.webp";
import office01 from "../assets/images/gallery/office-01.webp";
import office02 from "../assets/images/gallery/office-02.webp";
import commercialBuilding01 from "../assets/images/gallery/commercial-building-01.webp";
import commercialBuilding02 from "../assets/images/gallery/commercial-building-02.webp";
import residentialFloor01 from "../assets/images/gallery/residential-floor-01.webp";
import builderFloor01 from "../assets/images/gallery/builder-floor-01.webp";
import condominium01 from "../assets/images/gallery/condominium-01.webp";
import cottage01 from "../assets/images/gallery/cottage-01.webp";
import rowHouse01 from "../assets/images/gallery/row-house-01.webp";
import bungalow01 from "../assets/images/gallery/bungalow-01.webp";
import holidayHome01 from "../assets/images/gallery/holiday-home-01.webp";

export const PROMO_GALLERY_IMAGES = [
  {
    id: "promo-1",
    src: promo01,
    title: "Golden-Hour Travertine Villa",
    alt: "Ultra-luxury modern minimalist travertine villa exterior with infinity pool at golden hour",
    source: "Local architectural generation (Nano Banana)",
  },
  {
    id: "promo-2",
    src: promo02,
    title: "Twilight Pavilion Residence",
    alt: "Luxury modern pavilion residence illuminated at twilight overlooking landscaped grounds",
    source: "Unsplash (photo-1542314831-068cd1dbfeeb)",
  },
  {
    id: "promo-3",
    src: promo03,
    title: "Contemporary Glass Residence",
    alt: "Contemporary glass and timber residential architecture surrounded by mature trees",
    source: "Unsplash (photo-1600585154340-be6161a56a0c)",
  },
  {
    id: "promo-4",
    src: promo04,
    title: "Signature Living Space",
    alt: "Spacious luxury minimalist living room interior with warm wood wall and modern fireplace",
    source: "Unsplash (photo-1600607687939-ce8a6c25118c)",
  },
  {
    id: "promo-5",
    src: promo05,
    title: "Poolside Terrace & Lawn",
    alt: "Modern glass home opening onto a sunlit swimming pool terrace and manicured green lawn",
    source: "Unsplash (photo-1582268611958-ebfd161ef9cf)",
  },
  {
    id: "promo-6",
    src: promo06,
    title: "Resort-Style Pool & Loungers",
    alt: "Resort-style residential swimming pool lined with sun loungers and landscaped villa facade",
    source: "Unsplash (photo-1566073771259-6a8506099945)",
  },
];

// Exact 22 required Property Type dropdown options (All Properties + 21 categories)
export const PROPERTY_GALLERY_CATEGORIES = [
  "All Properties",
  "Flat",
  "Apartment",
  "Villa",
  "House",
  "PG",
  "Residential Plot",
  "Duplex",
  "Penthouse",
  "Studio Apartment",
  "Farmhouse",
  "Townhouse",
  "Commercial Shop",
  "Office Space",
  "Commercial Building",
  "Residential Floor",
  "Builder Floor",
  "Condominium",
  "Cottage",
  "Row House",
  "Bungalow",
  "Holiday Home",
];

// Mixed initial gallery order showcasing diverse architectural categories (27 unique local photos)
export const PROPERTY_GALLERY_IMAGES = [
  {
    id: "gal-villa-01",
    src: villa01,
    category: "Villa",
    title: "White Modern Pool Villa",
    alt: "White contemporary luxury villa exterior featuring private rectangular swimming pool",
    keywords: ["villa", "villas", "pool", "luxury", "modern"],
  },
  {
    id: "gal-flat-01",
    src: flat01,
    category: "Flat",
    title: "Sunlit Contemporary Flat",
    alt: "Sunlit contemporary 2 BHK urban flat living room with cream sofa and balcony doors",
    keywords: ["flat", "flats", "bhk", "living room", "urban"],
  },
  {
    id: "gal-apartment-01",
    src: apartment01,
    category: "Apartment",
    title: "High-Rise Luxury Apartment",
    alt: "Modern multi-story luxury apartment exterior with warm sandstone facade and planted balconies",
    keywords: ["apartment", "apartments", "building", "high-rise", "exterior"],
  },
  {
    id: "gal-penthouse-01",
    src: penthouse01,
    category: "Penthouse",
    title: "Panoramic High-Rise Penthouse",
    alt: "Luxury penthouse living space with warm neutral seating and panoramic skyline windows",
    keywords: ["penthouse", "luxury", "skyline", "top floor"],
  },
  {
    id: "gal-house-01",
    src: house01,
    category: "House",
    title: "Independent Family House",
    alt: "Two-story independent modern family house exterior with driveway and front lawn",
    keywords: ["house", "houses", "independent house", "home", "family"],
  },
  {
    id: "gal-office-01",
    src: office01,
    category: "Office Space",
    title: "Minimalist Executive Office",
    alt: "Modern minimalist executive office interior with glass partitions and recessed lighting",
    keywords: ["office", "office space", "workspace", "commercial"],
  },
  {
    id: "gal-duplex-01",
    src: duplex01,
    category: "Duplex",
    title: "Timber & Glass Duplex",
    alt: "Contemporary two-story timber and glass duplex residence exterior",
    keywords: ["duplex", "two-story", "modern", "house"],
  },
  {
    id: "gal-pg-01",
    src: pg01,
    category: "PG",
    title: "Furnished Private PG Room",
    alt: "Clean modern furnished single PG accommodation bedroom with study desk and wardrobe",
    keywords: ["pg", "paying guest", "accommodation", "hostel", "room", "bedroom"],
  },
  {
    id: "gal-farmhouse-01",
    src: farmhouse01,
    category: "Farmhouse",
    title: "Countryside Estate Farmhouse",
    alt: "Luxury modern countryside farmhouse with covered veranda and sprawling green lawn",
    keywords: ["farmhouse", "farm", "estate", "garden", "countryside"],
  },
  {
    id: "gal-condominium-01",
    src: condominium01,
    category: "Condominium",
    title: "Luxury Poolside Condominium",
    alt: "Contemporary luxury condominium building overlooking a serene turquoise pool",
    keywords: ["condominium", "condo", "luxury", "pool", "residence"],
  },
  {
    id: "gal-plot-01",
    src: plot01,
    category: "Residential Plot",
    title: "Open Green Residential Plot",
    alt: "Aerial drone view of demarcated green residential land plot beside a paved approach road",
    keywords: ["plot", "plots", "residential plot", "land", "open land"],
  },
  {
    id: "gal-studio-01",
    src: studio01,
    category: "Studio Apartment",
    title: "Sunlit Urban Studio Apartment",
    alt: "Bright compact modern studio apartment interior with open layout and dining corner",
    keywords: ["studio", "studio apartment", "compact", "apartment"],
  },
  {
    id: "gal-townhouse-01",
    src: townhouse01,
    category: "Townhouse",
    title: "Contemporary Urban Townhouse",
    alt: "Modern row of upscale urban townhouses with limestone facades and planted front stoops",
    keywords: ["townhouse", "townhouses", "urban", "street"],
  },
  {
    id: "gal-commercial-shop-01",
    src: commercialShop01,
    category: "Commercial Shop",
    title: "Boutique Retail Shop Interior",
    alt: "Modern boutique commercial retail shop interior with warm shelving and clean display layout",
    keywords: ["commercial shop", "shop", "retail", "store", "boutique"],
  },
  {
    id: "gal-commercial-building-01",
    src: commercialBuilding01,
    category: "Commercial Building",
    title: "Metropolitan Glass Commercial Tower",
    alt: "Modern high-rise commercial glass skyscraper tower reflecting bright daylight",
    keywords: ["commercial building", "commercial", "building", "tower", "skyscraper"],
  },
  {
    id: "gal-builder-floor-01",
    src: builderFloor01,
    category: "Builder Floor",
    title: "Boutique Builder Floor",
    alt: "Contemporary four-story upscale builder floor residential building with glass balconies",
    keywords: ["builder floor", "floor", "low rise", "residential"],
  },
  {
    id: "gal-cottage-01",
    src: cottage01,
    category: "Cottage",
    title: "Timber A-Frame Hillside Cottage",
    alt: "Warm illuminated timber A-frame cottage nestled against lush green hillside at dusk",
    keywords: ["cottage", "cottages", "hillside", "cozy", "timber"],
  },
  {
    id: "gal-residential-floor-01",
    src: residentialFloor01,
    category: "Residential Floor",
    title: "Spacious Full-Floor Residence",
    alt: "Bright open-plan full-floor residential living and dining space with wide windows",
    keywords: ["residential floor", "floor", "full floor", "spacious"],
  },
  {
    id: "gal-bungalow-01",
    src: bungalow01,
    category: "Bungalow",
    title: "Classic Veranda Garden Bungalow",
    alt: "Elegant classic bungalow home featuring a shaded wrap-around veranda and green lawn",
    keywords: ["bungalow", "bungalows", "veranda", "garden", "classic"],
  },
  {
    id: "gal-row-house-01",
    src: rowHouse01,
    category: "Row House",
    title: "Architectural Row Houses",
    alt: "Traditional brick and stone residential row house exterior along a neat neighborhood lane",
    keywords: ["row house", "row houses", "residential", "street"],
  },
  {
    id: "gal-holiday-home-01",
    src: holidayHome01,
    category: "Holiday Home",
    title: "Tropical Poolside Holiday Home",
    alt: "Sunlit tropical white holiday home villa with veranda and private palm-lined swimming pool",
    keywords: ["holiday home", "vacation home", "retreat", "pool", "resort"],
  },
  {
    id: "gal-villa-02",
    src: villa02,
    category: "Villa",
    title: "Glass Horizon Villa",
    alt: "Modern glass-walled hillside villa exterior overlooking a turquoise pool",
    keywords: ["villa", "villas", "glass", "pool", "luxury"],
  },
  {
    id: "gal-flat-02",
    src: flat02,
    category: "Flat",
    title: "Open-Concept Urban Flat",
    alt: "Modern minimalist flat kitchen and dining space with quartz island and oak stools",
    keywords: ["flat", "flats", "kitchen", "dining", "minimalist"],
  },
  {
    id: "gal-apartment-02",
    src: apartment02,
    category: "Apartment",
    title: "Modern Urban Apartment Block",
    alt: "Contemporary mid-rise residential apartment building facade at dusk",
    keywords: ["apartment", "apartments", "urban", "building", "facade"],
  },
  {
    id: "gal-duplex-02",
    src: duplex02,
    category: "Duplex",
    title: "Terraced Modern Duplex",
    alt: "Modern architectural terraced duplex home with warm stone and cantilevered pool",
    keywords: ["duplex", "terraced", "modern", "pool"],
  },
  {
    id: "gal-office-02",
    src: office02,
    category: "Office Space",
    title: "Collaborative Corporate Workspace",
    alt: "Spacious modern corporate office interior with open collaborative desk bays",
    keywords: ["office", "office space", "workspace", "corporate"],
  },
  {
    id: "gal-commercial-building-02",
    src: commercialBuilding02,
    category: "Commercial Building",
    title: "Modern Curved Office Building",
    alt: "Curved glass modern commercial office building framed by green plaza trees",
    keywords: ["commercial building", "office building", "glass", "modern"],
  },
];
