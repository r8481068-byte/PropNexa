import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeft,
  Clock,
  Save,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";
import {
  addBlockedDate,
  getMyAvailability,
  removeBlockedDate,
  saveMyAvailability,
} from "../services/availabilityService";
import AvailabilityEditor from "../components/appointments/AvailabilityEditor";
import BlockedDatesManager from "../components/appointments/BlockedDatesManager";

const TIMEZONES = [
  "Asia/Kolkata",
  "UTC",
  "Asia/Dubai",
  "Europe/London",
  "America/New_York",
  "America/Los_Angeles",
];

const OwnerAvailability = () => {
  const [availability, setAvailability] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    let active = true;
    getMyAvailability()
      .then((d) => {
        if (!active) return;
        setAvailability(d.availability);
      })
      .catch((err) => {
        if (!active) return;
        setError(err.response?.data?.message || "Failed to load availability.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSave = async () => {
    if (!availability) return;
    setSaving(true);
    setError("");
    setSuccess("");
    try {
      const res = await saveMyAvailability({
        timezone: availability.timezone,
        slotDurationMinutes: Number(availability.slotDurationMinutes),
        minAdvanceHours: Number(availability.minAdvanceHours),
        maxAdvanceDays: Number(availability.maxAdvanceDays),
        dailyLimit: Number(availability.dailyLimit),
        weeklySchedule: availability.weeklySchedule,
      });
      setAvailability(res.availability);
      setSuccess("Availability schedule saved successfully.");
    } catch (err) {
      setError(
        err.response?.data?.message || "Failed to save availability settings."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleAddBlock = async (payload) => {
    setSaving(true);
    setError("");
    setSuccess("");
    try {
      const res = await addBlockedDate(payload);
      setAvailability(res.availability);
      setSuccess("Blocked date added.");
      return true;
    } catch (err) {
      setError(err.response?.data?.message || "Failed to add blocked date.");
      return false;
    } finally {
      setSaving(false);
    }
  };

  const handleRemoveBlock = async (blockId) => {
    setSaving(true);
    setError("");
    setSuccess("");
    try {
      const res = await removeBlockedDate(blockId);
      setAvailability(res.availability);
      setSuccess("Blocked date removed.");
    } catch (err) {
      setError(err.response?.data?.message || "Failed to remove blocked date.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 pb-16">
      <section className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
          <Link
            to="/owner/appointments"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-700 hover:underline"
          >
            <ArrowLeft size={15} />
            Back to Appointments
          </Link>

          <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
                <Clock size={22} />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">
                  Availability Management
                </h1>
                <p className="text-sm text-slate-600">
                  Configure recurring visit hours, slot duration, booking limits, and blocked dates.
                </p>
              </div>
            </div>

            <button
              type="button"
              disabled={loading || saving || !availability}
              onClick={handleSave}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
            >
              <Save size={15} />
              {saving ? "Saving..." : "Save Schedule"}
            </button>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-5xl space-y-6 px-4 pt-8 sm:px-6 lg:px-8">
        {error && (
          <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
            <AlertCircle size={16} />
            <span>{error}</span>
          </div>
        )}
        {success && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
            <CheckCircle2 size={16} />
            <span>{success}</span>
          </div>
        )}

        {loading || !availability ? (
          <div className="h-64 animate-pulse rounded-2xl border border-slate-200 bg-white" />
        ) : (
          <>
            {/* Rules */}
            <div className="grid grid-cols-1 gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:grid-cols-2 lg:grid-cols-5">
              <div>
                <label className="block text-xs font-bold text-slate-500">
                  Timezone
                </label>
                <select
                  value={availability.timezone}
                  onChange={(e) =>
                    setAvailability((p) => ({ ...p, timezone: e.target.value }))
                  }
                  className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  {TIMEZONES.map((tz) => (
                    <option key={tz} value={tz}>
                      {tz}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-500">
                  Slot Duration
                </label>
                <select
                  value={availability.slotDurationMinutes}
                  onChange={(e) =>
                    setAvailability((p) => ({
                      ...p,
                      slotDurationMinutes: Number(e.target.value),
                    }))
                  }
                  className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value={30}>30 minutes</option>
                  <option value={45}>45 minutes</option>
                  <option value={60}>60 minutes</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-500">
                  Min Advance (hrs)
                </label>
                <input
                  type="number"
                  min={0}
                  max={168}
                  value={availability.minAdvanceHours}
                  onChange={(e) =>
                    setAvailability((p) => ({
                      ...p,
                      minAdvanceHours: Number(e.target.value),
                    }))
                  }
                  className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-500">
                  Max Advance (days)
                </label>
                <input
                  type="number"
                  min={1}
                  max={90}
                  value={availability.maxAdvanceDays}
                  onChange={(e) =>
                    setAvailability((p) => ({
                      ...p,
                      maxAdvanceDays: Number(e.target.value),
                    }))
                  }
                  className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-500">
                  Daily Limit
                </label>
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={availability.dailyLimit}
                  onChange={(e) =>
                    setAvailability((p) => ({
                      ...p,
                      dailyLimit: Number(e.target.value),
                    }))
                  }
                  className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            {/* Weekly Schedule */}
            <div>
              <h2 className="mb-3 text-lg font-bold text-slate-900">
                Weekly Recurring Schedule
              </h2>
              <AvailabilityEditor
                schedule={availability.weeklySchedule || []}
                onChange={(nextSchedule) =>
                  setAvailability((p) => ({ ...p, weeklySchedule: nextSchedule }))
                }
              />
            </div>

            {/* Blocked Dates */}
            <BlockedDatesManager
              blockedDates={availability.blockedDates || []}
              onAdd={handleAddBlock}
              onRemove={handleRemoveBlock}
              busy={saving}
            />
          </>
        )}
      </div>
    </div>
  );
};

export default OwnerAvailability;
