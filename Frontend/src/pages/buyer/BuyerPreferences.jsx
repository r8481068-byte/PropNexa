import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  MapPin,
  Pencil,
  Plus,
  RotateCcw,
  Save,
  SlidersHorizontal,
  Sparkles,
  X,
} from "lucide-react";

import {
  getBuyerPreferences,
  saveBuyerPreferences,
} from "../../services/userService";
import {
  BATHROOM_OPTIONS,
  BEDROOM_OPTIONS,
  COMMON_AMENITIES,
  FURNISHING_OPTIONS,
  LISTING_TYPES,
  PROPERTY_TYPES,
  formatDate,
  formatPrice,
} from "../../components/buyer/propertyFormatters";
import { useAuth } from "../../context/AuthContext";

const EMPTY_FORM = {
  preferredCities: [],
  preferredStates: [],
  preferredLocalities: [],
  listingType: "",
  minBudget: "",
  maxBudget: "",
  propertyTypes: [],
  bedrooms: "",
  bathrooms: "",
  furnishing: "",
  minArea: "",
  amenities: [],
};

const toFormState = (prefs) => ({
  preferredCities: Array.isArray(prefs?.preferredCities)
    ? [...prefs.preferredCities]
    : [],
  preferredStates: Array.isArray(prefs?.preferredStates)
    ? [...prefs.preferredStates]
    : [],
  preferredLocalities: Array.isArray(prefs?.preferredLocalities)
    ? [...prefs.preferredLocalities]
    : [],
  listingType: prefs?.listingType || "",
  minBudget:
    prefs?.minBudget !== null && prefs?.minBudget !== undefined
      ? String(prefs.minBudget)
      : "",
  maxBudget:
    prefs?.maxBudget !== null && prefs?.maxBudget !== undefined
      ? String(prefs.maxBudget)
      : "",
  propertyTypes: Array.isArray(prefs?.propertyTypes)
    ? [...prefs.propertyTypes]
    : [],
  bedrooms:
    prefs?.bedrooms !== null && prefs?.bedrooms !== undefined
      ? String(prefs.bedrooms)
      : "",
  bathrooms:
    prefs?.bathrooms !== null && prefs?.bathrooms !== undefined
      ? String(prefs.bathrooms)
      : "",
  furnishing: prefs?.furnishing || "",
  minArea:
    prefs?.minArea !== null && prefs?.minArea !== undefined
      ? String(prefs.minArea)
      : "",
  amenities: Array.isArray(prefs?.amenities) ? [...prefs.amenities] : [],
});

const labelForPropertyType = (value) =>
  PROPERTY_TYPES.find((t) => t.value === value)?.label || value;

const labelForFurnishing = (value) =>
  FURNISHING_OPTIONS.find((f) => f.value === value)?.label || value;

const formatBudgetHint = (value, listingType) => {
  if (value === "" || value === null || value === undefined) return "";
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0) return "";
  return formatPrice(num, listingType);
};

// Reusable multi-value chip input for cities, states, and localities
const LocationChipInput = ({
  id,
  label,
  placeholder,
  values,
  inputValue,
  onInputChange,
  onAdd,
  onRemove,
  disabled,
}) => {
  const handleKeyDown = (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      onAdd();
    }
  };

  return (
    <div className="space-y-2">
      <label htmlFor={id} className="block text-sm font-semibold text-slate-700">
        {label}
      </label>

      <div className="flex gap-2">
        <input
          id={id}
          type="text"
          value={inputValue}
          onChange={(e) => onInputChange(e.target.value)}
          onKeyDown={handleKeyDown}
          disabled={disabled}
          maxLength={80}
          placeholder={placeholder}
          className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100 disabled:bg-slate-50"
        />
        <button
          type="button"
          onClick={onAdd}
          disabled={disabled || !inputValue.trim()}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-3.5 py-2.5 text-sm font-semibold text-blue-700 transition hover:bg-blue-100 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Plus size={15} />
          Add
        </button>
      </div>

      {values.length > 0 && (
        <div className="flex flex-wrap gap-2 pt-1">
          {values.map((item) => (
            <span
              key={item}
              className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-800"
            >
              <MapPin size={12} className="shrink-0" />
              <span>{item}</span>
              {!disabled && (
                <button
                  type="button"
                  onClick={() => onRemove(item)}
                  aria-label={`Remove ${item}`}
                  className="rounded-full p-0.5 text-blue-600 transition hover:bg-blue-200/70 hover:text-blue-900"
                >
                  <X size={12} />
                </button>
              )}
            </span>
          ))}
        </div>
      )}
    </div>
  );
};

