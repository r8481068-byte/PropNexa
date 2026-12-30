import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  AlertCircle,
  UploadCloud,
  Trash2,
  Star,
  ChevronLeft,
  ChevronRight,
  Video,
  Image as ImageIcon,
  MapPin,
  LocateFixed,
  ShieldCheck,
  Edit3,
  Info,
} from "lucide-react";
import {
  PROPERTY_GROUPS,
  CATEGORIES_BY_GROUP,
  AREA_UNITS,
  FURNISHING_TYPES,
  PARKING_OPTIONS,
  PLOT_FACING_OPTIONS,
  OWNER_AMENITIES,
  getCategoryMeta,
  getBackendTypeForCategory,
} from "../../data/ownerPropertyCategories";
import {
  INDIAN_STATES_AND_UTS,
  getDistrictsForState,
} from "../../data/indianStatesAndDistricts";
import {
  createProperty,
  getOwnerSingleProperty,
  updateProperty,
} from "../../services/propertyService";
import { formatPrice } from "../../components/buyer/propertyFormatters";

const STEPS = [
  { id: 1, title: "Basic Info", subtitle: "Title, type & listing" },
  { id: 2, title: "Property Details", subtitle: "Specs & amenities" },
  { id: 3, title: "Media Gallery", subtitle: "Photos & videos" },
  { id: 4, title: "Location & Pricing", subtitle: "Address & price" },
  { id: 5, title: "Review & Publish", subtitle: "Submit for approval" },
];

const MAX_IMAGES = 20;
const MAX_VIDEOS = 2;
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_VIDEO_BYTES = 50 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/avif"];
const ALLOWED_VIDEO_TYPES = ["video/mp4", "video/webm", "video/quicktime"];

const initialFormState = {
  title: "",
  propertyGroup: "residential",
  propertySubtype: "Flat",
  listingType: "sale",
  description: "",

  area: "",
  areaUnit: "sqft",

  // Residential
  bedrooms: "2",
  bathrooms: "2",
  balconies: "1",
  furnishing: "unfurnished",

  // Shared optional details
  carpetArea: "",
  floorNumber: "",
  totalFloors: "",
  parking: "",

  // Plot / Land
  plotFacing: "",
  roadWidth: "",
  cornerPlot: false,
  boundaryWall: false,
  landApprovalDetails: "",

  // Commercial
  washrooms: "",
  suitableBusinessType: "",

  amenities: [],

  // Location
  address: "",
  state: "",
  district: "",
  city: "",
  pincode: "",
  country: "India",
  latitude: "",
  longitude: "",

  // Pricing
  price: "",
  securityDeposit: "",
  maintenanceCharges: "",
};

