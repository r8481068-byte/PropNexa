import { useEffect, useState } from "react";
import {
  ShieldCheck,
  RefreshCw,
  CheckCircle2,
  XCircle,
  AlertCircle,
  MapPin,
  BedDouble,
  Bath,
  Maximize,
  Sofa,
  Calendar,
  UserCircle,
  Mail,
  ImageOff,
  ChevronLeft,
  ChevronRight,
  Clock,
  X,
  Building2,
  DoorOpen,
} from "lucide-react";

import {
  approveProperty,
  getPendingProperties,
  rejectProperty,
} from "../services/propertyService";
import {
  formatDate,
  formatFullAddress,
  formatLocation,
  formatPrice,
} from "../components/buyer/propertyFormatters";
import { useAuth } from "../context/AuthContext";

const PAGE_LIMIT = 10;

const AdminDashboard = () => {
  const { user } = useAuth();

  const [properties, setProperties] = useState([]);
  const [pagination, setPagination] = useState({
    currentPage: 1,
    totalPages: 1,
    totalProperties: 0,
    limit: PAGE_LIMIT,
    hasNextPage: false,
    hasPrevPage: false,
  });

  const [page, setPage] = useState(1);
  const [refreshKey, setRefreshKey] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState({ type: "", text: "" });
  const [failedImages, setFailedImages] = useState({});

  // Approve confirmation modal state
  const [approveTarget, setApproveTarget] = useState(null);
  const [actionBusyId, setActionBusyId] = useState(null);

  // Reject modal state
  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejectionReason, setRejectionReason] = useState("");
  const [rejectError, setRejectError] = useState("");

  useEffect(() => {
    let active = true;

    const loadPendingProperties = async () => {
      try {
        const data = await getPendingProperties({
          page,
          limit: PAGE_LIMIT,
        });

        if (!active) return;

        const items = data.properties || [];
        setProperties(items);
        setPagination(
          data.pagination || {
            currentPage: page,
            totalPages: 1,
            totalProperties: items.length,
            limit: PAGE_LIMIT,
            hasNextPage: false,
            hasPrevPage: page > 1,
          }
        );
        setError("");
      } catch (err) {
        if (!active) return;
        setError(
          err.response?.data?.message ||
            "Unable to load pending properties. Please try again."
        );
      } finally {
        if (active) setLoading(false);
      }
    };

    loadPendingProperties();

    return () => {
      active = false;
    };
  }, [page, refreshKey]);

  // Close open modals with Escape key
  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === "Escape" && !actionBusyId) {
        setApproveTarget(null);
        setRejectTarget(null);
        setRejectError("");
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [actionBusyId]);

  const handleRefresh = () => {
    setLoading(true);
    setError("");
    setRefreshKey((prev) => prev + 1);
  };

  const handleImageError = (propertyId) => {
    setFailedImages((prev) => ({ ...prev, [propertyId]: true }));
  };

  const triggerReloadAfterMutation = () => {
    setLoading(true);
    setError("");
    if (properties.length === 1 && page > 1) {
      setPage((prev) => Math.max(1, prev - 1));
    } else {
      setRefreshKey((prev) => prev + 1);
    }
  };

  const handleConfirmApprove = async () => {
    if (!approveTarget) return;

    const targetId = approveTarget._id;
    const targetTitle = approveTarget.title;
    setActionBusyId(targetId);
    setFeedback({ type: "", text: "" });

    try {
      const data = await approveProperty(targetId);
      setApproveTarget(null);
      setFeedback({
        type: "success",
        text: data.message || `"${targetTitle}" has been approved and is now publicly visible.`,
      });
      triggerReloadAfterMutation();
    } catch (err) {
      setApproveTarget(null);
      setFeedback({
        type: "error",
        text:
          err.response?.data?.message ||
          "Failed to approve property. Please try again.",
      });
    } finally {
      setActionBusyId(null);
    }
  };

  const openRejectModal = (property) => {
    setRejectTarget(property);
    setRejectionReason("");
    setRejectError("");
  };

  const closeRejectModal = () => {
    if (actionBusyId) return;
    setRejectTarget(null);
    setRejectionReason("");
    setRejectError("");
  };

  const handleSubmitReject = async (event) => {
    event.preventDefault();
    if (!rejectTarget) return;

    const trimmed = rejectionReason.trim();
    if (!trimmed) {
      setRejectError("Please provide a rejection reason.");
      return;
    }
    if (trimmed.length > 500) {
      setRejectError("Rejection reason must be 500 characters or fewer.");
      return;
    }

    const targetId = rejectTarget._id;
    const targetTitle = rejectTarget.title;
    setActionBusyId(targetId);
    setRejectError("");
    setFeedback({ type: "", text: "" });

    try {
      const data = await rejectProperty(targetId, trimmed);
      setRejectTarget(null);
      setRejectionReason("");
      setFeedback({
        type: "success",
        text: data.message || `"${targetTitle}" has been rejected.`,
      });
      triggerReloadAfterMutation();
    } catch (err) {
      setRejectError(
        err.response?.data?.message ||
          "Failed to reject property. Please try again."
      );
    } finally {
      setActionBusyId(null);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 pb-16">
      {/* Header Section */}
      <section className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-blue-700">
                <ShieldCheck size={14} />
                Admin Panel
              </span>

              <h1 className="mt-3 text-3xl font-bold tracking-tight text-slate-900">
                Admin Dashboard
              </h1>

              <p className="mt-1.5 text-sm text-slate-600 sm:text-base">
                Welcome, {user?.name || "Admin"}! Review and verify pending
                property submissions before they go live.
              </p>
            </div>

            <button
              type="button"
              onClick={handleRefresh}
              disabled={loading}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <RefreshCw
                size={16}
                className={loading ? "animate-spin" : ""}
              />
              Refresh
            </button>
          </div>

          {/* Summary Stats */}
          <div className="mt-7 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-slate-600">
                  Pending Verification
                </p>
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
                  <Clock size={20} />
                </div>
              </div>
              <p className="mt-3 text-3xl font-bold text-slate-900">
                {loading ? "—" : pagination.totalProperties}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Listings awaiting review
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-slate-600">
                  Showing This Page
                </p>
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-100 text-blue-700">
                  <Building2 size={20} />
                </div>
              </div>
              <p className="mt-3 text-3xl font-bold text-slate-900">
                {loading ? "—" : properties.length}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Up to {PAGE_LIMIT} listings per page
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5 sm:col-span-2 lg:col-span-1">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-slate-600">
                  Current Page
                </p>
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-200 text-slate-700">
                  <ShieldCheck size={20} />
                </div>
              </div>
              <p className="mt-3 text-3xl font-bold text-slate-900">
                {loading
                  ? "—"
                  : `${pagination.currentPage} / ${Math.max(
                      1,
                      pagination.totalPages
                    )}`}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Newest submissions first
              </p>
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-4 pt-8 sm:px-6 lg:px-8">
        {/* Success / Error Feedback Banner */}
        {feedback.text && (
          <div
            role="alert"
            className={`mb-6 flex items-center justify-between gap-3 rounded-2xl border px-5 py-3.5 text-sm font-medium ${
              feedback.type === "error"
                ? "border-red-200 bg-red-50 text-red-800"
                : "border-emerald-200 bg-emerald-50 text-emerald-800"
            }`}
          >
            <div className="flex items-center gap-2.5">
              {feedback.type === "error" ? (
                <AlertCircle size={18} className="shrink-0 text-red-600" />
              ) : (
                <CheckCircle2 size={18} className="shrink-0 text-emerald-600" />
              )}
              <span>{feedback.text}</span>
            </div>
            <button
              type="button"
              aria-label="Dismiss message"
              onClick={() => setFeedback({ type: "", text: "" })}
              className="rounded-lg p-1 hover:bg-black/5"
            >
              <X size={16} />
            </button>
          </div>
        )}

        {/* Section Heading */}
        <div className="mb-6">
          <h2 className="text-xl font-bold text-slate-900 sm:text-2xl">
            Pending Properties
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Verify listing details, photos, and owner information before
            approving or rejecting.
          </p>
        </div>

        {/* Loading Skeletons */}
        {loading && (
          <div className="space-y-5" aria-busy="true">
            {Array.from({ length: 2 }).map((_, idx) => (
              <div
                key={idx}
                className="animate-pulse rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div className="flex flex-col gap-5 lg:flex-row">
                  <div className="h-52 w-full rounded-xl bg-slate-200 lg:w-72 lg:shrink-0" />
                  <div className="flex-1 space-y-3">
                    <div className="h-6 w-2/3 rounded bg-slate-200" />
                    <div className="h-4 w-1/2 rounded bg-slate-200" />
                    <div className="h-7 w-1/4 rounded bg-slate-200" />
                    <div className="h-16 w-full rounded bg-slate-200" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Error State */}
        {!loading && error && (
          <div className="flex flex-col items-center rounded-2xl border border-red-200 bg-red-50 px-6 py-10 text-center">
            <AlertCircle size={30} className="text-red-600" />
            <p className="mt-3 text-base font-semibold text-red-800">{error}</p>
            <button
              type="button"
              onClick={handleRefresh}
              className="mt-5 rounded-xl bg-red-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-red-700"
            >
              Try Again
            </button>
          </div>
        )}

        {/* Empty State */}
        {!loading && !error && properties.length === 0 && (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
              <CheckCircle2 size={28} />
            </div>
            <h3 className="mt-4 text-lg font-semibold text-slate-900">
              All Caught Up!
            </h3>
            <p className="mt-2 max-w-md text-sm text-slate-500">
              There are currently no pending properties waiting for admin
              verification.
            </p>
            <button
              type="button"
              onClick={handleRefresh}
              className="mt-6 inline-flex items-center gap-2 rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-800"
            >
              <RefreshCw size={16} />
              Check Again
            </button>
          </div>
        )}

        {/* Pending Properties List */}
        {!loading && !error && properties.length > 0 && (
          <>
            <div className="space-y-6">
              {properties.map((property) => {
                const images = Array.isArray(property.images)
                  ? property.images
                  : [];
                const coverUrl = images[0]?.url;
                const isBusy = actionBusyId === property._id;
                const showCover =
                  Boolean(coverUrl) && !failedImages[property._id];
                const amenities = Array.isArray(property.amenities)
                  ? property.amenities.filter(Boolean)
                  : [];

                return (
                  <article
                    key={property._id}
                    className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:border-blue-200"
                  >
                    <div className="flex flex-col lg:flex-row">
                      {/* Image Preview */}
                      <div className="relative aspect-[16/10] w-full bg-slate-100 lg:aspect-auto lg:min-h-[260px] lg:w-80 lg:shrink-0">
                        {showCover ? (
                          <img
                            src={coverUrl}
                            alt={property.title || "Pending property"}
                            onError={() => handleImageError(property._id)}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full w-full flex-col items-center justify-center gap-2 py-12 text-slate-400">
                            <ImageOff size={28} />
                            <span className="text-xs font-medium">
                              No Image Available
                            </span>
                          </div>
                        )}

                        <div className="absolute left-3 top-3 flex flex-wrap gap-2">
                          <span className="rounded-full bg-amber-50/95 px-3 py-1 text-xs font-semibold capitalize text-amber-800 shadow-xs">
                            {property.status}
                          </span>
                          <span className="rounded-full bg-white/95 px-3 py-1 text-xs font-semibold capitalize text-slate-800 shadow-xs">
                            For {property.listingType}
                          </span>
                        </div>

                        {images.length > 1 && (
                          <span className="absolute bottom-3 right-3 rounded-lg bg-slate-900/75 px-2.5 py-1 text-xs font-medium text-white">
                            {images.length} photos
                          </span>
                        )}
                      </div>

                      {/* Details & Actions */}
                      <div className="flex flex-1 flex-col p-5 sm:p-6">
                        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                          <div className="min-w-0">
                            <h3 className="text-xl font-bold text-slate-900">
                              {property.title}
                            </h3>

                            <p className="mt-1.5 flex items-start gap-1.5 text-sm text-slate-600">
                              <MapPin
                                size={15}
                                className="mt-0.5 shrink-0 text-blue-600"
                              />
                              <span>
                                {formatFullAddress(property) ||
                                  formatLocation(property)}
                              </span>
                            </p>
                          </div>

                          <div className="shrink-0 sm:text-right">
                            <p className="text-2xl font-bold text-blue-700">
                              {formatPrice(
                                property.price,
                                property.listingType
                              )}
                            </p>
                            <p className="mt-0.5 text-xs font-medium capitalize text-slate-500">
                              {property.propertyType}
                            </p>
                          </div>
                        </div>

                        {/* Extra Thumbnail Strip when multiple Cloudinary images exist */}
                        {images.length > 1 && (
                          <div className="mt-4 flex gap-2 overflow-x-auto pb-1">
                            {images.map((img, idx) =>
                              img?.url ? (
                                <a
                                  key={img.publicId || idx}
                                  href={img.url}
                                  target="_blank"
                                  rel="noreferrer"
                                  title={`Open image ${idx + 1} in new tab`}
                                  className="h-14 w-20 shrink-0 overflow-hidden rounded-lg border border-slate-200 transition hover:border-blue-500"
                                >
                                  <img
                                    src={img.url}
                                    alt={`${property.title} photo ${idx + 1}`}
                                    className="h-full w-full object-cover"
                                  />
                                </a>
                              ) : null
                            )}
                          </div>
                        )}

                        {/* Specs */}
                        <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2 border-t border-slate-100 pt-4 text-sm text-slate-700">
                          {property.bedrooms > 0 && (
                            <span className="inline-flex items-center gap-1.5">
                              <BedDouble size={15} className="text-slate-400" />
                              {property.bedrooms}{" "}
                              {property.bedrooms === 1 ? "Bed" : "Beds"}
                            </span>
                          )}
                          {property.bathrooms > 0 && (
                            <span className="inline-flex items-center gap-1.5">
                              <Bath size={15} className="text-slate-400" />
                              {property.bathrooms}{" "}
                              {property.bathrooms === 1 ? "Bath" : "Baths"}
                            </span>
                          )}
                          {property.balconies > 0 && (
                            <span className="inline-flex items-center gap-1.5">
                              <DoorOpen size={15} className="text-slate-400" />
                              {property.balconies}{" "}
                              {property.balconies === 1
                                ? "Balcony"
                                : "Balconies"}
                            </span>
                          )}
                          {property.area && (
                            <span className="inline-flex items-center gap-1.5">
                              <Maximize size={15} className="text-slate-400" />
                              {Number(property.area).toLocaleString("en-IN")}{" "}
                              {property.areaUnit || "sqft"}
                            </span>
                          )}
                          {property.furnishing && (
                            <span className="inline-flex items-center gap-1.5 capitalize">
                              <Sofa size={15} className="text-slate-400" />
                              {property.furnishing}
                            </span>
                          )}
                        </div>

                        {property.description && (
                          <p className="mt-3 line-clamp-3 text-sm leading-6 text-slate-600">
                            {property.description}
                          </p>
                        )}

                        {amenities.length > 0 && (
                          <div className="mt-3 flex flex-wrap gap-1.5">
                            {amenities.map((amenity) => (
                              <span
                                key={amenity}
                                className="rounded-md bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600"
                              >
                                {amenity}
                              </span>
                            ))}
                          </div>
                        )}

                        {/* Owner Info & Actions */}
                        <div className="mt-5 flex flex-col justify-between gap-4 border-t border-slate-100 pt-4 sm:flex-row sm:items-center">
                          <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-600">
                            <span className="inline-flex items-center gap-1.5 font-medium text-slate-800">
                              <UserCircle size={15} className="text-blue-600" />
                              {property.owner?.name || "Unknown Owner"}
                            </span>

                            {property.owner?.email && (
                              <span className="inline-flex min-w-0 items-center gap-1.5 truncate">
                                <Mail size={14} className="text-slate-400" />
                                <span className="truncate">
                                  {property.owner.email}
                                </span>
                              </span>
                            )}

                            {property.createdAt && (
                              <span className="inline-flex items-center gap-1.5 text-slate-500">
                                <Calendar size={14} />
                                {formatDate(property.createdAt)}
                              </span>
                            )}
                          </div>

                          <div className="flex shrink-0 flex-wrap items-center gap-2.5">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => openRejectModal(property)}
                              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm font-semibold text-red-700 transition hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-50 sm:flex-none"
                            >
                              <XCircle size={16} />
                              Reject
                            </button>

                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => setApproveTarget(property)}
                              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50 sm:flex-none"
                            >
                              <CheckCircle2 size={16} />
                              {isBusy ? "Processing..." : "Approve"}
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>

            {/* Pagination */}
            {pagination.totalPages > 1 && (
              <nav
                aria-label="Pending properties pagination"
                className="mt-10 flex flex-wrap items-center justify-center gap-4"
              >
                <button
                  type="button"
                  onClick={() => {
                    setLoading(true);
                    setPage((prev) => Math.max(1, prev - 1));
                  }}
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
                  onClick={() => {
                    setLoading(true);
                    setPage((prev) =>
                      Math.min(pagination.totalPages, prev + 1)
                    );
                  }}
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
      </div>

      {/* Approve Confirmation Modal */}
      {approveTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Confirm property approval"
        >
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs"
            onClick={() => {
              if (!actionBusyId) setApproveTarget(null);
            }}
          />

          <div className="relative z-10 w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
                <CheckCircle2 size={22} />
              </div>
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  Approve Property?
                </h3>
                <p className="mt-1.5 text-sm text-slate-600">
                  Are you sure you want to approve{" "}
                  <strong className="font-semibold text-slate-900">
                    {approveTarget.title}
                  </strong>
                  ? It will immediately become visible to all public users and
                  buyers.
                </p>
              </div>
            </div>

            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                disabled={Boolean(actionBusyId)}
                onClick={() => setApproveTarget(null)}
                className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
              >
                Cancel
              </button>

              <button
                type="button"
                disabled={Boolean(actionBusyId)}
                onClick={handleConfirmApprove}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-60"
              >
                <CheckCircle2 size={16} />
                {actionBusyId === approveTarget._id
                  ? "Approving..."
                  : "Confirm Approve"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reject Property Modal */}
      {rejectTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Reject property submission"
        >
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs"
            onClick={closeRejectModal}
          />

          <div className="relative z-10 w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  Reject Property
                </h3>
                <p className="mt-1 text-sm text-slate-500">
                  {rejectTarget.title}
                </p>
              </div>

              <button
                type="button"
                aria-label="Close reject modal"
                disabled={Boolean(actionBusyId)}
                onClick={closeRejectModal}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800 disabled:opacity-50"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSubmitReject} className="mt-5 space-y-4">
              {rejectError && (
                <div
                  role="alert"
                  className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700"
                >
                  {rejectError}
                </div>
              )}

              <div>
                <label
                  htmlFor="admin-rejection-reason"
                  className="block text-sm font-semibold text-slate-800"
                >
                  Rejection Reason
                </label>
                <textarea
                  id="admin-rejection-reason"
                  rows={4}
                  maxLength={500}
                  value={rejectionReason}
                  onChange={(e) => {
                    setRejectionReason(e.target.value);
                    setRejectError("");
                  }}
                  placeholder="Explain why this listing cannot be approved (e.g., unclear photos, incomplete address, incorrect price)..."
                  className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:border-red-500 focus:ring-2 focus:ring-red-100"
                />
                <p className="mt-1 text-right text-xs text-slate-400">
                  {rejectionReason.trim().length} / 500
                </p>
              </div>

              <div className="flex items-center justify-end gap-3 pt-1">
                <button
                  type="button"
                  disabled={Boolean(actionBusyId)}
                  onClick={closeRejectModal}
                  className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={Boolean(actionBusyId)}
                  className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-red-700 disabled:opacity-60"
                >
                  <XCircle size={16} />
                  {actionBusyId === rejectTarget._id
                    ? "Rejecting..."
                    : "Confirm Reject"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminDashboard;