const BuyerPreferences = () => {
  const { user } = useAuth();

  const [savedPrefs, setSavedPrefs] = useState(null);
  const [hasPreferences, setHasPreferences] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [isEditing, setIsEditing] = useState(true);

  const [cityDraft, setCityDraft] = useState("");
  const [stateDraft, setStateDraft] = useState("");
  const [localityDraft, setLocalityDraft] = useState("");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [validationError, setValidationError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let active = true;

    const loadPreferences = async () => {
      try {
        const data = await getBuyerPreferences();
        if (!active) return;

        const prefs = data.preferences || {};
        const exists = Boolean(data.hasPreferences);
        setSavedPrefs(prefs);
        setHasPreferences(exists);
        setForm(toFormState(prefs));
        setIsEditing(!exists);
        setLoadError("");
      } catch (err) {
        if (!active) return;
        setLoadError(
          err.response?.data?.message ||
            "Unable to load your preferences. Please try again."
        );
      } finally {
        if (active) setLoading(false);
      }
    };

    loadPreferences();

    return () => {
      active = false;
    };
  }, [refreshKey]);

  const addChip = (field, rawValue, resetDraft) => {
    const trimmed = rawValue.trim();
    if (!trimmed) return;
    if (trimmed.length > 80) {
      setValidationError("Location names must be 80 characters or fewer.");
      return;
    }
    if (trimmed.includes("$") || trimmed.includes("[") || trimmed.includes("]")) {
      setValidationError("Location names cannot contain $, [, or ].");
      return;
    }

    setForm((prev) => {
      const current = prev[field];
      if (current.length >= 15) {
        setValidationError("You can add up to 15 entries per location field.");
        return prev;
      }
      if (current.some((item) => item.toLowerCase() === trimmed.toLowerCase())) {
        return prev;
      }
      setValidationError("");
      return { ...prev, [field]: [...current, trimmed] };
    });
    resetDraft("");
  };

  const removeChip = (field, value) => {
    setForm((prev) => ({
      ...prev,
      [field]: prev[field].filter((item) => item !== value),
    }));
  };

  const toggleMultiValue = (field, value) => {
    setForm((prev) => {
      const exists = prev[field].some(
        (item) => item.toLowerCase() === value.toLowerCase()
      );
      return {
        ...prev,
        [field]: exists
          ? prev[field].filter(
              (item) => item.toLowerCase() !== value.toLowerCase()
            )
          : [...prev[field], value],
      };
    });
    setValidationError("");
  };

  const handleResetForm = () => {
    setForm(EMPTY_FORM);
    setCityDraft("");
    setStateDraft("");
    setLocalityDraft("");
    setValidationError("");
    setSuccessMessage("");
  };

  const handleCancelEdit = () => {
    if (savedPrefs) {
      setForm(toFormState(savedPrefs));
    }
    setCityDraft("");
    setStateDraft("");
    setLocalityDraft("");
    setValidationError("");
    setSuccessMessage("");
    setIsEditing(false);
  };

  const validateBeforeSave = (payload) => {
    const minB = payload.minBudget;
    const maxB = payload.maxBudget;

    if (minB !== null && (!Number.isFinite(minB) || minB < 0)) {
      return "Minimum budget must be a valid non-negative number.";
    }
    if (maxB !== null && (!Number.isFinite(maxB) || maxB < 0)) {
      return "Maximum budget must be a valid non-negative number.";
    }
    if (minB !== null && maxB !== null && minB > maxB) {
      return "Minimum budget cannot exceed maximum budget.";
    }
    if (
      payload.bedrooms !== null &&
      (!Number.isInteger(payload.bedrooms) ||
        payload.bedrooms < 0 ||
        payload.bedrooms > 50)
    ) {
      return "Bedrooms must be a whole number between 0 and 50.";
    }
    if (
      payload.bathrooms !== null &&
      (!Number.isInteger(payload.bathrooms) ||
        payload.bathrooms < 0 ||
        payload.bathrooms > 50)
    ) {
      return "Bathrooms must be a whole number between 0 and 50.";
    }
    if (
      payload.minArea !== null &&
      (!Number.isFinite(payload.minArea) || payload.minArea < 0)
    ) {
      return "Minimum area must be a valid non-negative number.";
    }
    return "";
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setValidationError("");
    setSuccessMessage("");

    // Include any un-added location text typed into the inputs
    const mergeDraft = (list, draft) => {
      const trimmed = draft.trim();
      if (!trimmed) return list;
      if (list.some((item) => item.toLowerCase() === trimmed.toLowerCase())) {
        return list;
      }
      return [...list, trimmed];
    };

    const payload = {
      preferredCities: mergeDraft(form.preferredCities, cityDraft),
      preferredStates: mergeDraft(form.preferredStates, stateDraft),
      preferredLocalities: mergeDraft(form.preferredLocalities, localityDraft),
      listingType: form.listingType,
      minBudget: form.minBudget.trim() === "" ? null : Number(form.minBudget),
      maxBudget: form.maxBudget.trim() === "" ? null : Number(form.maxBudget),
      propertyTypes: form.propertyTypes,
      bedrooms: form.bedrooms === "" ? null : Number(form.bedrooms),
      bathrooms: form.bathrooms === "" ? null : Number(form.bathrooms),
      furnishing: form.furnishing,
      minArea: form.minArea.trim() === "" ? null : Number(form.minArea),
      amenities: form.amenities,
    };

    const errMsg = validateBeforeSave(payload);
    if (errMsg) {
      setValidationError(errMsg);
      return;
    }

    setSaving(true);
    try {
      const data = await saveBuyerPreferences(payload);
      const updated = data.preferences || {};
      const exists = Boolean(data.hasPreferences);
      setSavedPrefs(updated);
      setHasPreferences(exists);
      setForm(toFormState(updated));
      setCityDraft("");
      setStateDraft("");
      setLocalityDraft("");
      setSuccessMessage(
        data.message || "Your property preferences have been saved."
      );
      setIsEditing(false);
    } catch (err) {
      setValidationError(
        err.response?.data?.message ||
          "Unable to save your preferences. Please try again."
      );
    } finally {
      setSaving(false);
    }
  };

  const budgetUnitLabel =
    form.listingType === "rent"
      ? "₹ / month"
      : form.listingType === "sale"
      ? "₹ total price"
      : "₹ INR";

  return (
    <div className="min-h-screen bg-slate-50 pb-16">
      {/* Header */}
      <section className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
          <Link
            to="/buyer/dashboard"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-700 hover:underline"
          >
            <ArrowLeft size={16} />
            Back to Dashboard
          </Link>

          <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
                <Sparkles size={13} />
                Personalization Profile
              </div>
              <h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                Property Preferences
              </h1>
              <p className="mt-1.5 text-sm text-slate-600">
                Tell PropNexa what you are looking for,{" "}
                <span className="font-semibold text-slate-800">
                  {user?.name || "Buyer"}
                </span>
                . Your saved criteria will power personalized property
                recommendations.
              </p>
            </div>

            {!loading && !loadError && hasPreferences && !isEditing && (
              <button
                type="button"
                onClick={() => {
                  setSuccessMessage("");
                  setValidationError("");
                  setIsEditing(true);
                }}
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-800"
              >
                <Pencil size={15} />
                Edit Preferences
              </button>
            )}
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-4xl px-4 pt-8 sm:px-6 lg:px-8">
        {/* Loading Skeleton */}
        {loading && (
          <div className="space-y-4">
            {[1, 2, 3].map((item) => (
              <div
                key={item}
                className="h-36 animate-pulse rounded-2xl border border-slate-200 bg-white p-6"
              >
                <div className="h-5 w-40 rounded bg-slate-200" />
                <div className="mt-4 h-10 w-full rounded-xl bg-slate-100" />
              </div>
            ))}
          </div>
        )}

        {/* Load Error State */}
        {!loading && loadError && (
          <div
            role="alert"
            className="rounded-2xl border border-red-200 bg-red-50 p-6 text-center"
          >
            <AlertCircle size={28} className="mx-auto text-red-600" />
            <h2 className="mt-3 text-base font-semibold text-red-900">
              Could not load preferences
            </h2>
            <p className="mt-1 text-sm text-red-700">{loadError}</p>
            <button
              type="button"
              onClick={() => {
                setLoading(true);
                setLoadError("");
                setRefreshKey((prev) => prev + 1);
              }}
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-red-700"
            >
              <RotateCcw size={15} />
              Retry
            </button>
          </div>
        )}

        {/* Success Feedback */}
        {!loading && !loadError && successMessage && (
          <div
            role="status"
            className="mb-6 flex items-center gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50 px-5 py-3.5 text-sm font-medium text-emerald-800"
          >
            <CheckCircle2 size={18} className="shrink-0 text-emerald-600" />
            <span>{successMessage}</span>
          </div>
        )}

        {/* Validation / Save Error */}
        {!loading && !loadError && validationError && (
          <div
            role="alert"
            className="mb-6 flex items-center gap-2.5 rounded-2xl border border-red-200 bg-red-50 px-5 py-3.5 text-sm font-medium text-red-800"
          >
            <AlertCircle size={18} className="shrink-0 text-red-600" />
            <span>{validationError}</span>
          </div>
        )}

        {/* Empty / Default Info Banner */}
        {!loading && !loadError && !hasPreferences && (
          <div className="mb-6 rounded-2xl border border-amber-200 bg-amber-50/70 px-5 py-4 text-sm text-amber-900">
            <p className="font-semibold">No preferences saved yet</p>
            <p className="mt-0.5 text-amber-800">
              Fill out the fields you care about below — all sections are
              optional and can be updated anytime.
            </p>
          </div>
        )}

        {/* Saved Summary View */}
        {!loading && !loadError && hasPreferences && !isEditing && savedPrefs && (
          <div className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
              <div className="flex items-center gap-2 text-slate-900">
                <SlidersHorizontal size={18} className="text-blue-700" />
                <h2 className="text-lg font-bold">Saved Preferences</h2>
              </div>
              {savedPrefs.updatedAt && (
                <p className="text-xs text-slate-500">
                  Last updated {formatDate(savedPrefs.updatedAt)}
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Preferred Cities
                </p>
                <p className="mt-1 text-sm font-medium text-slate-800">
                  {savedPrefs.preferredCities?.length
                    ? savedPrefs.preferredCities.join(", ")
                    : "Any city"}
                </p>
              </div>

              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Preferred States
                </p>
                <p className="mt-1 text-sm font-medium text-slate-800">
                  {savedPrefs.preferredStates?.length
                    ? savedPrefs.preferredStates.join(", ")
                    : "Any state"}
                </p>
              </div>

              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Preferred Localities
                </p>
                <p className="mt-1 text-sm font-medium text-slate-800">
                  {savedPrefs.preferredLocalities?.length
                    ? savedPrefs.preferredLocalities.join(", ")
                    : "Any locality"}
                </p>
              </div>

              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Listing Type
                </p>
                <p className="mt-1 text-sm font-medium text-slate-800">
                  {savedPrefs.listingType === "rent"
                    ? "Rent"
                    : savedPrefs.listingType === "sale"
                    ? "Buy / Sale"
                    : "Not specified"}
                </p>
              </div>

              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Budget Range
                </p>
                <p className="mt-1 text-sm font-medium text-slate-800">
                  {savedPrefs.minBudget !== null || savedPrefs.maxBudget !== null
                    ? `${
                        savedPrefs.minBudget !== null
                          ? formatPrice(
                              savedPrefs.minBudget,
                              savedPrefs.listingType
                            )
                          : "No min"
                      } – ${
                        savedPrefs.maxBudget !== null
                          ? formatPrice(
                              savedPrefs.maxBudget,
                              savedPrefs.listingType
                            )
                          : "No max"
                      }`
                    : "Any budget"}
                </p>
              </div>

              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Property Types
                </p>
                <p className="mt-1 text-sm font-medium text-slate-800">
                  {savedPrefs.propertyTypes?.length
                    ? savedPrefs.propertyTypes
                        .map(labelForPropertyType)
                        .join(", ")
                    : "Any property type"}
                </p>
              </div>

              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Configuration
                </p>
                <p className="mt-1 text-sm font-medium text-slate-800">
                  {[
                    savedPrefs.bedrooms !== null
                      ? `${savedPrefs.bedrooms}+ BHK`
                      : null,
                    savedPrefs.bathrooms !== null
                      ? `${savedPrefs.bathrooms}+ Baths`
                      : null,
                    savedPrefs.minArea !== null
                      ? `${savedPrefs.minArea.toLocaleString("en-IN")}+ sqft`
                      : null,
                  ]
                    .filter(Boolean)
                    .join(" · ") || "Any size"}
                </p>
              </div>

              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Furnishing
                </p>
                <p className="mt-1 text-sm font-medium text-slate-800">
                  {savedPrefs.furnishing
                    ? labelForFurnishing(savedPrefs.furnishing)
                    : "Any furnishing"}
                </p>
              </div>
            </div>

            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Preferred Amenities
              </p>
              {savedPrefs.amenities?.length ? (
                <div className="mt-2 flex flex-wrap gap-2">
                  {savedPrefs.amenities.map((amenity) => (
                    <span
                      key={amenity}
                      className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800"
                    >
                      {amenity}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="mt-1 text-sm font-medium text-slate-800">
                  No specific amenities selected
                </p>
              )}
            </div>
          </div>
        )}

        {/* Editable Preferences Form */}
        {!loading && !loadError && isEditing && (
          <form onSubmit={handleSubmit} className="space-y-6" noValidate>
            {/* Section A: Location Preferences */}
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="text-lg font-bold text-slate-900">
                1. Preferred Locations
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Add one or more cities, states, or localities you prefer.
              </p>

              <div className="mt-5 grid grid-cols-1 gap-5">
                <LocationChipInput
                  id="pref-cities"
                  label="Preferred Cities"
                  placeholder="e.g., Noida, Greater Noida, Gurugram"
                  values={form.preferredCities}
                  inputValue={cityDraft}
                  onInputChange={setCityDraft}
                  onAdd={() =>
                    addChip("preferredCities", cityDraft, setCityDraft)
                  }
                  onRemove={(val) => removeChip("preferredCities", val)}
                  disabled={saving}
                />

                <LocationChipInput
                  id="pref-states"
                  label="Preferred States"
                  placeholder="e.g., Uttar Pradesh, Haryana, Delhi"
                  values={form.preferredStates}
                  inputValue={stateDraft}
                  onInputChange={setStateDraft}
                  onAdd={() =>
                    addChip("preferredStates", stateDraft, setStateDraft)
                  }
                  onRemove={(val) => removeChip("preferredStates", val)}
                  disabled={saving}
                />

                <LocationChipInput
                  id="pref-localities"
                  label="Preferred Localities"
                  placeholder="e.g., Sector 62, Alpha 1, Indiranagar"
                  values={form.preferredLocalities}
                  inputValue={localityDraft}
                  onInputChange={setLocalityDraft}
                  onAdd={() =>
                    addChip(
                      "preferredLocalities",
                      localityDraft,
                      setLocalityDraft
                    )
                  }
                  onRemove={(val) => removeChip("preferredLocalities", val)}
                  disabled={saving}
                />
              </div>
            </div>

            {/* Section B: Listing Type & Budget */}
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="text-lg font-bold text-slate-900">
                2. Listing Type & Budget
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Choose Buy/Sale or Rent so your budget uses the right unit
                (total purchase price vs. monthly rent).
              </p>

              <div className="mt-5 flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={() =>
                    setForm((prev) => ({ ...prev, listingType: "" }))
                  }
                  disabled={saving}
                  className={`rounded-xl border px-4 py-2 text-sm font-semibold transition ${
                    form.listingType === ""
                      ? "border-blue-600 bg-blue-50 text-blue-700"
                      : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  Either
                </button>
                {LISTING_TYPES.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() =>
                      setForm((prev) => ({
                        ...prev,
                        listingType: option.value,
                      }))
                    }
                    disabled={saving}
                    className={`rounded-xl border px-4 py-2 text-sm font-semibold transition ${
                      form.listingType === option.value
                        ? "border-blue-600 bg-blue-50 text-blue-700"
                        : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    {option.label}
                  </button>
                ))}
              </div>

              {!form.listingType &&
                (form.minBudget !== "" || form.maxBudget !== "") && (
                  <p className="mt-3 text-xs font-medium text-amber-700">
                    Tip: Select Buy / Sale or Rent above to avoid mixing total
                    sale prices with monthly rental budgets.
                  </p>
                )}

              <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="pref-min-budget"
                    className="block text-sm font-semibold text-slate-700"
                  >
                    Minimum Budget ({budgetUnitLabel})
                  </label>
                  <input
                    id="pref-min-budget"
                    type="number"
                    min="0"
                    step="any"
                    value={form.minBudget}
                    onChange={(e) => {
                      setForm((prev) => ({
                        ...prev,
                        minBudget: e.target.value,
                      }));
                      setValidationError("");
                    }}
                    disabled={saving}
                    placeholder={
                      form.listingType === "rent"
                        ? "e.g., 15000"
                        : "e.g., 4000000"
                    }
                    className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100 disabled:bg-slate-50"
                  />
                  {formatBudgetHint(form.minBudget, form.listingType) && (
                    <p className="mt-1 text-xs text-slate-500">
                      {formatBudgetHint(form.minBudget, form.listingType)}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="pref-max-budget"
                    className="block text-sm font-semibold text-slate-700"
                  >
                    Maximum Budget ({budgetUnitLabel})
                  </label>
                  <input
                    id="pref-max-budget"
                    type="number"
                    min="0"
                    step="any"
                    value={form.maxBudget}
                    onChange={(e) => {
                      setForm((prev) => ({
                        ...prev,
                        maxBudget: e.target.value,
                      }));
                      setValidationError("");
                    }}
                    disabled={saving}
                    placeholder={
                      form.listingType === "rent"
                        ? "e.g., 35000"
                        : "e.g., 8500000"
                    }
                    className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100 disabled:bg-slate-50"
                  />
                  {formatBudgetHint(form.maxBudget, form.listingType) && (
                    <p className="mt-1 text-xs text-slate-500">
                      {formatBudgetHint(form.maxBudget, form.listingType)}
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* Section C: Property Specifications */}
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="text-lg font-bold text-slate-900">
                3. Property Type & Specifications
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Select one or more property types and minimum size preferences.
              </p>

              <div className="mt-5">
                <p className="text-sm font-semibold text-slate-700">
                  Property Types
                </p>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {PROPERTY_TYPES.map((type) => {
                    const selected = form.propertyTypes.includes(type.value);
                    return (
                      <button
                        key={type.value}
                        type="button"
                        onClick={() =>
                          toggleMultiValue("propertyTypes", type.value)
                        }
                        disabled={saving}
                        aria-pressed={selected}
                        className={`rounded-xl border px-3.5 py-2 text-sm font-semibold transition ${
                          selected
                            ? "border-blue-600 bg-blue-50 text-blue-700"
                            : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                        }`}
                      >
                        {type.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <label
                    htmlFor="pref-bedrooms"
                    className="block text-sm font-semibold text-slate-700"
                  >
                    Bedrooms
                  </label>
                  <select
                    id="pref-bedrooms"
                    value={form.bedrooms}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, bedrooms: e.target.value }))
                    }
                    disabled={saving}
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                  >
                    {BEDROOM_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="pref-bathrooms"
                    className="block text-sm font-semibold text-slate-700"
                  >
                    Bathrooms
                  </label>
                  <select
                    id="pref-bathrooms"
                    value={form.bathrooms}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        bathrooms: e.target.value,
                      }))
                    }
                    disabled={saving}
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                  >
                    {BATHROOM_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="pref-furnishing"
                    className="block text-sm font-semibold text-slate-700"
                  >
                    Furnishing
                  </label>
                  <select
                    id="pref-furnishing"
                    value={form.furnishing}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        furnishing: e.target.value,
                      }))
                    }
                    disabled={saving}
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                  >
                    {FURNISHING_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="pref-min-area"
                    className="block text-sm font-semibold text-slate-700"
                  >
                    Min Area (sqft)
                  </label>
                  <input
                    id="pref-min-area"
                    type="number"
                    min="0"
                    step="any"
                    value={form.minArea}
                    onChange={(e) => {
                      setForm((prev) => ({ ...prev, minArea: e.target.value }));
                      setValidationError("");
                    }}
                    disabled={saving}
                    placeholder="e.g., 1000"
                    className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100 disabled:bg-slate-50"
                  />
                </div>
              </div>
            </div>

            {/* Section D: Amenities */}
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="text-lg font-bold text-slate-900">
                4. Preferred Amenities
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Pick the amenities that matter most to you.
              </p>

              <div className="mt-4 flex flex-wrap gap-2">
                {COMMON_AMENITIES.map((amenity) => {
                  const selected = form.amenities.some(
                    (item) => item.toLowerCase() === amenity.toLowerCase()
                  );
                  return (
                    <button
                      key={amenity}
                      type="button"
                      onClick={() => toggleMultiValue("amenities", amenity)}
                      disabled={saving}
                      aria-pressed={selected}
                      className={`rounded-full border px-4 py-2 text-sm font-semibold transition ${
                        selected
                          ? "border-emerald-600 bg-emerald-50 text-emerald-800"
                          : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                      }`}
                    >
                      {amenity}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Action Bar */}
            <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
              <button
                type="button"
                onClick={handleResetForm}
                disabled={saving}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
              >
                <RotateCcw size={15} />
                Reset Form
              </button>

              <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center">
                {hasPreferences && (
                  <button
                    type="button"
                    onClick={handleCancelEdit}
                    disabled={saving}
                    className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
                  >
                    Cancel
                  </button>
                )}

                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-700 px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <Save size={16} />
                  {saving ? "Saving..." : "Save Preferences"}
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

export default BuyerPreferences;