const OwnerPropertyForm = () => {
  const { id } = useParams();
  const isEditMode = Boolean(id);
  const navigate = useNavigate();

  const imageInputRef = useRef(null);
  const videoInputRef = useRef(null);

  const [step, setStep] = useState(1);
  const [form, setForm] = useState(initialFormState);
  const [existingStatus, setExistingStatus] = useState("");
  const [loadingExisting, setLoadingExisting] = useState(isEditMode);

  // Unified ordered image items:
  // { id, kind: "existing" | "new", url, publicId?, file? }
  const [imageItems, setImageItems] = useState([]);
  // Unified video items:
  // { id, kind: "existing" | "new", url, publicId?, file?, name? }
  const [videoItems, setVideoItems] = useState([]);

  const [dragActive, setDragActive] = useState(false);
  const [geoLoading, setGeoLoading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Load property when editing
  useEffect(() => {
    if (!isEditMode) return;
    let active = true;

    const load = async () => {
      setLoadingExisting(true);
      setError("");
      try {
        const data = await getOwnerSingleProperty(id);
        if (!active) return;
        const prop = data.property;
        if (!prop) {
          setError("Property not found.");
          return;
        }
        const meta = getCategoryMeta(prop.propertySubtype || prop.propertyType);
        setExistingStatus(prop.status || "");

        const coords = prop.location?.coordinates;
        setForm({
          title: prop.title || "",
          propertyGroup: meta.group,
          propertySubtype: prop.propertySubtype || meta.value,
          listingType: prop.listingType || "sale",
          description: prop.description || "",
          area: prop.area != null ? String(prop.area) : "",
          areaUnit: prop.areaUnit || "sqft",
          bedrooms: prop.bedrooms != null ? String(prop.bedrooms) : "0",
          bathrooms: prop.bathrooms != null ? String(prop.bathrooms) : "0",
          balconies: prop.balconies != null ? String(prop.balconies) : "0",
          furnishing: prop.furnishing || "unfurnished",
          carpetArea: prop.details?.carpetArea != null ? String(prop.details.carpetArea) : "",
          floorNumber: prop.details?.floorNumber != null ? String(prop.details.floorNumber) : "",
          totalFloors: prop.details?.totalFloors != null ? String(prop.details.totalFloors) : "",
          parking: prop.details?.parking || "",
          plotFacing: prop.details?.plotFacing || "",
          roadWidth: prop.details?.roadWidth || "",
          cornerPlot: Boolean(prop.details?.cornerPlot),
          boundaryWall: Boolean(prop.details?.boundaryWall),
          landApprovalDetails: prop.details?.landApprovalDetails || "",
          washrooms: prop.details?.washrooms != null ? String(prop.details.washrooms) : "",
          suitableBusinessType: prop.details?.suitableBusinessType || "",
          amenities: Array.isArray(prop.amenities) ? prop.amenities : [],
          address: prop.address || "",
          state: prop.state || "",
          district: prop.district || "",
          city: prop.city || "",
          pincode: prop.pincode || "",
          country: prop.country || "India",
          longitude: Array.isArray(coords) && coords.length === 2 ? String(coords[0]) : "",
          latitude: Array.isArray(coords) && coords.length === 2 ? String(coords[1]) : "",
          price: prop.price != null ? String(prop.price) : "",
          securityDeposit:
            prop.pricing?.securityDeposit != null
              ? String(prop.pricing.securityDeposit)
              : "",
          maintenanceCharges:
            prop.pricing?.maintenanceCharges != null
              ? String(prop.pricing.maintenanceCharges)
              : "",
        });

        setImageItems(
          (prop.images || []).map((img, idx) => ({
            id: `existing-img-${img.publicId || idx}`,
            kind: "existing",
            url: img.url,
            publicId: img.publicId,
          }))
        );
        setVideoItems(
          (prop.videos || []).map((vid, idx) => ({
            id: `existing-vid-${vid.publicId || idx}`,
            kind: "existing",
            url: vid.url,
            publicId: vid.publicId,
            name: `Video ${idx + 1}`,
          }))
        );
      } catch (err) {
        if (!active) return;
        setError(
          err.response?.data?.message || "Unable to load this property for editing."
        );
      } finally {
        if (active) setLoadingExisting(false);
      }
    };

    load();
    return () => {
      active = false;
    };
  }, [id, isEditMode]);

  // Revoke object URLs on unmount
  const cleanupRef = useRef([]);
  useEffect(() => {
    const urls = cleanupRef.current;
    return () => {
      urls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, []);

  const groupCategories = useMemo(
    () => CATEGORIES_BY_GROUP[form.propertyGroup] || CATEGORIES_BY_GROUP.residential,
    [form.propertyGroup]
  );

  const setField = (key, value) => {
    setError("");
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleGroupChange = (groupId) => {
    const firstCat = CATEGORIES_BY_GROUP[groupId]?.[0]?.value || "Flat";
    setForm((prev) => ({
      ...prev,
      propertyGroup: groupId,
      propertySubtype: firstCat,
    }));
    setError("");
  };

  const toggleAmenity = (amenity) => {
    setForm((prev) => {
      const exists = prev.amenities.includes(amenity);
      return {
        ...prev,
        amenities: exists
          ? prev.amenities.filter((a) => a !== amenity)
          : [...prev.amenities, amenity],
      };
    });
  };

  // Media handling
  const addImageFiles = (fileList) => {
    setError("");
    const incoming = Array.from(fileList || []);
    if (incoming.length === 0) return;

    const remaining = MAX_IMAGES - imageItems.length;
    if (remaining <= 0) {
      setError(`Maximum ${MAX_IMAGES} images are allowed per property.`);
      return;
    }

    const accepted = [];
    for (const file of incoming.slice(0, remaining)) {
      if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
        setError("Only JPG, PNG, WEBP, and AVIF images are allowed.");
        continue;
      }
      if (file.size > MAX_IMAGE_BYTES) {
        setError(`"${file.name}" exceeds the 5 MB per-image limit.`);
        continue;
      }
      const objectUrl = URL.createObjectURL(file);
      cleanupRef.current.push(objectUrl);
      accepted.push({
        id: `new-img-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        kind: "new",
        url: objectUrl,
        file,
        name: file.name,
      });
    }

    if (incoming.length > remaining) {
      setError(`Only ${remaining} more image(s) can be added (max ${MAX_IMAGES}).`);
    }

    if (accepted.length > 0) {
      setImageItems((prev) => [...prev, ...accepted]);
    }
  };

  const addVideoFiles = (fileList) => {
    setError("");
    const incoming = Array.from(fileList || []);
    if (incoming.length === 0) return;

    const remaining = MAX_VIDEOS - videoItems.length;
    if (remaining <= 0) {
      setError(`Maximum ${MAX_VIDEOS} videos are allowed per property.`);
      return;
    }

    const accepted = [];
    for (const file of incoming.slice(0, remaining)) {
      if (!ALLOWED_VIDEO_TYPES.includes(file.type)) {
        setError("Only MP4, WEBM, and MOV video files are allowed.");
        continue;
      }
      if (file.size > MAX_VIDEO_BYTES) {
        setError(`"${file.name}" exceeds the 50 MB per-video limit.`);
        continue;
      }
      const objectUrl = URL.createObjectURL(file);
      cleanupRef.current.push(objectUrl);
      accepted.push({
        id: `new-vid-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        kind: "new",
        url: objectUrl,
        file,
        name: file.name,
      });
    }

    if (incoming.length > remaining) {
      setError(`Only ${remaining} more video(s) can be added (max ${MAX_VIDEOS}).`);
    }

    if (accepted.length > 0) {
      setVideoItems((prev) => [...prev, ...accepted]);
    }
  };

  const setAsCoverImage = (idx) => {
    if (idx <= 0) return;
    setImageItems((prev) => {
      const next = [...prev];
      const [item] = next.splice(idx, 1);
      next.unshift(item);
      return next;
    });
  };

  const moveImage = (idx, direction) => {
    const target = idx + direction;
    if (target < 0 || target >= imageItems.length) return;
    setImageItems((prev) => {
      const next = [...prev];
      const temp = next[idx];
      next[idx] = next[target];
      next[target] = temp;
      return next;
    });
  };

  const removeImage = (idx) => {
    setImageItems((prev) => prev.filter((_, i) => i !== idx));
  };

  const removeVideo = (idx) => {
    setVideoItems((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleUseCurrentLocation = () => {
    if (!navigator.geolocation) {
      setError("Geolocation is not supported in this browser.");
      return;
    }
    setGeoLoading(true);
    setError("");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setForm((prev) => ({
          ...prev,
          latitude: String(Number(pos.coords.latitude.toFixed(6))),
          longitude: String(Number(pos.coords.longitude.toFixed(6))),
        }));
        setGeoLoading(false);
      },
      () => {
        setError("Unable to retrieve location. You can leave coordinates blank or enter them manually.");
        setGeoLoading(false);
      },
      { timeout: 10000 }
    );
  };

  // Per-step validation
  const validateStep = (targetStep) => {
    if (targetStep === 1) {
      if (form.title.trim().length < 5 || form.title.trim().length > 150) {
        return "Property title must be between 5 and 150 characters.";
      }
      if (!form.propertySubtype) {
        return "Please select a property category.";
      }
      if (form.description.trim().length < 20 || form.description.trim().length > 3000) {
        return "Description must be between 20 and 3000 characters.";
      }
    }
    if (targetStep === 2) {
      const areaNum = Number(form.area);
      if (!Number.isFinite(areaNum) || areaNum <= 0) {
        return "Please enter a valid positive total area.";
      }
    }
    if (targetStep === 4) {
      if (!form.address.trim()) return "Full address is required.";
      if (!form.state.trim()) return "State is required.";
      if (!form.city.trim()) return "City is required.";
      if (!form.pincode.trim()) return "Pincode is required.";
      const priceNum = Number(form.price);
      if (!Number.isFinite(priceNum) || priceNum <= 0) {
        return form.listingType === "rent"
          ? "Please enter a valid monthly rent greater than 0."
          : "Please enter a valid sale price greater than 0.";
      }
      const hasLat = form.latitude.trim() !== "";
      const hasLng = form.longitude.trim() !== "";
      if (hasLat !== hasLng) {
        return "Please provide both latitude and longitude, or leave both blank.";
      }
      if (hasLat && hasLng) {
        const lat = Number(form.latitude);
        const lng = Number(form.longitude);
        if (!Number.isFinite(lat) || lat < -90 || lat > 90) {
          return "Latitude must be between -90 and 90.";
        }
        if (!Number.isFinite(lng) || lng < -180 || lng > 180) {
          return "Longitude must be between -180 and 180.";
        }
      }
    }
    return "";
  };

  const handleNext = () => {
    const msg = validateStep(step);
    if (msg) {
      setError(msg);
      return;
    }
    setError("");
    setStep((prev) => Math.min(5, prev + 1));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleBack = () => {
    setError("");
    setStep((prev) => Math.max(1, prev - 1));
  };

  const handleSubmit = async () => {
    for (const s of [1, 2, 4]) {
      const msg = validateStep(s);
      if (msg) {
        setStep(s);
        setError(msg);
        return;
      }
    }

    setSubmitting(true);
    setError("");
    setSuccess("");
    setUploadProgress(0);

    try {
      const fd = new FormData();
      const backendPropertyType = getBackendTypeForCategory(form.propertySubtype);

      fd.append("title", form.title.trim());
      fd.append("description", form.description.trim());
      fd.append("propertyType", backendPropertyType);
      fd.append("propertySubtype", form.propertySubtype);
      fd.append("listingType", form.listingType);
      fd.append("price", String(Number(form.price)));
      fd.append("area", String(Number(form.area)));
      fd.append("areaUnit", form.areaUnit);

      if (form.propertyGroup === "residential") {
        fd.append("bedrooms", String(Number(form.bedrooms) || 0));
        fd.append("bathrooms", String(Number(form.bathrooms) || 0));
        fd.append("balconies", String(Number(form.balconies) || 0));
        fd.append("furnishing", form.furnishing);
      } else {
        fd.append("bedrooms", "0");
        fd.append("bathrooms", "0");
        fd.append("balconies", "0");
        fd.append("furnishing", "unfurnished");
      }

      fd.append("amenities", JSON.stringify(form.amenities));

      const detailsPayload = {
        carpetArea: form.carpetArea ? Number(form.carpetArea) : null,
        floorNumber: form.floorNumber !== "" ? Number(form.floorNumber) : null,
        totalFloors: form.totalFloors !== "" ? Number(form.totalFloors) : null,
        parking: form.parking || "",
        plotFacing: form.plotFacing || "",
        roadWidth: form.roadWidth || "",
        cornerPlot: Boolean(form.cornerPlot),
        boundaryWall: Boolean(form.boundaryWall),
        landApprovalDetails: form.landApprovalDetails || "",
        commercialSubtype:
          form.propertyGroup === "commercial" ? form.propertySubtype : "",
        washrooms: form.washrooms !== "" ? Number(form.washrooms) : null,
        suitableBusinessType: form.suitableBusinessType || "",
      };
      fd.append("details", JSON.stringify(detailsPayload));

      const pricingPayload = {
        securityDeposit:
          form.listingType === "rent" && form.securityDeposit
            ? Number(form.securityDeposit)
            : null,
        maintenanceCharges:
          form.listingType === "rent" && form.maintenanceCharges
            ? Number(form.maintenanceCharges)
            : null,
      };
      fd.append("pricing", JSON.stringify(pricingPayload));

      fd.append("address", form.address.trim());
      fd.append("state", form.state.trim());
      fd.append("district", form.district.trim());
      fd.append("city", form.city.trim());
      fd.append("pincode", form.pincode.trim());
      fd.append("country", form.country.trim() || "India");

      // Only send coordinates if user actually provided real ones
      if (form.latitude.trim() !== "" && form.longitude.trim() !== "") {
        fd.append(
          "location",
          JSON.stringify({
            type: "Point",
            coordinates: [Number(form.longitude), Number(form.latitude)],
          })
        );
      } else if (isEditMode) {
        fd.append("location", JSON.stringify({ coordinates: [] }));
      }

      // Preserve exact cover image order across existing + newly added images
      const existingImgs = imageItems
        .filter((i) => i.kind === "existing")
        .map((i) => ({ url: i.url, publicId: i.publicId }));
      const newImgs = imageItems.filter((i) => i.kind === "new");

      if (isEditMode) {
        fd.append("existingImages", JSON.stringify(existingImgs));
        const existingVids = videoItems
          .filter((v) => v.kind === "existing")
          .map((v) => ({ url: v.url, publicId: v.publicId }));
        fd.append("existingVideos", JSON.stringify(existingVids));
      }

      // Determine cover image index inside combined array
      const coverItem = imageItems[0];
      if (coverItem) {
        if (coverItem.kind === "new") {
          const newIdx = newImgs.findIndex((x) => x.id === coverItem.id);
          const combinedIdx = (isEditMode ? existingImgs.length : 0) + Math.max(0, newIdx);
          fd.append("coverImageIndex", String(combinedIdx));
        } else {
          fd.append("coverImageIndex", "0");
        }
      }

      newImgs.forEach((img) => {
        fd.append("images", img.file);
      });

      videoItems
        .filter((v) => v.kind === "new")
        .forEach((vid) => {
          fd.append("videos", vid.file);
        });

      const onProgress = (evt) => {
        if (evt.total) {
          setUploadProgress(Math.round((evt.loaded * 100) / evt.total));
        }
      };

      if (isEditMode) {
        await updateProperty(id, fd, onProgress);
        setSuccess("Property updated successfully. Any edits to approved listings are sent back for Admin review.");
      } else {
        await createProperty(fd, onProgress);
        setSuccess("Property submitted successfully for Admin approval!");
      }

      setTimeout(() => {
        navigate("/owner/properties");
      }, 1200);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.response?.data?.errors?.[0]?.msg ||
          "Failed to submit property. Please verify your fields and media."
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (loadingExisting) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-12">
        <div className="h-96 animate-pulse rounded-2xl bg-[#F7F5F0]" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E9E5DE] pb-5">
        <div>
          <Link
            to="/owner/properties"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#B59A70] hover:underline"
          >
            <ArrowLeft size={14} />
            Back to My Properties
          </Link>
          <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-[#252525]">
            {isEditMode ? "Edit Property Listing" : "Add New Property"}
          </h1>
          <p className="mt-1 text-sm text-[#777777]">
            Complete all 5 steps. Listings are submitted strictly as{" "}
            <strong className="text-[#252525]">Pending Admin Approval</strong>.
          </p>
        </div>
      </div>

      {/* Stepper */}
      <div className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-5">
        {STEPS.map((s) => {
          const active = step === s.id;
          const completed = step > s.id;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => {
                if (s.id < step) {
                  setError("");
                  setStep(s.id);
                }
              }}
              className={`flex items-center gap-2.5 rounded-xl border p-3 text-left transition ${
                active
                  ? "border-[#B59A70] bg-[#F7F5F0] shadow-2xs"
                  : completed
                    ? "border-[#E9E5DE] bg-[#FFFFFF] hover:border-[#B59A70]"
                    : "border-[#E9E5DE] bg-[#FFFFFF] opacity-70"
              }`}
            >
              <span
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                  active
                    ? "bg-[#252525] text-white"
                    : completed
                      ? "bg-[#B59A70] text-white"
                      : "bg-[#F2EEE6] text-[#777777]"
                }`}
              >
                {completed ? <Check size={14} /> : s.id}
              </span>
              <span className="min-w-0">
                <span className="block truncate text-xs font-semibold text-[#252525]">
                  {s.title}
                </span>
                <span className="hidden truncate text-[10px] text-[#777777] sm:block">
                  {s.subtitle}
                </span>
              </span>
            </button>
          );
        })}
      </div>

      {/* Alerts */}
      {error && (
        <div className="mt-5 flex items-center gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          <AlertCircle size={16} className="shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {success && (
        <div className="mt-5 flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <CheckCircle2 size={16} className="shrink-0" />
          <span>{success}</span>
        </div>
      )}

      {/* Card Body */}
      <div className="mt-6 rounded-2xl border border-[#E9E5DE] bg-[#FFFFFF] p-6 sm:p-8">
        {/* STEP 1 – BASIC INFORMATION */}
        {step === 1 && (
          <div className="space-y-6">
            <div>
              <h2 className="font-display text-xl font-bold text-[#252525]">
                Basic Information
              </h2>
              <p className="text-xs text-[#777777]">
                Choose the property category, listing type, title, and description.
              </p>
            </div>

            {/* Listing Type */}
            <div>
              <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-[#777777]">
                Listing Type *
              </label>
              <div className="grid grid-cols-2 gap-3 max-w-sm">
                {[
                  { value: "sale", label: "Sell Property" },
                  { value: "rent", label: "Rent Property" },
                ].map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setField("listingType", opt.value)}
                    className={`rounded-xl border px-4 py-3 text-sm font-semibold transition ${
                      form.listingType === opt.value
                        ? "border-[#252525] bg-[#252525] text-white"
                        : "border-[#E9E5DE] bg-[#F7F5F0] text-[#252525] hover:border-[#B59A70]"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Group Selector */}
            <div>
              <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-[#777777]">
                Property Group *
              </label>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                {PROPERTY_GROUPS.map((grp) => (
                  <button
                    key={grp.id}
                    type="button"
                    onClick={() => handleGroupChange(grp.id)}
                    className={`rounded-xl border p-4 text-left transition ${
                      form.propertyGroup === grp.id
                        ? "border-[#B59A70] bg-[#F7F5F0]"
                        : "border-[#E9E5DE] bg-[#FFFFFF] hover:border-[#B59A70]"
                    }`}
                  >
                    <p className="text-sm font-bold text-[#252525]">{grp.label}</p>
                    <p className="mt-1 text-[11px] text-[#777777]">{grp.description}</p>
                  </button>
                ))}
              </div>
            </div>

            {/* Subtype Chips */}
            <div>
              <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-[#777777]">
                Property Category / Subtype *
              </label>
              <div className="flex flex-wrap gap-2">
                {groupCategories.map((cat) => (
                  <button
                    key={cat.value}
                    type="button"
                    onClick={() => setField("propertySubtype", cat.value)}
                    className={`rounded-lg border px-3.5 py-2 text-xs font-semibold transition ${
                      form.propertySubtype === cat.value
                        ? "border-[#B59A70] bg-[#B59A70] text-white"
                        : "border-[#E9E5DE] bg-[#FFFFFF] text-[#252525] hover:border-[#B59A70]"
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Title */}
            <div>
              <label
                htmlFor="prop-title"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#777777]"
              >
                Property Title *
              </label>
              <input
                id="prop-title"
                type="text"
                maxLength={150}
                value={form.title}
                onChange={(e) => setField("title", e.target.value)}
                placeholder="e.g., Spacious 3 BHK Luxury Apartment in Sector 75"
                className="w-full rounded-xl border border-[#E9E5DE] px-4 py-3 text-sm text-[#252525] focus:border-[#B59A70] focus:outline-none"
              />
              <p className="mt-1 text-right text-[11px] text-[#777777]">
                {form.title.length}/150 characters
              </p>
            </div>

            {/* Description */}
            <div>
              <label
                htmlFor="prop-desc"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#777777]"
              >
                Property Description *
              </label>
              <textarea
                id="prop-desc"
                rows={5}
                maxLength={3000}
                value={form.description}
                onChange={(e) => setField("description", e.target.value)}
                placeholder="Describe highlights, natural light, connectivity, nearby schools/metro, and condition (minimum 20 characters)..."
                className="w-full rounded-xl border border-[#E9E5DE] px-4 py-3 text-sm text-[#252525] focus:border-[#B59A70] focus:outline-none"
              />
              <p className="mt-1 text-right text-[11px] text-[#777777]">
                {form.description.length}/3000 characters
              </p>
            </div>
          </div>
        )}

        {/* STEP 2 – DYNAMIC PROPERTY DETAILS */}
        {step === 2 && (
          <div className="space-y-6">
            <div>
              <h2 className="font-display text-xl font-bold text-[#252525]">
                Property Details — {form.propertySubtype}
              </h2>
              <p className="text-xs text-[#777777]">
                Fields are tailored dynamically for {form.propertyGroup === "plot" ? "Plot / Land" : form.propertyGroup === "commercial" ? "Commercial" : "Residential"} listings.
              </p>
            </div>

            {/* Total Area + Unit (shared) */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label
                  htmlFor="prop-area"
                  className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#777777]"
                >
                  {form.propertyGroup === "plot" ? "Plot Area *" : "Built-up / Total Area *"}
                </label>
                <input
                  id="prop-area"
                  type="number"
                  min="1"
                  value={form.area}
                  onChange={(e) => setField("area", e.target.value)}
                  placeholder="e.g., 1500"
                  className="w-full rounded-xl border border-[#E9E5DE] px-4 py-2.5 text-sm text-[#252525] focus:border-[#B59A70] focus:outline-none"
                />
              </div>
              <div>
                <label
                  htmlFor="prop-area-unit"
                  className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#777777]"
                >
                  Area Unit
                </label>
                <select
                  id="prop-area-unit"
                  value={form.areaUnit}
                  onChange={(e) => setField("areaUnit", e.target.value)}
                  className="w-full rounded-xl border border-[#E9E5DE] bg-[#FFFFFF] px-4 py-2.5 text-sm text-[#252525] focus:border-[#B59A70] focus:outline-none"
                >
                  {AREA_UNITS.map((u) => (
                    <option key={u.value} value={u.value}>
                      {u.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* RESIDENTIAL FIELDS */}
            {form.propertyGroup === "residential" && (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#777777]">
                    Bedrooms
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={form.bedrooms}
                    onChange={(e) => setField("bedrooms", e.target.value)}
                    className="w-full rounded-xl border border-[#E9E5DE] px-4 py-2.5 text-sm focus:border-[#B59A70] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#777777]">
                    Bathrooms
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={form.bathrooms}
                    onChange={(e) => setField("bathrooms", e.target.value)}
                    className="w-full rounded-xl border border-[#E9E5DE] px-4 py-2.5 text-sm focus:border-[#B59A70] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#777777]">
                    Balconies
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={form.balconies}
                    onChange={(e) => setField("balconies", e.target.value)}
                    className="w-full rounded-xl border border-[#E9E5DE] px-4 py-2.5 text-sm focus:border-[#B59A70] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#777777]">
                    Carpet Area (Optional)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={form.carpetArea}
                    onChange={(e) => setField("carpetArea", e.target.value)}
                    placeholder="e.g., 1250"
                    className="w-full rounded-xl border border-[#E9E5DE] px-4 py-2.5 text-sm focus:border-[#B59A70] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#777777]">
                    Furnishing Status
                  </label>
                  <select
                    value={form.furnishing}
                    onChange={(e) => setField("furnishing", e.target.value)}
                    className="w-full rounded-xl border border-[#E9E5DE] bg-[#FFFFFF] px-4 py-2.5 text-sm focus:border-[#B59A70] focus:outline-none"
                  >
                    {FURNISHING_TYPES.map((f) => (
                      <option key={f.value} value={f.value}>
                        {f.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#777777]">
                    Parking
                  </label>
                  <select
                    value={form.parking}
                    onChange={(e) => setField("parking", e.target.value)}
                    className="w-full rounded-xl border border-[#E9E5DE] bg-[#FFFFFF] px-4 py-2.5 text-sm focus:border-[#B59A70] focus:outline-none"
                  >
                    <option value="">Select Parking</option>
                    {PARKING_OPTIONS.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#777777]">
                    Floor Number
                  </label>
                  <input
                    type="number"
                    value={form.floorNumber}
                    onChange={(e) => setField("floorNumber", e.target.value)}
                    placeholder="e.g., 5"
                    className="w-full rounded-xl border border-[#E9E5DE] px-4 py-2.5 text-sm focus:border-[#B59A70] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#777777]">
                    Total Floors
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={form.totalFloors}
                    onChange={(e) => setField("totalFloors", e.target.value)}
                    placeholder="e.g., 18"
                    className="w-full rounded-xl border border-[#E9E5DE] px-4 py-2.5 text-sm focus:border-[#B59A70] focus:outline-none"
                  />
                </div>
              </div>
            )}

            {/* PLOT / LAND FIELDS */}
            {form.propertyGroup === "plot" && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#777777]">
                      Plot Facing
                    </label>
                    <select
                      value={form.plotFacing}
                      onChange={(e) => setField("plotFacing", e.target.value)}
                      className="w-full rounded-xl border border-[#E9E5DE] bg-[#FFFFFF] px-4 py-2.5 text-sm focus:border-[#B59A70] focus:outline-none"
                    >
                      <option value="">Select Facing</option>
                      {PLOT_FACING_OPTIONS.map((f) => (
                        <option key={f} value={f}>
                          {f}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#777777]">
                      Road Width
                    </label>
                    <input
                      type="text"
                      value={form.roadWidth}
                      onChange={(e) => setField("roadWidth", e.target.value)}
                      placeholder="e.g., 30 ft wide road"
                      className="w-full rounded-xl border border-[#E9E5DE] px-4 py-2.5 text-sm focus:border-[#B59A70] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap gap-6 pt-1">
                  <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-[#252525]">
                    <input
                      type="checkbox"
                      checked={form.cornerPlot}
                      onChange={(e) => setField("cornerPlot", e.target.checked)}
                      className="h-4 w-4 accent-[#B59A70]"
                    />
                    Corner Plot
                  </label>
                  <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-[#252525]">
                    <input
                      type="checkbox"
                      checked={form.boundaryWall}
                      onChange={(e) => setField("boundaryWall", e.target.checked)}
                      className="h-4 w-4 accent-[#B59A70]"
                    />
                    Boundary Wall Constructed
                  </label>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#777777]">
                    Land Approval Details (Optional)
                  </label>
                  <textarea
                    rows={3}
                    maxLength={500}
                    value={form.landApprovalDetails}
                    onChange={(e) => setField("landApprovalDetails", e.target.value)}
                    placeholder="e.g., Authority approved, clear freehold title, RERA registration details if any..."
                    className="w-full rounded-xl border border-[#E9E5DE] px-4 py-2.5 text-sm focus:border-[#B59A70] focus:outline-none"
                  />
                </div>
              </div>
            )}

            {/* COMMERCIAL FIELDS */}
            {form.propertyGroup === "commercial" && (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#777777]">
                    Carpet Area (Optional)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={form.carpetArea}
                    onChange={(e) => setField("carpetArea", e.target.value)}
                    className="w-full rounded-xl border border-[#E9E5DE] px-4 py-2.5 text-sm focus:border-[#B59A70] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#777777]">
                    Floor Number
                  </label>
                  <input
                    type="number"
                    value={form.floorNumber}
                    onChange={(e) => setField("floorNumber", e.target.value)}
                    className="w-full rounded-xl border border-[#E9E5DE] px-4 py-2.5 text-sm focus:border-[#B59A70] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#777777]">
                    Total Floors
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={form.totalFloors}
                    onChange={(e) => setField("totalFloors", e.target.value)}
                    className="w-full rounded-xl border border-[#E9E5DE] px-4 py-2.5 text-sm focus:border-[#B59A70] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#777777]">
                    Washrooms
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={form.washrooms}
                    onChange={(e) => setField("washrooms", e.target.value)}
                    className="w-full rounded-xl border border-[#E9E5DE] px-4 py-2.5 text-sm focus:border-[#B59A70] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#777777]">
                    Parking
                  </label>
                  <select
                    value={form.parking}
                    onChange={(e) => setField("parking", e.target.value)}
                    className="w-full rounded-xl border border-[#E9E5DE] bg-[#FFFFFF] px-4 py-2.5 text-sm focus:border-[#B59A70] focus:outline-none"
                  >
                    <option value="">Select Parking</option>
                    {PARKING_OPTIONS.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#777777]">
                    Suitable Business Type
                  </label>
                  <input
                    type="text"
                    value={form.suitableBusinessType}
                    onChange={(e) => setField("suitableBusinessType", e.target.value)}
                    placeholder="e.g., IT Office, Retail, Clinic"
                    className="w-full rounded-xl border border-[#E9E5DE] px-4 py-2.5 text-sm focus:border-[#B59A70] focus:outline-none"
                  />
                </div>
              </div>
            )}

            {/* Amenities (Residential + Commercial) */}
            {form.propertyGroup !== "plot" && (
              <div>
                <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-[#777777]">
                  Amenities
                </label>
                <div className="flex flex-wrap gap-2">
                  {OWNER_AMENITIES.map((amenity) => {
                    const selected = form.amenities.includes(amenity);
                    return (
                      <button
                        key={amenity}
                        type="button"
                        onClick={() => toggleAmenity(amenity)}
                        className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition ${
                          selected
                            ? "border-[#B59A70] bg-[#B59A70] text-white"
                            : "border-[#E9E5DE] bg-[#F7F5F0] text-[#252525] hover:border-[#B59A70]"
                        }`}
                      >
                        {amenity}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* STEP 3 – MEDIA GALLERY */}
        {step === 3 && (
          <div className="space-y-6">
            <div>
              <h2 className="font-display text-xl font-bold text-[#252525]">
                Media Gallery
              </h2>
              <p className="text-xs text-[#777777]">
                Upload up to <strong>20 photos</strong> (5 MB max each) and up to <strong>2 videos</strong> (50 MB max each).
              </p>
            </div>

            {/* Soft recommendation */}
            {imageItems.length < 5 && (
              <div className="flex items-center gap-2 rounded-xl border border-[#E9E5DE] bg-[#F7F5F0] px-4 py-2.5 text-xs text-[#777777]">
                <Info size={14} className="shrink-0 text-[#B59A70]" />
                <span>
                  Recommendation: listings with <strong>5 or more quality photos</strong> get better buyer engagement (currently {imageItems.length}).
                </span>
              </div>
            )}

            {/* Drag & Drop Photo Zone */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragActive(false);
                addImageFiles(e.dataTransfer.files);
              }}
              className={`flex flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-10 text-center transition ${
                dragActive
                  ? "border-[#B59A70] bg-[#F2EEE6]"
                  : "border-[#E9E5DE] bg-[#F7F5F0]/60"
              }`}
            >
              <UploadCloud size={32} className="text-[#B59A70]" />
              <p className="mt-3 text-sm font-semibold text-[#252525]">
                Drag &amp; drop property photos here
              </p>
              <p className="mt-1 text-xs text-[#777777]">
                JPG, PNG, WEBP, AVIF · Max 5 MB per photo · {imageItems.length}/{MAX_IMAGES} added
              </p>
              <button
                type="button"
                onClick={() => imageInputRef.current?.click()}
                disabled={imageItems.length >= MAX_IMAGES}
                className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[#252525] px-4 py-2 text-xs font-semibold text-white hover:bg-[#B59A70] disabled:opacity-40"
              >
                <ImageIcon size={14} />
                Select Photos
              </button>
              <input
                ref={imageInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/avif"
                multiple
                className="hidden"
                onChange={(e) => {
                  addImageFiles(e.target.files);
                  e.target.value = "";
                }}
              />
            </div>

            {/* Image Preview Grid */}
            {imageItems.length > 0 && (
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
                {imageItems.map((img, idx) => (
                  <div
                    key={img.id}
                    className={`group relative overflow-hidden rounded-xl border bg-[#F7F5F0] ${
                      idx === 0 ? "border-[#B59A70] ring-2 ring-[#B59A70]/30" : "border-[#E9E5DE]"
                    }`}
                  >
                    <img
                      src={img.url}
                      alt={`Property preview ${idx + 1}`}
                      className="h-36 w-full object-cover"
                    />
                    {idx === 0 && (
                      <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-[#B59A70] px-2 py-0.5 text-[10px] font-bold text-white">
                        <Star size={10} className="fill-current" />
                        Cover
                      </span>
                    )}

                    <div className="flex items-center justify-between gap-1 border-t border-[#E9E5DE] bg-[#FFFFFF] p-1.5">
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => moveImage(idx, -1)}
                          disabled={idx === 0}
                          aria-label="Move image left"
                          className="rounded p-1 text-[#777777] hover:bg-[#F7F5F0] disabled:opacity-30"
                        >
                          <ChevronLeft size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveImage(idx, 1)}
                          disabled={idx === imageItems.length - 1}
                          aria-label="Move image right"
                          className="rounded p-1 text-[#777777] hover:bg-[#F7F5F0] disabled:opacity-30"
                        >
                          <ChevronRight size={13} />
                        </button>
                      </div>

                      <div className="flex items-center gap-1">
                        {idx !== 0 && (
                          <button
                            type="button"
                            onClick={() => setAsCoverImage(idx)}
                            title="Set as Cover Photo"
                            className="rounded px-1.5 py-0.5 text-[10px] font-semibold text-[#B59A70] hover:bg-[#F7F5F0]"
                          >
                            Cover
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => removeImage(idx)}
                          aria-label="Remove image"
                          className="rounded p-1 text-rose-600 hover:bg-rose-50"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Video Upload Section */}
            <div className="border-t border-[#E9E5DE] pt-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-[#252525]">
                    Property Videos (Optional)
                  </h3>
                  <p className="text-xs text-[#777777]">
                    MP4, WEBM, MOV · Max 50 MB each · {videoItems.length}/{MAX_VIDEOS} added
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => videoInputRef.current?.click()}
                  disabled={videoItems.length >= MAX_VIDEOS}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#E9E5DE] bg-[#F7F5F0] px-3.5 py-2 text-xs font-semibold text-[#252525] hover:border-[#B59A70] disabled:opacity-40"
                >
                  <Video size={14} className="text-[#B59A70]" />
                  Add Video
                </button>
                <input
                  ref={videoInputRef}
                  type="file"
                  accept="video/mp4,video/webm,video/quicktime"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    addVideoFiles(e.target.files);
                    e.target.value = "";
                  }}
                />
              </div>

              {videoItems.length > 0 && (
                <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {videoItems.map((vid, idx) => (
                    <div
                      key={vid.id}
                      className="overflow-hidden rounded-xl border border-[#E9E5DE] bg-[#F7F5F0]"
                    >
                      <video
                        src={vid.url}
                        controls
                        className="h-44 w-full bg-black object-contain"
                      />
                      <div className="flex items-center justify-between px-3 py-2 text-xs">
                        <span className="truncate font-medium text-[#252525]">
                          {vid.name || `Video ${idx + 1}`}
                        </span>
                        <button
                          type="button"
                          onClick={() => removeVideo(idx)}
                          className="inline-flex items-center gap-1 text-rose-600 hover:underline"
                        >
                          <Trash2 size={13} /> Remove
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* STEP 4 – LOCATION & PRICING */}
        {step === 4 && (
          <div className="space-y-6">
            <div>
              <h2 className="font-display text-xl font-bold text-[#252525]">
                Location &amp; Pricing
              </h2>
              <p className="text-xs text-[#777777]">
                Enter the complete property address and transparent {form.listingType === "rent" ? "rental" : "sale"} pricing.
              </p>
            </div>

            {/* Address */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#777777]">
                  Full Address *
                </label>
                <input
                  type="text"
                  value={form.address}
                  onChange={(e) => setField("address", e.target.value)}
                  placeholder="House/Flat No., Street, Sector / Locality"
                  className="w-full rounded-xl border border-[#E9E5DE] px-4 py-2.5 text-sm focus:border-[#B59A70] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#777777]">
                  State / UT *
                </label>
                <select
                  value={form.state}
                  onChange={(e) => {
                    const nextState = e.target.value;
                    const validDistricts = getDistrictsForState(nextState);
                    setError("");
                    setForm((prev) => ({
                      ...prev,
                      state: nextState,
                      district: validDistricts.some(
                        (d) => d.toLowerCase() === prev.district.toLowerCase()
                      )
                        ? prev.district
                        : "",
                    }));
                  }}
                  className="w-full rounded-xl border border-[#E9E5DE] bg-[#FFFFFF] px-4 py-2.5 text-sm text-[#252525] focus:border-[#B59A70] focus:outline-none"
                >
                  <option value="">Select State / UT</option>
                  {INDIAN_STATES_AND_UTS.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#777777]">
                  District
                </label>
                <select
                  value={form.district}
                  disabled={!form.state}
                  onChange={(e) => setField("district", e.target.value)}
                  className="w-full rounded-xl border border-[#E9E5DE] bg-[#FFFFFF] px-4 py-2.5 text-sm text-[#252525] focus:border-[#B59A70] focus:outline-none disabled:cursor-not-allowed disabled:bg-[#F7F5F0] disabled:text-[#777777]"
                >
                  <option value="">
                    {form.state ? `Select District in ${form.state}` : "Select State First"}
                  </option>
                  {getDistrictsForState(form.state).map((dist) => (
                    <option key={dist} value={dist}>
                      {dist}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#777777]">
                  City *
                </label>
                <input
                  type="text"
                  value={form.city}
                  onChange={(e) => setField("city", e.target.value)}
                  placeholder="e.g., Noida"
                  className="w-full rounded-xl border border-[#E9E5DE] px-4 py-2.5 text-sm focus:border-[#B59A70] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#777777]">
                  Pincode *
                </label>
                <input
                  type="text"
                  value={form.pincode}
                  onChange={(e) => setField("pincode", e.target.value)}
                  placeholder="e.g., 201301"
                  className="w-full rounded-xl border border-[#E9E5DE] px-4 py-2.5 text-sm focus:border-[#B59A70] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#777777]">
                  Country
                </label>
                <input
                  type="text"
                  value={form.country}
                  onChange={(e) => setField("country", e.target.value)}
                  className="w-full rounded-xl border border-[#E9E5DE] px-4 py-2.5 text-sm focus:border-[#B59A70] focus:outline-none"
                />
              </div>
            </div>

            {/* Optional Coordinates */}
            <div className="rounded-xl border border-[#E9E5DE] bg-[#F7F5F0] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <MapPin size={15} className="text-[#B59A70]" />
                  <span className="text-xs font-bold uppercase tracking-wider text-[#252525]">
                    Map Coordinates (Optional)
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleUseCurrentLocation}
                  disabled={geoLoading}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#E9E5DE] bg-[#FFFFFF] px-3 py-1.5 text-xs font-semibold text-[#252525] hover:border-[#B59A70] disabled:opacity-50"
                >
                  <LocateFixed size={13} className="text-[#B59A70]" />
                  {geoLoading ? "Detecting..." : "Use My Current Location"}
                </button>
              </div>
              <p className="mt-1 text-[11px] text-[#777777]">
                PropNexa never stores fake coordinates. Leave blank if you prefer not to share exact map pin coordinates.
              </p>
              <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <input
                  type="text"
                  value={form.latitude}
                  onChange={(e) => setField("latitude", e.target.value)}
                  placeholder="Latitude (e.g., 28.5355)"
                  className="rounded-lg border border-[#E9E5DE] bg-[#FFFFFF] px-3.5 py-2 text-sm focus:border-[#B59A70] focus:outline-none"
                />
                <input
                  type="text"
                  value={form.longitude}
                  onChange={(e) => setField("longitude", e.target.value)}
                  placeholder="Longitude (e.g., 77.3910)"
                  className="rounded-lg border border-[#E9E5DE] bg-[#FFFFFF] px-3.5 py-2 text-sm focus:border-[#B59A70] focus:outline-none"
                />
              </div>
            </div>

            {/* Pricing */}
            <div className="border-t border-[#E9E5DE] pt-6">
              <h3 className="text-sm font-bold text-[#252525]">
                {form.listingType === "rent" ? "Rental Pricing" : "Sale Pricing"}
              </h3>
              <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#777777]">
                    {form.listingType === "rent" ? "Monthly Rent (₹) *" : "Sale Price (₹) *"}
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={form.price}
                    onChange={(e) => setField("price", e.target.value)}
                    placeholder={form.listingType === "rent" ? "e.g., 25000" : "e.g., 6500000"}
                    className="w-full rounded-xl border border-[#E9E5DE] px-4 py-2.5 text-sm focus:border-[#B59A70] focus:outline-none"
                  />
                </div>

                {form.listingType === "rent" && (
                  <>
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#777777]">
                        Security Deposit (₹)
                      </label>
                      <input
                        type="number"
                        min="0"
                        value={form.securityDeposit}
                        onChange={(e) => setField("securityDeposit", e.target.value)}
                        placeholder="e.g., 50000"
                        className="w-full rounded-xl border border-[#E9E5DE] px-4 py-2.5 text-sm focus:border-[#B59A70] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#777777]">
                        Maintenance Charges (₹/mo)
                      </label>
                      <input
                        type="number"
                        min="0"
                        value={form.maintenanceCharges}
                        onChange={(e) => setField("maintenanceCharges", e.target.value)}
                        placeholder="e.g., 3500"
                        className="w-full rounded-xl border border-[#E9E5DE] px-4 py-2.5 text-sm focus:border-[#B59A70] focus:outline-none"
                      />
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        )}

        {/* STEP 5 – REVIEW & SUBMIT */}
        {step === 5 && (
          <div className="space-y-6">
            <div>
              <h2 className="font-display text-xl font-bold text-[#252525]">
                Review &amp; Submit for Admin Approval
              </h2>
              <p className="text-xs text-[#777777]">
                Verify every detail below before sending your listing to PropNexa Admin review.
              </p>
            </div>

            <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
              <ShieldCheck size={16} className="mt-0.5 shrink-0" />
              <span>
                {isEditMode && existingStatus === "approved"
                  ? "This listing is currently approved. Saving changes will move it back to Pending Review until an Admin re-approves it."
                  : "All new properties are saved with status Pending Review. Listings appear publicly to Buyers only after Admin approval."}
              </span>
            </div>

            {/* Summary Sections */}
            <div className="space-y-4">
              <div className="rounded-xl border border-[#E9E5DE] bg-[#F7F5F0]/60 p-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#B59A70]">
                    1. Basic Information
                  </h3>
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#252525] hover:text-[#B59A70]"
                  >
                    <Edit3 size={12} /> Edit
                  </button>
                </div>
                <p className="mt-2 font-display text-lg font-bold text-[#252525]">
                  {form.title}
                </p>
                <p className="mt-0.5 text-xs text-[#777777]">
                  {form.propertySubtype} · For {form.listingType === "rent" ? "Rent" : "Sale"}
                </p>
                <p className="mt-2 whitespace-pre-line text-sm text-[#252525]/90">
                  {form.description}
                </p>
              </div>

              <div className="rounded-xl border border-[#E9E5DE] bg-[#F7F5F0]/60 p-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#B59A70]">
                    2. Property Details
                  </h3>
                  <button
                    type="button"
                    onClick={() => setStep(2)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#252525] hover:text-[#B59A70]"
                  >
                    <Edit3 size={12} /> Edit
                  </button>
                </div>
                <div className="mt-2 flex flex-wrap gap-x-6 gap-y-1.5 text-sm text-[#252525]">
                  <span>Area: <strong>{form.area} {form.areaUnit}</strong></span>
                  {form.propertyGroup === "residential" && (
                    <>
                      <span>Bedrooms: <strong>{form.bedrooms}</strong></span>
                      <span>Bathrooms: <strong>{form.bathrooms}</strong></span>
                      <span>Furnishing: <strong className="capitalize">{form.furnishing}</strong></span>
                    </>
                  )}
                  {form.propertyGroup === "plot" && (
                    <>
                      {form.plotFacing && <span>Facing: <strong>{form.plotFacing}</strong></span>}
                      {form.roadWidth && <span>Road: <strong>{form.roadWidth}</strong></span>}
                      <span>Corner Plot: <strong>{form.cornerPlot ? "Yes" : "No"}</strong></span>
                      <span>Boundary Wall: <strong>{form.boundaryWall ? "Yes" : "No"}</strong></span>
                    </>
                  )}
                  {form.propertyGroup === "commercial" && (
                    <>
                      {form.washrooms !== "" && <span>Washrooms: <strong>{form.washrooms}</strong></span>}
                      {form.suitableBusinessType && <span>Suitable For: <strong>{form.suitableBusinessType}</strong></span>}
                    </>
                  )}
                </div>
                {form.amenities.length > 0 && (
                  <p className="mt-2 text-xs text-[#777777]">
                    Amenities: {form.amenities.join(", ")}
                  </p>
                )}
              </div>

              <div className="rounded-xl border border-[#E9E5DE] bg-[#F7F5F0]/60 p-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#B59A70]">
                    3. Media Gallery
                  </h3>
                  <button
                    type="button"
                    onClick={() => setStep(3)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#252525] hover:text-[#B59A70]"
                  >
                    <Edit3 size={12} /> Edit
                  </button>
                </div>
                <p className="mt-2 text-sm text-[#252525]">
                  <strong>{imageItems.length}</strong> photo(s) · <strong>{videoItems.length}</strong> video(s)
                </p>
                {imageItems.length > 0 && (
                  <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
                    {imageItems.slice(0, 6).map((img, i) => (
                      <img
                        key={img.id}
                        src={img.url}
                        alt={`Review thumbnail ${i + 1}`}
                        className="h-16 w-20 shrink-0 rounded-lg border border-[#E9E5DE] object-cover"
                      />
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-xl border border-[#E9E5DE] bg-[#F7F5F0]/60 p-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#B59A70]">
                    4. Location &amp; Pricing
                  </h3>
                  <button
                    type="button"
                    onClick={() => setStep(4)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#252525] hover:text-[#B59A70]"
                  >
                    <Edit3 size={12} /> Edit
                  </button>
                </div>
                <p className="mt-2 font-display text-2xl font-bold text-[#252525]">
                  {formatPrice(form.price, form.listingType)}
                </p>
                {form.listingType === "rent" && (form.securityDeposit || form.maintenanceCharges) && (
                  <p className="mt-0.5 text-xs text-[#777777]">
                    {form.securityDeposit && `Deposit: ₹${Number(form.securityDeposit).toLocaleString("en-IN")}`}
                    {form.securityDeposit && form.maintenanceCharges && " · "}
                    {form.maintenanceCharges && `Maintenance: ₹${Number(form.maintenanceCharges).toLocaleString("en-IN")}/mo`}
                  </p>
                )}
                <p className="mt-2 text-sm text-[#252525]">
                  {[form.address, form.district, form.city, form.state, form.pincode, form.country]
                    .filter(Boolean)
                    .join(", ")}
                </p>
                <p className="mt-1 text-xs text-[#777777]">
                  Coordinates:{" "}
                  {form.latitude && form.longitude
                    ? `${form.latitude}, ${form.longitude}`
                    : "Not provided (optional)"}
                </p>
              </div>
            </div>

            {submitting && (
              <div className="rounded-xl border border-[#E9E5DE] bg-[#F7F5F0] p-4">
                <div className="flex items-center justify-between text-xs font-semibold text-[#252525]">
                  <span>Uploading media &amp; saving listing...</span>
                  <span>{uploadProgress}%</span>
                </div>
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#E9E5DE]">
                  <div
                    className="h-full bg-[#B59A70] transition-all duration-200"
                    style={{ width: `${uploadProgress}%` }}
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {/* Navigation Footer */}
        <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-[#E9E5DE] pt-6">
          <button
            type="button"
            onClick={handleBack}
            disabled={step === 1 || submitting}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E9E5DE] bg-[#FFFFFF] px-5 py-2.5 text-sm font-semibold text-[#252525] transition hover:border-[#B59A70] disabled:opacity-40"
          >
            <ArrowLeft size={16} />
            Back
          </button>

          {step < 5 ? (
            <button
              type="button"
              onClick={handleNext}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#252525] px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-[#B59A70]"
            >
              Continue
              <ArrowRight size={16} />
            </button>
          ) : (
            <button
              type="button"
              disabled={submitting}
              onClick={handleSubmit}
              className="inline-flex items-center gap-2 rounded-xl bg-[#B59A70] px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-[#252525] disabled:opacity-60"
            >
              <ShieldCheck size={17} />
              {submitting
                ? "Submitting..."
                : isEditMode
                  ? "Save & Resubmit for Approval"
                  : "Submit for Admin Approval"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default OwnerPropertyForm;
