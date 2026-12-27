import { useEffect, useState } from "react";
import {
  AlertCircle,
  BarChart3,
  Info,
  RotateCcw,
  TrendingUp,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { getPropertyEstimation } from "../../services/comparisonService";
import { formatDate, formatPrice } from "../buyer/propertyFormatters";

const CONFIDENCE_STYLES = {
  high: "bg-emerald-50 text-emerald-700 border-emerald-200",
  medium: "bg-blue-50 text-blue-700 border-blue-200",
  low: "bg-amber-50 text-amber-800 border-amber-200",
  none: "bg-slate-100 text-slate-600 border-slate-200",
};

const PriceEstimationSection = ({ propertyId, listingType, listedPrice }) => {
  const [estimation, setEstimation] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    let active = true;

    const load = async () => {
      try {
        const data = await getPropertyEstimation(propertyId);
        if (!active) return;
        setEstimation(data.estimation || null);
        setError("");
      } catch (err) {
        if (!active) return;
        setError(
          err.response?.data?.message ||
            "Unable to compute an indicative estimate right now."
        );
      } finally {
        if (active) setLoading(false);
      }
    };

    if (propertyId) load();

    return () => {
      active = false;
    };
  }, [propertyId, retryKey]);

  const isRent = listingType === "rent";
  const chartData =
    estimation?.status === "estimated"
      ? [
          ...(estimation.comparables || []).slice(0, 5).map((comp, idx) => ({
            label: `Comp ${idx + 1}`,
            rate: comp.ratePerSqft,
            isTarget: false,
          })),
          {
            label: "Est. Rate",
            rate: estimation.estimatedRatePerSqft,
            isTarget: true,
          },
        ]
      : [];

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="inline-flex items-center gap-2 text-lg font-bold text-slate-900">
            <TrendingUp size={20} className="text-blue-700" />
            {isRent
              ? "Indicative Monthly Rent Estimate"
              : "Indicative Sale Price Estimate"}
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Data-driven estimate from comparable approved {isRent ? "rental" : "sale"} listings normalized to sqft.
          </p>
        </div>

        {estimation && estimation.confidence && (
          <span
            className={`rounded-full border px-3 py-1 text-xs font-semibold capitalize ${
              CONFIDENCE_STYLES[estimation.confidence] || CONFIDENCE_STYLES.none
            }`}
          >
            {estimation.confidence === "none"
              ? "Insufficient Data"
              : `${estimation.confidence} data confidence`}
          </span>
        )}
      </div>

      {loading && (
        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-20 animate-pulse rounded-xl bg-slate-100"
            />
          ))}
        </div>
      )}

      {!loading && error && (
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          <span className="inline-flex items-center gap-2">
            <AlertCircle size={16} className="shrink-0 text-red-600" />
            {error}
          </span>
          <button
            type="button"
            onClick={() => {
              setLoading(true);
              setError("");
              setRetryKey((k) => k + 1);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700"
          >
            <RotateCcw size={13} />
            Retry
          </button>
        </div>
      )}

      {!loading && !error && estimation?.status === "insufficient_data" && (
        <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50/70 p-4 text-sm text-amber-900">
          <div className="flex items-start gap-2.5">
            <Info size={18} className="mt-0.5 shrink-0 text-amber-700" />
            <div>
              <p className="font-semibold">Insufficient Comparable Data</p>
              <p className="mt-1 text-xs leading-5 text-amber-800">
                {estimation.explanation}
              </p>
            </div>
          </div>
        </div>
      )}

      {!loading && !error && estimation?.status === "estimated" && (
        <div className="mt-5 space-y-5">
          {/* Range Cards */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <p className="text-xs font-medium text-slate-500">
                Estimated Range
              </p>
              <p className="mt-1 text-base font-bold text-slate-900">
                {formatPrice(estimation.estimatedMin, listingType)} –{" "}
                {formatPrice(estimation.estimatedMax, listingType)}
              </p>
            </div>

            <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-4">
              <p className="text-xs font-medium text-blue-700">
                Indicative Midpoint
              </p>
              <p className="mt-1 text-lg font-bold text-blue-800">
                {formatPrice(estimation.estimatedMid, listingType)}
              </p>
              {Number.isFinite(Number(listedPrice)) && (
                <p className="mt-0.5 text-[11px] text-slate-600">
                  Listed: {formatPrice(listedPrice, listingType)}
                </p>
              )}
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <p className="text-xs font-medium text-slate-500">
                Rate per sqft ({estimation.comparableCount} comps)
              </p>
              <p className="mt-1 text-base font-bold text-slate-900">
                ₹{estimation.estimatedRatePerSqft.toLocaleString("en-IN")} / sqft
                {isRent ? " / mo" : ""}
              </p>
              {estimation.dataFreshness && (
                <p className="mt-0.5 text-[11px] text-slate-500">
                  Data updated {formatDate(estimation.dataFreshness)}
                </p>
              )}
            </div>
          </div>

          <p className="text-xs leading-5 text-slate-700">
            {estimation.explanation}
          </p>

          {/* Truthful Recharts Comparable Rate Distribution */}
          {chartData.length >= 3 && (
            <div className="rounded-xl border border-slate-100 bg-slate-50/60 p-4">
              <p className="mb-3 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                <BarChart3 size={14} className="text-blue-700" />
                Comparable Rate Distribution (₹ / sqft{isRent ? " / mo" : ""})
              </p>
              <div className="h-52 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={chartData}
                    margin={{ top: 8, right: 12, left: 0, bottom: 4 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} width={58} />
                    <Tooltip
                      formatter={(val) => [
                        `₹${Number(val).toLocaleString("en-IN")} / sqft${
                          isRent ? " / mo" : ""
                        }`,
                        "Rate",
                      ]}
                    />
                    <Bar dataKey="rate" radius={[6, 6, 0, 0]}>
                      {chartData.map((entry, idx) => (
                        <Cell
                          key={`cell-${idx}`}
                          fill={entry.isTarget ? "#1d4ed8" : "#94a3b8"}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {/* Factors & Limitations */}
          <div className="grid grid-cols-1 gap-4 text-xs sm:grid-cols-2">
            <div>
              <p className="font-semibold text-slate-800">Factors Considered</p>
              <ul className="mt-1.5 list-disc space-y-1 pl-4 text-slate-600">
                {(estimation.factors || []).map((f, i) => (
                  <li key={i}>{f}</li>
                ))}
              </ul>
            </div>
            <div>
              <p className="font-semibold text-slate-800">Limitations</p>
              <ul className="mt-1.5 list-disc space-y-1 pl-4 text-slate-600">
                {(estimation.limitations || []).map((l, i) => (
                  <li key={i}>{l}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* Mandatory Honest Disclaimer */}
      <p className="mt-5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-[11px] leading-4 text-slate-500">
        {estimation?.disclaimer ||
          "PropNexa provides indicative estimates based on available listing data. These estimates are not professional property valuations, guaranteed market prices, or financial advice. Actual transaction values may differ."}
      </p>
    </section>
  );
};

export default PriceEstimationSection;
