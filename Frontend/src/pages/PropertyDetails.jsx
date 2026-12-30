import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  MapPin,
  BedDouble,
  Bath,
  Maximize,
  Sofa,
  Building2,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ImageOff,
  Calendar,
  AlertCircle,
  Heart,
  MessageSquare,
  MessageCircle,
  Compass,
  DoorOpen,
  X,
  Send,
  Scale,
  Flag,
} from "lucide-react";

import {
  getSingleProperty,
  getOwnerSingleProperty,
} from "../services/propertyService";
import { getSimilarRecommendations } from "../services/recommendationService";
import {
  submitReport,
  getAdminPropertyById,
  adminApproveProperty,
  adminRejectProperty,
} from "../services/adminService";
import PriceEstimationSection from "../components/property/PriceEstimationSection";
import PropertyVideosSection from "../components/property/PropertyVideosSection";
import { useCompare } from "../context/CompareContext";
import {
  addFavorite,
  getFavorites,
  removeFavorite,
} from "../services/favoriteService";
import { createInquiry } from "../services/inquiryService";
import { createOrGetConversation } from "../services/chatService";
import { recordPropertyView } from "../services/activityService";
import {
  getAvatarUrl,
  getGalleryImageUrl,
  getThumbnailUrl,
} from "../utils/imageOptimizer";
import BookingModal from "../components/appointments/BookingModal";
import PropertyCard from "../components/buyer/PropertyCard";
import {
  formatDate,
  formatFullAddress,
  formatLocation,
  formatPrice,
  isValidCoordinates,
} from "../components/buyer/propertyFormatters";
import { useAuth } from "../context/AuthContext";

