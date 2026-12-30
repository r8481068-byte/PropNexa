import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeft,
  Bookmark,
  Check,
  CheckCircle2,
  FolderOpen,
  ImageOff,
  Pencil,
  Plus,
  Scale,
  Trash2,
  X,
} from "lucide-react";

import { useCompare } from "../context/CompareContext";
import { useAuth } from "../context/AuthContext";
import {
  deleteComparison,
  getSavedComparisonById,
  getSavedComparisons,
  previewComparison,
  saveComparison,
  updateComparison,
} from "../services/comparisonService";
import {
  formatDate,
  formatFullAddress,
  formatPrice,
} from "../components/buyer/propertyFormatters";

const HIGHLIGHT_PILL =
  "inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold text-emerald-700";

const valOrNA = (value) =>
  value !== undefined && value !== null && String(value).trim() !== ""
    ? value
    : "Not Available";

const CompareProperties = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { isAuthenticated, user } = useAuth();
  const isOwner = user?.role === "owner";
  const isBuyer = user?.role === "buyer";
  const isAdmin = user?.role === "admin";
  const {
    selected,
    maxCompare,
    removeCompare,
    clearCompare,
    setCompareList,
  } = useCompare();

  const [comparisonData, setComparisonData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [actionMessage, setActionMessage] = useState({ type: "", text: "" });

  // Saved comparisons state
  const [savedList, setSavedList] = useState([]);
  const [savedLoading, setSavedLoading] = useState(false);
  const [saveTitle, setSaveTitle] = useState("");
  const [saveBusy, setSaveBusy] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [editingTitle, setEditingTitle] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

  const savedIdParam = searchParams.get("saved");
  const selectedIdsKey = selected.map((item) => item._id).join(",");

  // Hydrate comparison table from backend preview endpoint (or ?saved=<id>)
  useEffect(() => {
    let active = true;

    const loadPreview = async () => {
      if (savedIdParam && isAuthenticated) {
        setLoading(true);
        setError("");
        try {
          const data = await getSavedComparisonById(savedIdParam);
          if (!active) return;
          setComparisonData(data);
          if (Array.isArray(data.properties)) {
            setCompareList(data.properties);
          }
        } catch (err) {
          if (!active) return;
          setComparisonData(null);
          setError(
            err.response?.data?.message ||
              "Unable to open the saved comparison."
          );
        } finally {
          if (active) setLoading(false);
        }
        return;
      }

      const ids = selectedIdsKey ? selectedIdsKey.split(",") : [];
      if (ids.length === 0) {
        setComparisonData(null);
        setError("");
        setLoading(false);
        return;
      }

      setLoading(true);
      setError("");
      try {
        const data = await previewComparison(ids);
        if (!active) return;
        setComparisonData(data);
      } catch (err) {
        if (!active) return;
        setComparisonData(null);
        setError(
          err.response?.data?.message ||
            "Unable to load comparison details. Please try again."
        );
      } finally {
        if (active) setLoading(false);
      }
    };

    loadPreview();

    return () => {
      active = false;
    };
  }, [selectedIdsKey, savedIdParam, isAuthenticated, setCompareList]);

  // Load user's saved comparisons when authenticated
  useEffect(() => {
    let active = true;
    if (!isAuthenticated) {
      return () => {};
    }

    const loadSaved = async () => {
      setSavedLoading(true);
      try {
        const data = await getSavedComparisons({ page: 1, limit: 20 });
        if (!active) return;
        setSavedList(data.comparisons || []);
      } catch {
        if (active) setSavedList([]);
      } finally {
        if (active) setSavedLoading(false);
      }
    };

    loadSaved();

    return () => {
      active = false;
    };
  }, [isAuthenticated]);

  const refreshSaved = async () => {
    if (!isAuthenticated) return;
    try {
      const data = await getSavedComparisons({ page: 1, limit: 20 });
      setSavedList(data.comparisons || []);
    } catch {
      // Non-blocking refresh
    }
  };

  const handleSaveComparison = async (event) => {
    event.preventDefault();
    const trimmed = saveTitle.trim();
    if (trimmed.length < 2) {
      setActionMessage({
        type: "error",
        text: "Please enter a title (at least 2 characters).",
      });
      return;
    }

    const ids = (comparisonData?.properties || []).map((p) => p._id);
    if (ids.length === 0) return;

    setSaveBusy(true);
    setActionMessage({ type: "", text: "" });
    try {
      await saveComparison({ title: trimmed, propertyIds: ids });
      setSaveTitle("");
      setActionMessage({
        type: "success",
        text: `Saved comparison "${trimmed}".`,
      });
      await refreshSaved();
    } catch (err) {
      setActionMessage({
        type: "error",
        text:
          err.response?.data?.message || "Unable to save this comparison.",
      });
    } finally {
      setSaveBusy(false);
    }
  };

  const handleRenameSave = async (id) => {
    const trimmed = editingTitle.trim();
    if (trimmed.length < 2) {
      setActionMessage({
        type: "error",
        text: "Title must be at least 2 characters.",
      });
      return;
    }

    try {
      await updateComparison(id, { title: trimmed });
      setEditingId(null);
      setEditingTitle("");
      setActionMessage({ type: "success", text: "Comparison renamed." });
      await refreshSaved();
    } catch (err) {
      setActionMessage({
        type: "error",
        text: err.response?.data?.message || "Unable to rename comparison.",
      });
    }
  };

  const handleDeleteSaved = async (id) => {
    try {
      await deleteComparison(id);
      setConfirmDeleteId(null);
      if (savedIdParam === id) {
        setSearchParams({});
      }
      setActionMessage({ type: "success", text: "Saved comparison deleted." });
      await refreshSaved();
    } catch (err) {
      setActionMessage({
        type: "error",
        text: err.response?.data?.message || "Unable to delete comparison.",
      });
    }
  };

  const handleRemoveOne = (id) => {
    if (savedIdParam) {
      setSearchParams({});
    }
    removeCompare(id);
  };

  const handleClearAll = () => {
    if (savedIdParam) {
      setSearchParams({});
    }
    clearCompare();
    setComparisonData(null);
  };

  const props = comparisonData?.properties || [];
  const visibleSavedList = isAuthenticated ? savedList : [];
  const highlights = comparisonData?.highlights || {};
  const metrics = comparisonData?.perPropertyMetrics || {};
  const allAmenities = comparisonData?.allAmenities || [];
  const summaryNotes = comparisonData?.summaryNotes || [];

  return (
    <div className="min-h-screen bg-slate-50 pb-20">
      {/* Header */}
      <section className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <Link
            to={
              isOwner
                ? "/owner/properties"
                : isBuyer
                  ? "/buyer/dashboard"
                  : isAdmin
                    ? "/admin/dashboard?tab=properties"
                    : "/properties"
            }
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-700 hover:underline"
          >
            <ArrowLeft size={16} />
            {isOwner
              ? "Back to My Properties"
              : isBuyer
                ? "Back to Dashboard"
                : isAdmin
                  ? "Back to Admin Properties"
                  : "Back to Properties"}
          </Link>

          <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h1 className="inline-flex items-center gap-2.5 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                <Scale size={26} className="text-blue-700" />
                Compare Properties
              </h1>
              <p className="mt-1 text-sm text-slate-600">
                Side-by-side comparison for up to {maxCompare} approved listings
                with normalized sqft pricing and smart highlights.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {props.length < maxCompare && (
                <Link
                  to="/properties"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-4 py-2 text-xs font-semibold text-blue-700 transition hover:bg-blue-100"
                >
                  <Plus size={14} />
                  Add Property
                </Link>
              )}
              {props.length > 0 && (
                <button
                  type="button"
                  onClick={handleClearAll}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-100 hover:text-red-600"
                >
                  <Trash2 size={14} />
                  Clear All
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl space-y-8 px-4 pt-8 sm:px-6 lg:px-8">
        {/* Feedback Banner */}
        {actionMessage.text && (
          <div
            role={actionMessage.type === "error" ? "alert" : "status"}
            className={`flex items-center justify-between gap-3 rounded-2xl border px-5 py-3 text-sm font-medium ${
              actionMessage.type === "error"
                ? "border-red-200 bg-red-50 text-red-800"
                : "border-emerald-200 bg-emerald-50 text-emerald-800"
            }`}
          >
            <span className="inline-flex items-center gap-2">
              {actionMessage.type === "error" ? (
                <AlertCircle size={17} />
              ) : (
                <CheckCircle2 size={17} />
              )}
              {actionMessage.text}
            </span>
            <button
              type="button"
              onClick={() => setActionMessage({ type: "", text: "" })}
              aria-label="Dismiss message"
            >
              <X size={16} />
            </button>
          </div>
        )}

        {/* Unavailable Properties Warning */}
        {comparisonData?.unavailableIds?.length > 0 && (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 px-5 py-3 text-xs font-medium text-amber-900">
            {comparisonData.unavailableIds.length} previously selected{" "}
            {comparisonData.unavailableIds.length === 1
              ? "property is"
              : "properties are"}{" "}
            no longer available or approved and{" "}
            {comparisonData.unavailableIds.length === 1 ? "was" : "were"}{" "}
            excluded.
          </div>
        )}

        {/* Save Current Comparison (Authenticated) */}
        {props.length > 0 && (
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            {isAuthenticated ? (
              <form
                onSubmit={handleSaveComparison}
                className="flex flex-col gap-3 sm:flex-row sm:items-center"
              >
                <div className="flex flex-1 items-center gap-2">
                  <Bookmark size={18} className="shrink-0 text-blue-700" />
                  <label htmlFor="save-comparison-title" className="sr-only">
                    Comparison title
                  </label>
                  <input
                    id="save-comparison-title"
                    type="text"
                    value={saveTitle}
                    onChange={(e) => setSaveTitle(e.target.value)}
                    maxLength={80}
                    placeholder="Save this comparison (e.g., Noida 2 BHK Shortlist)"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  />
                </div>
                <button
                  type="submit"
                  disabled={saveBusy}
                  className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-blue-700 px-5 py-2 text-sm font-semibold text-white transition hover:bg-blue-800 disabled:opacity-60"
                >
                  <Bookmark size={15} />
                  {saveBusy ? "Saving..." : "Save Comparison"}
                </button>
              </form>
            ) : (
              <p className="text-sm text-slate-600">
                <Link
                  to="/login"
                  className="font-semibold text-blue-700 hover:underline"
                >
                  Log in
                </Link>{" "}
                to save comparison lists and access them anytime.
              </p>
            )}
          </div>
        )}

        {/* Loading State */}
        {loading && (
          <div className="h-80 animate-pulse rounded-2xl border border-slate-200 bg-white" />
        )}

        {/* Error State */}
        {!loading && error && (
          <div
            role="alert"
            className="rounded-2xl border border-red-200 bg-red-50 p-6 text-center"
          >
            <AlertCircle size={28} className="mx-auto text-red-600" />
            <p className="mt-2 text-sm font-semibold text-red-800">{error}</p>
          </div>
        )}

        {/* Empty Selection State */}
        {!loading && !error && props.length === 0 && (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
            <Scale size={32} className="mx-auto text-slate-400" />
            <h2 className="mt-3 text-lg font-bold text-slate-900">
              No properties selected for comparison
            </h2>
            <p className="mx-auto mt-1 max-w-md text-sm text-slate-500">
              Click <strong>Compare</strong> on any property card or details
              page to compare up to {maxCompare} listings side by side.
            </p>
            <Link
              to="/properties"
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800"
            >
              Browse Properties
            </Link>
          </div>
        )}

        {/* Smart Summary Notes */}
        {!loading && !error && summaryNotes.length > 0 && (
          <div className="rounded-2xl border border-blue-200 bg-blue-50/70 p-5">
            <h2 className="text-sm font-bold text-blue-900">
              Smart Comparison Highlights
            </h2>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-xs leading-5 text-blue-900">
              {summaryNotes.map((note, idx) => (
                <li key={idx}>{note}</li>
              ))}
            </ul>
          </div>
        )}

        {/* Side-by-Side Comparison Table */}
        {!loading && !error && props.length > 0 && (
          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
            <table className="w-full min-w-[680px] border-collapse text-left text-sm">
              <thead className="sticky top-0 z-10 bg-slate-50">
                <tr className="border-b border-slate-200">
                  <th className="w-44 p-4 align-top text-xs font-bold uppercase tracking-wide text-slate-500">
                    Property
                  </th>
                  {props.map((prop) => {
                    const img = prop.images?.[0]?.url;
                    return (
                      <th key={prop._id} className="min-w-[210px] p-4 align-top">
                        <div className="space-y-2.5">
                          <div className="relative aspect-[16/10] w-full overflow-hidden rounded-xl bg-slate-100">
                            {img ? (
                              <img
                                src={img}
                                alt={prop.title}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <div className="flex h-full items-center justify-center text-slate-400">
                                <ImageOff size={22} />
                              </div>
                            )}
                            <button
                              type="button"
                              onClick={() => handleRemoveOne(prop._id)}
                              aria-label={`Remove ${prop.title}`}
                              className="absolute right-2 top-2 rounded-full bg-white/95 p-1 text-slate-600 shadow hover:text-red-600"
                            >
                              <X size={14} />
                            </button>
                          </div>

                          <button
                            type="button"
                            onClick={() => navigate(`/properties/${prop._id}`)}
                            className="line-clamp-2 text-left text-sm font-bold text-slate-900 hover:text-blue-700 hover:underline"
                          >
                            {prop.title}
                          </button>

                          <p className="text-[11px] font-medium text-slate-400">
                            ID: {String(prop._id).slice(-8)}
                          </p>
                        </div>
                      </th>
                    );
                  })}
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {/* Basic Info */}
                <tr>
                  <td className="bg-slate-50/70 p-4 text-xs font-semibold text-slate-600">
                    Listing Type
                  </td>
                  {props.map((p) => (
                    <td key={p._id} className="p-4 font-semibold capitalize">
                      {p.listingType === "rent" ? "Rent" : "Sale"}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="bg-slate-50/70 p-4 text-xs font-semibold text-slate-600">
                    Property Type
                  </td>
                  {props.map((p) => (
                    <td key={p._id} className="p-4 capitalize">
                      {valOrNA(p.propertyType)}
                    </td>
                  ))}
                </tr>

                {/* Pricing */}
                <tr>
                  <td className="bg-slate-50/70 p-4 text-xs font-semibold text-slate-600">
                    Listed Price / Rent
                  </td>
                  {props.map((p) => {
                    const isLowestSale = highlights.lowestSalePriceId === String(p._id);
                    const isLowestRent = highlights.lowestMonthlyRentId === String(p._id);
                    return (
                      <td key={p._id} className="p-4">
                        <div className="space-y-1">
                          <p className="text-base font-bold text-blue-700">
                            {formatPrice(p.price, p.listingType)}
                          </p>
                          {isLowestSale && (
                            <span className={HIGHLIGHT_PILL}>Lowest Sale Price</span>
                          )}
                          {isLowestRent && (
                            <span className={HIGHLIGHT_PILL}>Lowest Monthly Rent</span>
                          )}
                        </div>
                      </td>
                    );
                  })}
                </tr>
                <tr>
                  <td className="bg-slate-50/70 p-4 text-xs font-semibold text-slate-600">
                    Normalized Rate / sqft
                  </td>
                  {props.map((p) => {
                    const m = metrics[String(p._id)];
                    const isBestSaleRate =
                      highlights.lowestSalePricePerSqftId === String(p._id);
                    const isBestRentRate =
                      highlights.lowestRentPerSqftId === String(p._id);
                    return (
                      <td key={p._id} className="p-4">
                        <div className="space-y-1">
                          <p className="font-medium text-slate-800">
                            {m?.pricePerSqftLabel || "Not Available"}
                          </p>
                          {(isBestSaleRate || isBestRentRate) && (
                            <span className={HIGHLIGHT_PILL}>
                              Lowest Rate / sqft
                            </span>
                          )}
                        </div>
                      </td>
                    );
                  })}
                </tr>

                {/* Details */}
                <tr>
                  <td className="bg-slate-50/70 p-4 text-xs font-semibold text-slate-600">
                    Area (normalized)
                  </td>
                  {props.map((p) => {
                    const m = metrics[String(p._id)];
                    const isLargest = highlights.largestAreaId === String(p._id);
                    return (
                      <td key={p._id} className="p-4">
                        <div className="space-y-1">
                          <p className="font-medium">
                            {p.area
                              ? `${Number(p.area).toLocaleString("en-IN")} ${p.areaUnit || "sqft"}`
                              : "Not Available"}
                          </p>
                          {m?.areaSqft && p.areaUnit && p.areaUnit !== "sqft" && (
                            <p className="text-[11px] text-slate-500">
                              ≈ {Math.round(m.areaSqft).toLocaleString("en-IN")} sqft
                            </p>
                          )}
                          {isLargest && (
                            <span className={HIGHLIGHT_PILL}>Largest Area</span>
                          )}
                        </div>
                      </td>
                    );
                  })}
                </tr>
                <tr>
                  <td className="bg-slate-50/70 p-4 text-xs font-semibold text-slate-600">
                    Bedrooms
                  </td>
                  {props.map((p) => (
                    <td key={p._id} className="p-4">
                      <div className="space-y-1">
                        <span>{valOrNA(p.bedrooms !== null && p.bedrooms !== undefined ? `${p.bedrooms} BHK` : null)}</span>
                        {highlights.mostBedroomsId === String(p._id) && (
                          <div><span className={HIGHLIGHT_PILL}>Most Bedrooms</span></div>
                        )}
                      </div>
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="bg-slate-50/70 p-4 text-xs font-semibold text-slate-600">
                    Bathrooms
                  </td>
                  {props.map((p) => (
                    <td key={p._id} className="p-4">
                      <div className="space-y-1">
                        <span>{valOrNA(p.bathrooms)}</span>
                        {highlights.mostBathroomsId === String(p._id) && (
                          <div><span className={HIGHLIGHT_PILL}>Most Bathrooms</span></div>
                        )}
                      </div>
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="bg-slate-50/70 p-4 text-xs font-semibold text-slate-600">
                    Balconies
                  </td>
                  {props.map((p) => (
                    <td key={p._id} className="p-4">
                      {valOrNA(p.balconies)}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="bg-slate-50/70 p-4 text-xs font-semibold text-slate-600">
                    Furnishing
                  </td>
                  {props.map((p) => (
                    <td key={p._id} className="p-4 capitalize">
                      {valOrNA(p.furnishing)}
                    </td>
                  ))}
                </tr>

                {/* Location */}
                <tr>
                  <td className="bg-slate-50/70 p-4 text-xs font-semibold text-slate-600">
                    Address & Location
                  </td>
                  {props.map((p) => (
                    <td key={p._id} className="p-4 text-xs leading-5 text-slate-700">
                      {formatFullAddress(p)}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="bg-slate-50/70 p-4 text-xs font-semibold text-slate-600">
                    City / State / Pincode
                  </td>
                  {props.map((p) => (
                    <td key={p._id} className="p-4 text-xs text-slate-700">
                      {[p.city, p.state, p.pincode].filter(Boolean).join(", ") ||
                        "Not Available"}
                    </td>
                  ))}
                </tr>

                {/* Amenities Matrix */}
                {allAmenities.map((amenity) => (
                  <tr key={amenity}>
                    <td className="bg-slate-50/70 p-4 text-xs font-semibold text-slate-600">
                      {amenity}
                    </td>
                    {props.map((p) => {
                      const hasIt = (
                        metrics[String(p._id)]?.amenitiesNormalized || []
                      ).includes(amenity.toLowerCase());
                      return (
                        <td key={p._id} className="p-4">
                          {hasIt ? (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                              <Check size={15} /> Yes
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-xs text-slate-400">
                              <X size={14} /> No
                            </span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}

                {/* Metadata */}
                <tr>
                  <td className="bg-slate-50/70 p-4 text-xs font-semibold text-slate-600">
                    Status
                  </td>
                  {props.map((p) => (
                    <td key={p._id} className="p-4 capitalize text-emerald-700 font-semibold">
                      {valOrNA(p.status)}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="bg-slate-50/70 p-4 text-xs font-semibold text-slate-600">
                    Listed Date
                  </td>
                  {props.map((p) => (
                    <td key={p._id} className="p-4 text-xs text-slate-600">
                      {valOrNA(formatDate(p.createdAt))}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="bg-slate-50/70 p-4 text-xs font-semibold text-slate-600">
                    Owner
                  </td>
                  {props.map((p) => (
                    <td key={p._id} className="p-4 text-xs text-slate-700">
                      {valOrNA(p.owner?.name)}
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        )}

        {/* Saved Comparisons Section (Authenticated) */}
        {isAuthenticated && (
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="inline-flex items-center gap-2 text-lg font-bold text-slate-900">
              <FolderOpen size={19} className="text-blue-700" />
              Saved Comparisons
            </h2>

            {savedLoading ? (
              <div className="mt-4 h-20 animate-pulse rounded-xl bg-slate-100" />
            ) : visibleSavedList.length === 0 ? (
              <p className="mt-3 text-sm text-slate-500">
                You have no saved comparisons yet.
              </p>
            ) : (
              <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
                {visibleSavedList.map((item) => (
                  <div
                    key={item._id}
                    className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4"
                  >
                    {editingId === item._id ? (
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={editingTitle}
                          onChange={(e) => setEditingTitle(e.target.value)}
                          maxLength={80}
                          className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                        />
                        <button
                          type="button"
                          onClick={() => handleRenameSave(item._id)}
                          className="rounded-lg bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white"
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="text-sm font-bold text-slate-900">
                            {item.title}
                          </h3>
                          <p className="text-xs text-slate-500">
                            {item.properties.length} available{" "}
                            {item.properties.length === 1
                              ? "property"
                              : "properties"}
                            {item.unavailableCount > 0
                              ? ` · ${item.unavailableCount} unavailable`
                              : ""}
                            {" · "}
                            {formatDate(item.updatedAt)}
                          </p>
                        </div>

                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingId(item._id);
                              setEditingTitle(item.title);
                            }}
                            aria-label={`Rename ${item.title}`}
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200 hover:text-slate-800"
                          >
                            <Pencil size={14} />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(item._id)}
                            aria-label={`Delete ${item.title}`}
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-red-100 hover:text-red-600"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>
                    )}

                    {confirmDeleteId === item._id ? (
                      <div className="flex items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                        <span>Delete this saved comparison?</span>
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="rounded bg-white px-2.5 py-1 font-semibold text-slate-700"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteSaved(item._id)}
                            className="rounded bg-red-600 px-2.5 py-1 font-semibold text-white"
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setSearchParams({ saved: item._id })}
                        className="inline-flex w-fit items-center gap-1.5 text-xs font-semibold text-blue-700 hover:underline"
                      >
                        Open Comparison
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        )}
      </div>
    </div>
  );
};

export default CompareProperties;
