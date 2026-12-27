import { Link, useLocation } from "react-router-dom";
import { ArrowRight, Scale, Trash2, X } from "lucide-react";
import { useCompare } from "../../context/CompareContext";

const CompareBar = () => {
  const {
    selected,
    count,
    maxCompare,
    notice,
    removeCompare,
    clearCompare,
    dismissNotice,
  } = useCompare();
  const location = useLocation();

  const onComparePage = location.pathname === "/compare";
  const onAdminPage = location.pathname.startsWith("/admin");
  const onChatPage = location.pathname.startsWith("/chat");

  if (onAdminPage || onChatPage || (count === 0 && !notice.text)) return null;

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 px-3 pb-3 sm:px-6 sm:pb-4">
      <div className="mx-auto flex max-w-5xl flex-col gap-2">
        {notice.text && (
          <div
            role="status"
            className={`pointer-events-auto ml-auto flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold shadow-lg ${
              notice.type === "warning"
                ? "border-amber-200 bg-amber-50 text-amber-900"
                : notice.type === "success"
                ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                : "border-slate-200 bg-white text-slate-800"
            }`}
          >
            <span>{notice.text}</span>
            <button
              type="button"
              onClick={dismissNotice}
              aria-label="Dismiss notification"
              className="rounded p-0.5 hover:bg-black/5"
            >
              <X size={13} />
            </button>
          </div>
        )}

        {count > 0 && !onComparePage && (
          <div className="pointer-events-auto flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white/95 p-3 shadow-2xl backdrop-blur-sm sm:flex-row sm:items-center sm:justify-between sm:p-4">
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
                <Scale size={19} />
              </div>

              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-slate-900 sm:text-sm">
                  Compare Properties ({count}/{maxCompare})
                </p>

                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {selected.map((item) => (
                    <span
                      key={item._id}
                      className="inline-flex max-w-[160px] items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-medium text-slate-700"
                    >
                      <span className="truncate">{item.title}</span>
                      <button
                        type="button"
                        onClick={() => removeCompare(item._id)}
                        aria-label={`Remove ${item.title} from comparison`}
                        className="shrink-0 rounded-full p-0.5 text-slate-500 hover:bg-slate-200 hover:text-slate-900"
                      >
                        <X size={11} />
                      </button>
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={clearCompare}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-100 hover:text-red-600"
              >
                <Trash2 size={14} />
                Clear All
              </button>

              <Link
                to="/compare"
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-700 px-4 py-2 text-xs font-semibold text-white transition hover:bg-blue-800 sm:text-sm"
              >
                Compare Now
                <ArrowRight size={15} />
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default CompareBar;