const PropertyDetails = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuth();
  const { isSelected: isInCompare, toggleCompare } = useCompare();

  const [property, setProperty] = useState(null);
  const [similarProperties, setSimilarProperties] = useState([]);
  const [similarLoading, setSimilarLoading] = useState(false);
  const [similarError, setSimilarError] = useState("");
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [failedImages, setFailedImages] = useState({});
  const [loading, setLoading] = useState(true);
  const [errorStatus, setErrorStatus] = useState(null);
  const [errorMessage, setErrorMessage] = useState("");
  const [retryKey, setRetryKey] = useState(0);

  // Favorites state
  const [favoriteIds, setFavoriteIds] = useState(new Set());
  const [favoriteBusy, setFavoriteBusy] = useState(false);
  const [chatBusy, setChatBusy] = useState(false);
  const [bookingOpen, setBookingOpen] = useState(false);
  const [actionFeedback, setActionFeedback] = useState({ type: "", text: "" });

  // Inquiry modal state
  const [inquiryOpen, setInquiryOpen] = useState(false);
  const [inquiryForm, setInquiryForm] = useState({
    name: "",
    email: "",
    phone: "",
    message: "",
  });
  const [inquirySubmitting, setInquirySubmitting] = useState(false);
  const [inquiryError, setInquiryError] = useState("");
  const [inquirySuccess, setInquirySuccess] = useState("");

  // Phase 9.5 Report Listing modal state
  const [reportOpen, setReportOpen] = useState(false);
  const [reportCategory, setReportCategory] = useState("fake_listing");
  const [reportDescription, setReportDescription] = useState("");
  const [reportBusy, setReportBusy] = useState(false);
  const [reportFeedback, setReportFeedback] = useState({ type: "", text: "" });

  // Admin moderation controls (only shown when user.role === "admin")
  const isAdminUser = isAuthenticated && user?.role === "admin";
  const [adminBusy, setAdminBusy] = useState(false);
  const [adminRejectOpen, setAdminRejectOpen] = useState(false);
  const [adminRejectReason, setAdminRejectReason] = useState("");
  const [adminRejectError, setAdminRejectError] = useState("");

  useEffect(() => {
    let active = true;

    const loadProperty = async () => {
      try {
        const data = await getSingleProperty(id);
        if (!active) return;

        const fetched = data.property || null;
        setProperty(fetched);
        setActiveImageIndex(0);
        setFailedImages({});
        setErrorStatus(null);
        setErrorMessage("");

        if (fetched) {
          // Record view strictly for authenticated buyers (non-blocking)
          if (isAuthenticated && user?.role === "buyer") {
            recordPropertyView(fetched._id).catch(() => {});
          }

          setSimilarLoading(true);
          setSimilarError("");
          try {
            const similarData = await getSimilarRecommendations(fetched._id, {
              limit: 3,
            });
            if (!active) return;
            setSimilarProperties(similarData.similarProperties || []);
          } catch {
            if (!active) return;
            setSimilarProperties([]);
            setSimilarError("Unable to load similar properties right now.");
          } finally {
            if (active) setSimilarLoading(false);
          }
        }
      } catch (err) {
        if (!active) return;

        const status = err.response?.status;

        // Allow Admin or owning Owner to preview pending/rejected/removed properties in the same layout
        if (isAuthenticated && user?.role === "admin" && status === 404) {
          try {
            const adminRes = await getAdminPropertyById(id);
            if (!active) return;
            if (adminRes?.property) {
              setProperty(adminRes.property);
              setActiveImageIndex(0);
              setFailedImages({});
              setErrorStatus(null);
              setErrorMessage("");
              setSimilarProperties([]);
              return;
            }
          } catch {
            // Fall through to normal error message
          }
        } else if (isAuthenticated && user?.role === "owner" && status === 404) {
          try {
            const ownerRes = await getOwnerSingleProperty(id);
            if (!active) return;
            if (ownerRes?.property) {
              setProperty(ownerRes.property);
              setActiveImageIndex(0);
              setFailedImages({});
              setErrorStatus(null);
              setErrorMessage("");
              setSimilarProperties([]);
              return;
            }
          } catch {
            // Fall through to normal error message (non-owner gets 403/404)
          }
        }

        setProperty(null);
        setSimilarProperties([]);
        setErrorStatus(status || 500);

        if (status === 400) {
          setErrorMessage("This property link appears to be invalid.");
        } else if (status === 404) {
          setErrorMessage(
            "This property could not be found or is not currently approved for public viewing."
          );
        } else {
          setErrorMessage(
            err.response?.data?.message ||
            "Unable to load property details. Please try again."
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    loadProperty();

    return () => {
      active = false;
    };
  }, [id, retryKey, isAuthenticated, user?.role]);

  // Fetch user's favorite IDs when authenticated
  useEffect(() => {
    let active = true;
    if (!isAuthenticated) return () => { };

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

  const handleBack = () => {
    if (isAdminUser) {
      navigate("/admin/dashboard?tab=properties");
      return;
    }
    if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate("/properties");
    }
  };

  const handleAdminApprove = async () => {
    if (!property) return;
    setAdminBusy(true);
    setActionFeedback({ type: "", text: "" });
    try {
      await adminApproveProperty(property._id);
      setProperty((prev) => ({
        ...prev,
        status: "approved",
        rejectionReason: "",
      }));
      setActionFeedback({
        type: "success",
        text: "Property approved successfully.",
      });
    } catch (err) {
      setActionFeedback({
        type: "error",
        text: err.response?.data?.message || "Failed to approve property.",
      });
    } finally {
      setAdminBusy(false);
    }
  };

  const handleAdminRejectConfirm = async () => {
    if (!property) return;
    if (!adminRejectReason.trim()) {
      setAdminRejectError("A rejection reason is required.");
      return;
    }
    setAdminBusy(true);
    setAdminRejectError("");
    try {
      await adminRejectProperty(property._id, adminRejectReason.trim());
      setProperty((prev) => ({
        ...prev,
        status: "rejected",
        rejectionReason: adminRejectReason.trim(),
      }));
      setAdminRejectOpen(false);
      setAdminRejectReason("");
      setActionFeedback({
        type: "success",
        text: "Property rejected and owner notified.",
      });
    } catch (err) {
      setAdminRejectError(
        err.response?.data?.message || "Failed to reject property."
      );
    } finally {
      setAdminBusy(false);
    }
  };

  const handleRetry = () => {
    setLoading(true);
    setErrorStatus(null);
    setErrorMessage("");
    setRetryKey((prev) => prev + 1);
  };

  const handleImageError = (index) => {
    setFailedImages((prev) => ({ ...prev, [index]: true }));
  };

  const handleToggleFavorite = async (targetId) => {
    if (!isAuthenticated) {
      navigate("/login");
      return;
    }

    setFavoriteBusy(true);
    setActionFeedback({ type: "", text: "" });
    const wasFav = favoriteIds.has(targetId);

    try {
      if (wasFav) {
        await removeFavorite(targetId);
        setActionFeedback({
          type: "success",
          text: "Removed from your favorites.",
        });
      } else {
        await addFavorite(targetId);
        setActionFeedback({
          type: "success",
          text: "Saved to your favorites!",
        });
      }

      setFavoriteIds((prev) => {
        const next = new Set(prev);
        if (wasFav) next.delete(targetId);
        else next.add(targetId);
        return next;
      });
    } catch (err) {
      setActionFeedback({
        type: "error",
        text: err.response?.data?.message || "Unable to update favorites.",
      });
    } finally {
      setFavoriteBusy(false);
    }
  };

  const handleOpenBooking = () => {
    if (!isAuthenticated) {
      navigate("/login");
      return;
    }
    if (
      String(property?.owner?._id || property?.owner) ===
      String(user?._id || user?.id)
    ) {
      setActionFeedback({
        type: "error",
        text: "You cannot schedule a visit on your own property.",
      });
      return;
    }
    if (user?.role !== "buyer") {
      setActionFeedback({
        type: "error",
        text: "Only buyer accounts can schedule property visits.",
      });
      return;
    }
    setActionFeedback({ type: "", text: "" });
    setBookingOpen(true);
  };

  const handleStartChat = async () => {
    if (!isAuthenticated) {
      navigate("/login");
      return;
    }

    if (
      String(property?.owner?._id || property?.owner) ===
      String(user?._id || user?.id)
    ) {
      setActionFeedback({
        type: "error",
        text: "You cannot start a chat with yourself on your own listing.",
      });
      return;
    }

    if (user?.role !== "buyer") {
      setActionFeedback({
        type: "error",
        text: "Only buyers can start a new chat from a property listing.",
      });
      return;
    }

    setChatBusy(true);
    setActionFeedback({ type: "", text: "" });
    try {
      const data = await createOrGetConversation({ propertyId: property._id });
      const convId = data?.conversation?._id;
      if (convId) {
        navigate(`/chat/${convId}`);
      } else {
        setActionFeedback({
          type: "error",
          text: "Unable to open conversation right now.",
        });
      }
    } catch (err) {
      setActionFeedback({
        type: "error",
        text: err.response?.data?.message || "Failed to start chat.",
      });
    } finally {
      setChatBusy(false);
    }
  };

  const openInquiryModal = () => {
    if (!isAuthenticated) {
      navigate("/login");
      return;
    }

    if (user?.role !== "buyer") {
      setActionFeedback({
        type: "error",
        text: "Only buyer accounts can submit property inquiries.",
      });
      return;
    }

    setInquiryForm({
      name: user?.name || "",
      email: user?.email || "",
      phone: user?.phone || "",
      message: `Hi, I am interested in "${property?.title}". Please share more details and visiting availability.`,
    });
    setInquiryError("");
    setInquirySuccess("");
    setInquiryOpen(true);
  };

  const handleInquirySubmit = async (event) => {
    event.preventDefault();
    setInquiryError("");
    setInquirySuccess("");

    if (inquiryForm.name.trim().length < 2) {
      setInquiryError("Please enter your full name (at least 2 characters).");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(inquiryForm.email.trim())) {
      setInquiryError("Please enter a valid email address.");
      return;
    }
    if (!/^[0-9+\-\s()]{7,20}$/.test(inquiryForm.phone.trim())) {
      setInquiryError("Please enter a valid phone number.");
      return;
    }
    if (inquiryForm.message.trim().length < 10) {
      setInquiryError("Please write a message of at least 10 characters.");
      return;
    }

    setInquirySubmitting(true);
    try {
      await createInquiry({
        propertyId: property._id,
        name: inquiryForm.name.trim(),
        email: inquiryForm.email.trim(),
        phone: inquiryForm.phone.trim(),
        message: inquiryForm.message.trim(),
      });

      setInquirySuccess(
        "Your inquiry has been sent to the property owner! You can track it in My Inquiries."
      );
      setActionFeedback({
        type: "success",
        text: "Inquiry sent successfully!",
      });
    } catch (err) {
      setInquiryError(
        err.response?.data?.message ||
        "Failed to send inquiry. Please try again."
      );
    } finally {
      setInquirySubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 px-4 py-10 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl animate-pulse space-y-6">
          <div className="h-6 w-40 rounded bg-slate-200" />
          <div className="aspect-[16/8] w-full rounded-2xl bg-slate-200" />
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
            <div className="space-y-4 lg:col-span-2">
              <div className="h-8 w-2/3 rounded bg-slate-200" />
              <div className="h-5 w-1/2 rounded bg-slate-200" />
              <div className="h-40 w-full rounded-2xl bg-slate-200" />
            </div>
            <div className="h-64 rounded-2xl bg-slate-200" />
          </div>
        </div>
      </div>
    );
  }

  if (errorMessage || !property) {
    return (
      <div className="min-h-[70vh] bg-slate-50 px-4 py-16 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-xl rounded-2xl border border-slate-200 bg-white p-10 text-center shadow-sm">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-red-50 text-red-600">
            <AlertCircle size={28} />
          </div>

          <h1 className="mt-5 text-2xl font-bold text-slate-900">
            {errorStatus === 404
              ? "Property Not Found"
              : errorStatus === 400
                ? "Invalid Property ID"
                : "Something Went Wrong"}
          </h1>

          <p className="mt-2 text-sm text-slate-600">{errorMessage}</p>

          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <Link
              to="/properties"
              className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-800"
            >
              <ArrowLeft size={16} />
              Browse Properties
            </Link>

            {errorStatus !== 400 && errorStatus !== 404 && (
              <button
                type="button"
                onClick={handleRetry}
                className="rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-100"
              >
                Try Again
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  const images = Array.isArray(property.images) ? property.images : [];
  const activeImage = images[activeImageIndex];
  const hasMultipleImages = images.length > 1;
  const activeImageBroken = !activeImage?.url || failedImages[activeImageIndex];
  const isFavorited = favoriteIds.has(property._id);

  const hasValidCoords = isValidCoordinates(property.location?.coordinates);
  const amenities = Array.isArray(property.amenities)
    ? property.amenities.filter(Boolean)
    : [];
  const listedDate = formatDate(property.createdAt);

  const specs = [
    {
      label: "Property Type",
      value: property.propertyType,
      icon: Building2,
      capitalize: true,
    },
    property.bedrooms > 0
      ? {
        label: "Bedrooms",
        value: `${property.bedrooms} ${property.bedrooms === 1 ? "Bedroom" : "Bedrooms"
          }`,
        icon: BedDouble,
      }
      : null,
    property.bathrooms > 0
      ? {
        label: "Bathrooms",
        value: `${property.bathrooms} ${property.bathrooms === 1 ? "Bathroom" : "Bathrooms"
          }`,
        icon: Bath,
      }
      : null,
    property.balconies > 0
      ? {
        label: "Balconies",
        value: `${property.balconies}`,
        icon: DoorOpen,
      }
      : null,
    property.area
      ? {
        label: "Area",
        value: `${Number(property.area).toLocaleString("en-IN")} ${property.areaUnit || "sqft"
          }`,
        icon: Maximize,
      }
      : null,
    property.furnishing
      ? {
        label: "Furnishing",
        value: property.furnishing,
        icon: Sofa,
        capitalize: true,
      }
      : null,
  ].filter(Boolean);

  return (
    <div className="min-h-screen bg-slate-50 pb-16">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {/* Top Navigation */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={handleBack}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-100"
          >
            <ArrowLeft size={16} />
            {isAdminUser ? "Back to Admin Properties" : "Back to Listings"}
          </button>

          <Link
            to={isAdminUser ? "/admin/dashboard?tab=properties" : "/properties"}
            className="text-sm font-medium text-blue-700 hover:underline"
          >
            {isAdminUser ? "Admin Properties" : "All Properties"}
          </Link>
        </div>

        {/* Admin Moderation Bar (Admin only — keeps Approve & Reject accessible on the shared view) */}
        {isAdminUser && (
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E9E5DE] bg-[#F7F5F0] px-5 py-3.5">
            <div className="flex flex-wrap items-center gap-2.5 text-sm">
              <span className="font-semibold text-[#252525]">Admin View</span>
              <span
                className={`rounded-full border px-2.5 py-0.5 text-xs font-bold capitalize ${
                  property.isRemoved
                    ? "border-slate-300 bg-slate-200 text-slate-700"
                    : property.status === "approved"
                      ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                      : property.status === "pending"
                        ? "border-amber-200 bg-amber-50 text-amber-800"
                        : "border-rose-200 bg-rose-50 text-rose-800"
                }`}
              >
                {property.isRemoved
                  ? "Removed"
                  : property.status === "approved"
                    ? "Admin Verified"
                    : property.status}
              </span>
              {property.rejectionReason && (
                <span className="text-xs text-rose-700">
                  Reason: {property.rejectionReason}
                </span>
              )}
            </div>
            {!property.isRemoved && (
              <div className="flex items-center gap-2">
                {property.status !== "approved" && (
                  <button
                    type="button"
                    disabled={adminBusy}
                    onClick={handleAdminApprove}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                  >
                    <CheckCircle2 size={14} />
                    Approve
                  </button>
                )}
                {property.status !== "rejected" && (
                  <button
                    type="button"
                    disabled={adminBusy}
                    onClick={() => {
                      setAdminRejectReason("");
                      setAdminRejectError("");
                      setAdminRejectOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
                  >
                    <X size={14} />
                    Reject
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {/* Admin Reject Modal */}
        {isAdminUser && adminRejectOpen && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
          >
            <div
              className="fixed inset-0 bg-[#252525]/55 backdrop-blur-xs"
              onClick={() => !adminBusy && setAdminRejectOpen(false)}
            />
            <div className="relative z-10 w-full max-w-md rounded-2xl border border-[#E9E5DE] bg-white p-6 shadow-xl">
              <h3 className="font-display text-xl font-bold text-[#252525]">
                Reject Property
              </h3>
              <p className="mt-1 text-xs text-[#777777]">{property.title}</p>
              <label
                htmlFor="pd-admin-reject-reason"
                className="mt-4 block text-xs font-semibold text-[#252525]"
              >
                Rejection Reason (required)
              </label>
              <textarea
                id="pd-admin-reject-reason"
                rows={3}
                maxLength={500}
                value={adminRejectReason}
                onChange={(e) => {
                  setAdminRejectReason(e.target.value);
                  if (adminRejectError) setAdminRejectError("");
                }}
                className="mt-1.5 w-full rounded-xl border border-[#E9E5DE] px-3 py-2 text-sm focus:border-[#B59A70] focus:outline-none"
              />
              {adminRejectError && (
                <p
                  role="alert"
                  className="mt-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800"
                >
                  {adminRejectError}
                </p>
              )}
              <div className="mt-5 flex justify-end gap-2">
                <button
                  type="button"
                  disabled={adminBusy}
                  onClick={() => setAdminRejectOpen(false)}
                  className="rounded-xl border border-[#E9E5DE] px-4 py-2 text-xs font-semibold text-[#252525]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={adminBusy}
                  onClick={handleAdminRejectConfirm}
                  className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
                >
                  {adminBusy ? "Rejecting..." : "Confirm Reject"}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Image Gallery */}
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="relative aspect-[16/10] w-full bg-slate-100 sm:aspect-[16/8]">
            {!activeImageBroken ? (
              <img
                src={getGalleryImageUrl(activeImage.url)}
                alt={`${property.title} — photo ${activeImageIndex + 1}`}
                fetchPriority="high"
                decoding="async"
                onError={() => handleImageError(activeImageIndex)}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-slate-400">
                <ImageOff size={36} />
                <span className="text-sm font-medium">Image Unavailable</span>
              </div>
            )}

            {/* Gallery Badges */}
            <div className="absolute left-4 top-4 flex flex-wrap items-center gap-2">
              <span
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold capitalize shadow-sm ${property.listingType === "rent"
                    ? "bg-amber-50 text-amber-800"
                    : "bg-white text-slate-900"
                  }`}
              >
                For {property.listingType}
              </span>

              {property.status === "approved" && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 shadow-sm">
                  <CheckCircle2 size={14} />
                  Verified Listing
                </span>
              )}
            </div>

            {hasMultipleImages && (
              <>
                <button
                  type="button"
                  aria-label="Previous image"
                  onClick={() =>
                    setActiveImageIndex((prev) =>
                      prev === 0 ? images.length - 1 : prev - 1
                    )
                  }
                  className="absolute left-4 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-slate-900 shadow-md transition hover:bg-white"
                >
                  <ChevronLeft size={20} />
                </button>

                <button
                  type="button"
                  aria-label="Next image"
                  onClick={() =>
                    setActiveImageIndex((prev) =>
                      prev === images.length - 1 ? 0 : prev + 1
                    )
                  }
                  className="absolute right-4 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-slate-900 shadow-md transition hover:bg-white"
                >
                  <ChevronRight size={20} />
                </button>

                <span className="absolute bottom-4 right-4 rounded-full bg-slate-900/75 px-3 py-1 text-xs font-medium text-white">
                  {activeImageIndex + 1} / {images.length}
                </span>
              </>
            )}
          </div>

          {hasMultipleImages && (
            <div className="flex gap-3 overflow-x-auto border-t border-slate-100 p-4">
              {images.map((img, index) => (
                <button
                  key={img.publicId || index}
                  type="button"
                  onClick={() => setActiveImageIndex(index)}
                  aria-label={`View image ${index + 1}`}
                  className={`relative h-16 w-24 shrink-0 overflow-hidden rounded-lg border-2 transition ${index === activeImageIndex
                      ? "border-blue-600 ring-2 ring-blue-100"
                      : "border-transparent opacity-70 hover:opacity-100"
                    }`}
                >
                  {img.url && !failedImages[index] ? (
                    <img
                      src={getThumbnailUrl(img.url)}
                      alt={`Thumbnail ${index + 1}`}
                      width="96"
                      height="64"
                      loading="lazy"
                      decoding="async"
                      onError={() => handleImageError(index)}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-slate-100 text-slate-400">
                      <ImageOff size={16} />
                    </div>
                  )}
                </button>
              ))}
            </div>
          )}
        </section>

        {/* Owner-uploaded Property Videos (hidden completely when none exist) */}
        <PropertyVideosSection
          videos={property.videos}
          propertyTitle={property.title}
        />

        {/* Main Content Grid */}
        <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-3">
          {/* Left Column */}
          <div className="space-y-6 lg:col-span-2">
            <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-7">
              <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">
                {property.title}
              </h1>

              <p className="mt-2 flex items-start gap-1.5 text-sm text-slate-600">
                <MapPin
                  size={17}
                  className="mt-0.5 shrink-0 text-blue-600"
                />
                <span>{formatFullAddress(property)}</span>
              </p>

              {listedDate && (
                <p className="mt-2 flex items-center gap-1.5 text-xs text-slate-500">
                  <Calendar size={14} />
                  Listed on {listedDate}
                </p>
              )}

              <div className="mt-6 grid grid-cols-1 gap-2.5 border-t border-slate-100 pt-6 min-[360px]:grid-cols-2 sm:grid-cols-3 sm:gap-4">
                {specs.map(({ label, value, icon: Icon, capitalize }) => (
                  <div
                    key={label}
                    className="flex min-w-0 items-center gap-2 rounded-xl bg-slate-50 p-2.5 sm:gap-3 sm:p-3.5"
                  >
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white text-blue-700 shadow-xs sm:h-10 sm:w-10">
                      <Icon className="h-4 w-4 sm:h-[18px] sm:w-[18px]" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-[11px] leading-tight text-slate-500 sm:text-xs">
                        {label}
                      </p>
                      <p
                        className={`break-words text-[13px] font-semibold leading-tight text-slate-900 sm:text-sm ${capitalize ? "capitalize" : ""
                          }`}
                      >
                        {value}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-7">
              <h2 className="text-lg font-bold text-slate-900">
                About This Property
              </h2>
              <p className="mt-3 whitespace-pre-line text-sm leading-7 text-slate-600 sm:text-base">
                {property.description}
              </p>
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-7">
              <h2 className="text-lg font-bold text-slate-900">Amenities</h2>
              {amenities.length > 0 ? (
                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3">
                  {amenities.map((amenity) => (
                    <div
                      key={amenity}
                      className="flex items-center gap-2.5 rounded-xl border border-slate-100 bg-slate-50 px-3.5 py-2.5 text-sm font-medium text-slate-700"
                    >
                      <CheckCircle2
                        size={16}
                        className="shrink-0 text-emerald-600"
                      />
                      <span className="truncate">{amenity}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="mt-3 text-sm text-slate-500">
                  No specific amenities listed by the owner.
                </p>
              )}
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-7">
              <h2 className="text-lg font-bold text-slate-900">Location</h2>
              <p className="mt-2 text-sm text-slate-600">
                {formatFullAddress(property)}
              </p>

              {hasValidCoords && (
                <div className="mt-4 flex flex-wrap items-center gap-4 rounded-xl bg-slate-50 p-4 text-sm text-slate-700">
                  <Compass size={18} className="text-blue-600" />
                  <span>
                    <strong className="font-semibold">Latitude:</strong>{" "}
                    {Number(property.location.coordinates[1]).toFixed(5)}
                  </span>
                  <span>
                    <strong className="font-semibold">Longitude:</strong>{" "}
                    {Number(property.location.coordinates[0]).toFixed(5)}
                  </span>
                </div>
              )}
            </section>

            {/* Phase 8.5–8.7: Indicative Sale / Rent Price Estimation */}
            <PriceEstimationSection
              propertyId={property._id}
              listingType={property.listingType}
              listedPrice={property.price}
            />
          </div>

          {/* Right Sticky Column */}
          <aside className="space-y-6">
            <div className="sticky top-24 space-y-6">
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  {property.listingType === "rent"
                    ? "Monthly Rent"
                    : "Listing Price"}
                </p>

                <p className="mt-1.5 text-3xl font-bold tracking-tight text-blue-700">
                  {formatPrice(property.price, property.listingType)}
                </p>

                <p className="mt-1 text-sm text-slate-500">
                  {formatLocation(property)}
                </p>

                <div className="mt-6 space-y-3 border-t border-slate-100 pt-5">
                  {property.status === "approved" &&
                    !property.isRemoved &&
                    String(property.owner?._id || property.owner) !==
                      String(user?._id || user?.id) && (
                      <button
                        type="button"
                        onClick={handleOpenBooking}
                        className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 py-3 text-sm font-semibold text-white transition hover:bg-blue-800"
                      >
                        <Calendar size={17} />
                        Schedule a Property Visit
                      </button>
                    )}

                  <button
                    type="button"
                    onClick={openInquiryModal}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-slate-800 transition hover:bg-slate-50"
                  >
                    <MessageSquare size={17} />
                    Contact Owner / Send Inquiry
                  </button>

                  {String(property.owner?._id || property.owner) !==
                    String(user?._id || user?.id) && (
                    <button
                      type="button"
                      disabled={chatBusy}
                      onClick={handleStartChat}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm font-semibold text-blue-700 transition hover:bg-blue-100 disabled:opacity-60"
                    >
                      <MessageCircle size={17} />
                      {chatBusy ? "Opening Chat..." : "Chat with Owner"}
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={favoriteBusy}
                    onClick={() => handleToggleFavorite(property._id)}
                    aria-pressed={isFavorited}
                    className={`inline-flex w-full items-center justify-center gap-2 rounded-xl border px-4 py-3 text-sm font-semibold transition disabled:opacity-60 ${isFavorited
                        ? "border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100"
                        : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                      }`}
                  >
                    <Heart
                      size={17}
                      className={isFavorited ? "fill-current" : ""}
                    />
                    {isFavorited ? "Saved in Favorites" : "Save to Favorites"}
                  </button>

                  <button
                    type="button"
                    aria-pressed={isInCompare(property._id)}
                    onClick={() => toggleCompare(property)}
                    className={`inline-flex w-full items-center justify-center gap-2 rounded-xl border px-4 py-3 text-sm font-semibold transition ${
                      isInCompare(property._id)
                        ? "border-blue-600 bg-blue-50 text-blue-700 hover:bg-blue-100"
                        : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    <Scale size={17} />
                    {isInCompare(property._id)
                      ? "Added to Compare"
                      : "Add to Compare"}
                  </button>

                  {isAuthenticated && (
                    <button
                      type="button"
                      onClick={() => {
                        setReportFeedback({ type: "", text: "" });
                        setReportOpen(true);
                      }}
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-slate-500 transition hover:bg-red-50 hover:text-red-700"
                    >
                      <Flag size={13} />
                      Report Listing
                    </button>
                  )}

                  {actionFeedback.text && (
                    <p
                      className={`rounded-xl px-3 py-2 text-center text-xs font-medium ${actionFeedback.type === "error"
                          ? "bg-red-50 text-red-700"
                          : "bg-emerald-50 text-emerald-700"
                        }`}
                    >
                      {actionFeedback.text}
                    </p>
                  )}
                </div>
              </div>

              {/* Publicly Safe Owner Card */}
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Listed By
                </p>

                <div className="mt-4 flex items-center gap-3.5">
                  {property.owner?.profileImage?.url ? (
                    <img
                      src={getAvatarUrl(property.owner.profileImage.url)}
                      alt={property.owner.name || "Property Owner"}
                      width="48"
                      height="48"
                      loading="lazy"
                      decoding="async"
                      className="h-12 w-12 rounded-full object-cover"
                    />
                  ) : (
                    <div className="flex h-12 w-12 items-center justify-center rounded-full bg-blue-100 text-lg font-bold text-blue-700">
                      {(property.owner?.name || "O").charAt(0).toUpperCase()}
                    </div>
                  )}

                  <div className="min-w-0">
                    <p className="truncate text-base font-semibold text-slate-900">
                      {property.owner?.name || "Verified Owner"}
                    </p>
                    <p className="text-xs text-slate-500">Property Owner</p>
                  </div>
                </div>
              </div>
            </div>
          </aside>
        </div>

        {/* Phase 7.5: Similar Properties */}
        <section className="mt-14">
          <div className="mb-6 flex items-end justify-between gap-4">
            <div>
              <h2 className="text-xl font-bold text-slate-900 sm:text-2xl">
                Similar Properties
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Approved listings ranked by similarity in location, type, price,
                size, and amenities.
              </p>
            </div>

            <Link
              to={`/properties?propertyType=${encodeURIComponent(
                property.propertyType
              )}&city=${encodeURIComponent(property.city)}`}
              className="shrink-0 whitespace-nowrap text-sm font-semibold text-blue-700 hover:underline"
            >
              View all
            </Link>
          </div>

          {similarLoading ? (
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-3">
              {[1, 2, 3].map((i) => (
                <div
                  key={`sim-skel-${i}`}
                  className="h-72 animate-pulse rounded-2xl border border-slate-200 bg-white p-5"
                />
              ))}
            </div>
          ) : similarError ? (
            <div className="rounded-2xl border border-red-200 bg-red-50 px-6 py-6 text-center text-sm font-medium text-red-800">
              {similarError}
            </div>
          ) : similarProperties.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-8 text-center">
              <p className="text-sm font-semibold text-slate-700">
                No other approved properties to compare right now
              </p>
              <p className="mt-1 text-xs text-slate-500">
                As more listings are approved, similar homes will appear here
                automatically.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-3">
              {similarProperties.map((item) => {
                const simProp = item.property || item;
                const simScore = item.similarityScore;
                return (
                  <PropertyCard
                    key={simProp._id}
                    property={simProp}
                    onViewDetails={(propId) => navigate(`/properties/${propId}`)}
                    isFavorited={favoriteIds.has(simProp._id)}
                    onToggleFavorite={handleToggleFavorite}
                    favoriteBusy={favoriteBusy}
                    scoreBadge={
                      Number.isFinite(simScore)
                        ? {
                            label: `${simScore}% Similar`,
                            tone: simScore >= 70 ? "emerald" : "blue",
                          }
                        : null
                    }
                    matchExplanation={item.matchReasons?.join(" · ") || ""}
                  />
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Phase 11.3: Property Visit Booking Modal */}
      <BookingModal
        property={property}
        isOpen={bookingOpen}
        onClose={() => setBookingOpen(false)}
        onBooked={() =>
          setActionFeedback({
            type: "success",
            text: "Visit request submitted! Waiting for owner confirmation.",
          })
        }
      />

      {/* Contact Owner / Inquiry Modal */}
      {reportOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Report listing"
        >
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs"
            onClick={() => !reportBusy && setReportOpen(false)}
          />
          <div className="relative z-10 w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-2">
              <h2 className="text-lg font-bold text-slate-900">Report Listing</h2>
              <button
                type="button"
                aria-label="Close report modal"
                onClick={() => setReportOpen(false)}
              >
                <X size={18} />
              </button>
            </div>
            {reportFeedback.text && (
              <p
                className={`mt-3 rounded-xl px-3 py-2 text-xs font-medium ${
                  reportFeedback.type === "error"
                    ? "bg-red-50 text-red-700"
                    : "bg-emerald-50 text-emerald-700"
                }`}
              >
                {reportFeedback.text}
              </p>
            )}
            <div className="mt-4 space-y-3">
              <div>
                <label
                  htmlFor="report-category"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Category
                </label>
                <select
                  id="report-category"
                  value={reportCategory}
                  onChange={(e) => setReportCategory(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="fake_listing">Fake property listing</option>
                  <option value="incorrect_info">Incorrect information</option>
                  <option value="duplicate">Duplicate property</option>
                  <option value="misleading_price">Misleading price</option>
                  <option value="fraud">Fraudulent activity</option>
                  <option value="inappropriate_content">Inappropriate content</option>
                  <option value="other">Other</option>
                </select>
              </div>
              <div>
                <label
                  htmlFor="report-desc"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Description
                </label>
                <textarea
                  id="report-desc"
                  rows={3}
                  maxLength={1000}
                  value={reportDescription}
                  onChange={(e) => setReportDescription(e.target.value)}
                  placeholder="Describe the issue (minimum 10 characters)..."
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setReportOpen(false)}
                  className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={reportBusy}
                  onClick={async () => {
                    if (reportDescription.trim().length < 10) {
                      setReportFeedback({
                        type: "error",
                        text: "Description must be at least 10 characters.",
                      });
                      return;
                    }
                    setReportBusy(true);
                    try {
                      await submitReport({
                        targetType: "property",
                        targetId: property._id,
                        category: reportCategory,
                        description: reportDescription.trim(),
                      });
                      setReportDescription("");
                      setReportFeedback({
                        type: "success",
                        text: "Report submitted for admin review.",
                      });
                    } catch (err) {
                      setReportFeedback({
                        type: "error",
                        text:
                          err.response?.data?.message ||
                          "Unable to submit report.",
                      });
                    } finally {
                      setReportBusy(false);
                    }
                  }}
                  className="rounded-xl bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-60"
                >
                  {reportBusy ? "Submitting..." : "Submit Report"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {inquiryOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Send property inquiry"
        >
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs"
            onClick={() => setInquiryOpen(false)}
          />

          <div className="relative z-10 w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl sm:p-7">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-xl font-bold text-slate-900">
                  Contact Property Owner
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  {property.title}
                </p>
              </div>

              <button
                type="button"
                aria-label="Close inquiry modal"
                onClick={() => setInquiryOpen(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
              >
                <X size={20} />
              </button>
            </div>

            {inquirySuccess ? (
              <div className="mt-6 space-y-5 text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                  <CheckCircle2 size={24} />
                </div>
                <p className="text-sm font-medium text-emerald-800">
                  {inquirySuccess}
                </p>
                <div className="flex flex-wrap justify-center gap-3">
                  <Link
                    to="/buyer/inquiries"
                    className="rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800"
                  >
                    View My Inquiries
                  </Link>
                  <button
                    type="button"
                    onClick={() => setInquiryOpen(false)}
                    className="rounded-xl border border-slate-300 px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Close
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleInquirySubmit} className="mt-5 space-y-4">
                {inquiryError && (
                  <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">
                    {inquiryError}
                  </div>
                )}

                <div>
                  <label
                    htmlFor="inquiry-name"
                    className="block text-sm font-semibold text-slate-800"
                  >
                    Full Name
                  </label>
                  <input
                    id="inquiry-name"
                    type="text"
                    required
                    value={inquiryForm.name}
                    onChange={(e) =>
                      setInquiryForm((prev) => ({
                        ...prev,
                        name: e.target.value,
                      }))
                    }
                    className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
                  />
                </div>

                <div>
                  <label
                    htmlFor="inquiry-email"
                    className="block text-sm font-semibold text-slate-800"
                  >
                    Email
                  </label>
                  <input
                    id="inquiry-email"
                    type="email"
                    required
                    value={inquiryForm.email}
                    onChange={(e) =>
                      setInquiryForm((prev) => ({
                        ...prev,
                        email: e.target.value,
                      }))
                    }
                    className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
                  />
                </div>

                <div>
                  <label
                    htmlFor="inquiry-phone"
                    className="block text-sm font-semibold text-slate-800"
                  >
                    Phone Number
                  </label>
                  <input
                    id="inquiry-phone"
                    type="tel"
                    required
                    value={inquiryForm.phone}
                    onChange={(e) =>
                      setInquiryForm((prev) => ({
                        ...prev,
                        phone: e.target.value,
                      }))
                    }
                    placeholder="e.g., 9876543210"
                    className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
                  />
                </div>

                <div>
                  <label
                    htmlFor="inquiry-message"
                    className="block text-sm font-semibold text-slate-800"
                  >
                    Message
                  </label>
                  <textarea
                    id="inquiry-message"
                    rows={4}
                    required
                    maxLength={1000}
                    value={inquiryForm.message}
                    onChange={(e) =>
                      setInquiryForm((prev) => ({
                        ...prev,
                        message: e.target.value,
                      }))
                    }
                    className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
                  />
                </div>

                <div className="flex items-center justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setInquiryOpen(false)}
                    className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    disabled={inquirySubmitting}
                    className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-800 disabled:opacity-60"
                  >
                    <Send size={15} />
                    {inquirySubmitting ? "Sending..." : "Send Inquiry"}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default PropertyDetails;
