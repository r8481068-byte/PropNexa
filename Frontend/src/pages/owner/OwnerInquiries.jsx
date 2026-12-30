import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Mail,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  Phone,
  MessageCircle,
  Building2,
  Clock,
} from "lucide-react";
import {
  getReceivedInquiries,
  updateInquiryStatus,
} from "../../services/inquiryService";
import {
  INQUIRY_STATUS_STYLES,
  formatDate,
  formatRelativeTime,
} from "../../components/buyer/propertyFormatters";

const STATUS_ACTIONS = [
  { key: "viewed", label: "Mark Viewed" },
  { key: "replied", label: "Mark Replied" },
  { key: "closed", label: "Close Inquiry" },
];

const FILTER_TABS = [
  { key: "", label: "All" },
  { key: "pending", label: "Pending" },
  { key: "viewed", label: "Viewed" },
  { key: "replied", label: "Replied" },
  { key: "closed", label: "Closed" },
];

const OwnerInquiries = () => {
  const [inquiries, setInquiries] = useState([]);
  const [statusFilter, setStatusFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  const loadInquiries = useCallback(async () => {
    try {
      const data = await getReceivedInquiries();
      setInquiries(data.inquiries || []);
      setError("");
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to load received inquiries."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const run = async () => {
      try {
        const data = await getReceivedInquiries();
        if (!active) return;
        setInquiries(data.inquiries || []);
        setError("");
      } catch (err) {
        if (!active) return;
        setError(
          err.response?.data?.message || "Unable to load received inquiries."
        );
      } finally {
        if (active) setLoading(false);
      }
    };
    run();
    return () => {
      active = false;
    };
  }, []);

  const handleManualRefresh = () => {
    setLoading(true);
    setError("");
    loadInquiries();
  };

  const handleStatusChange = async (inquiryId, nextStatus) => {
    setBusyId(inquiryId);
    setError("");
    setFeedback("");
    try {
      await updateInquiryStatus(inquiryId, nextStatus);
      setInquiries((prev) =>
        prev.map((item) =>
          item._id === inquiryId ? { ...item, status: nextStatus } : item
        )
      );
      setFeedback(`Inquiry marked as "${nextStatus}".`);
    } catch (err) {
      setError(
        err.response?.data?.message || "Failed to update inquiry status."
      );
    } finally {
      setBusyId(null);
    }
  };

  const filtered = statusFilter
    ? inquiries.filter((i) => i.status === statusFilter)
    : inquiries;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E9E5DE] pb-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#B59A70]">
            Buyer Leads
          </p>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-[#252525]">
            Received Inquiries
          </h1>
          <p className="mt-1 text-sm text-[#777777]">
            Review questions submitted on your properties and keep inquiry statuses updated.
          </p>
        </div>

        <button
          type="button"
          onClick={handleManualRefresh}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-lg border border-[#E9E5DE] bg-[#FFFFFF] px-4 py-2 text-xs font-semibold text-[#252525] transition hover:border-[#B59A70] disabled:opacity-50"
        >
          <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
          Refresh
        </button>
      </div>

      {feedback && (
        <div className="mt-5 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <CheckCircle2 size={16} />
          <span>{feedback}</span>
        </div>
      )}
      {error && (
        <div className="mt-5 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          <AlertCircle size={16} />
          <span>{error}</span>
        </div>
      )}

      {/* Filter Tabs */}
      <div className="mt-6 flex flex-wrap gap-2">
        {FILTER_TABS.map((tab) => {
          const count = tab.key
            ? inquiries.filter((i) => i.status === tab.key).length
            : inquiries.length;
          const active = statusFilter === tab.key;
          return (
            <button
              key={tab.label}
              type="button"
              onClick={() => setStatusFilter(tab.key)}
              className={`inline-flex items-center gap-2 rounded-full border px-4 py-1.5 text-xs font-semibold transition ${
                active
                  ? "border-[#252525] bg-[#252525] text-white"
                  : "border-[#E9E5DE] bg-[#FFFFFF] text-[#777777] hover:border-[#B59A70]"
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                  active ? "bg-white/20 text-white" : "bg-[#F2EEE6] text-[#252525]"
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Inquiries List */}
      {loading ? (
        <div className="mt-6 space-y-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-36 animate-pulse rounded-2xl bg-[#F7F5F0]" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-dashed border-[#E9E5DE] bg-[#F7F5F0]/60 px-6 py-16 text-center">
          <Mail size={30} className="mx-auto text-[#B59A70]" />
          <h2 className="mt-3 font-display text-xl font-bold text-[#252525]">
            No Inquiries Found
          </h2>
          <p className="mt-1 text-sm text-[#777777]">
            {statusFilter
              ? `You currently have no "${statusFilter}" inquiries.`
              : "When buyers submit an inquiry on your approved listings, it will appear here."}
          </p>
        </div>
      ) : (
        <div className="mt-6 space-y-4">
          {filtered.map((inq) => {
            const badgeClass =
              INQUIRY_STATUS_STYLES[inq.status] ||
              "bg-[#F7F5F0] text-[#777777] border-[#E9E5DE]";
            return (
              <article
                key={inq._id}
                className="rounded-2xl border border-[#E9E5DE] bg-[#FFFFFF] p-5 transition hover:border-[#B59A70]"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold capitalize ${badgeClass}`}
                      >
                        {inq.status}
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs text-[#777777]">
                        <Clock size={12} />
                        {formatRelativeTime(inq.createdAt)} · {formatDate(inq.createdAt)}
                      </span>
                    </div>

                    <h2 className="mt-2 font-display text-lg font-bold text-[#252525]">
                      {inq.buyer?.name || inq.name || "Interested Buyer"}
                    </h2>

                    <div className="mt-1 flex flex-wrap items-center gap-4 text-xs text-[#777777]">
                      {inq.email && (
                        <a
                          href={`mailto:${inq.email}`}
                          className="inline-flex items-center gap-1 hover:text-[#B59A70]"
                        >
                          <Mail size={13} className="text-[#B59A70]" />
                          {inq.email}
                        </a>
                      )}
                      {inq.phone && (
                        <a
                          href={`tel:${inq.phone}`}
                          className="inline-flex items-center gap-1 hover:text-[#B59A70]"
                        >
                          <Phone size={13} className="text-[#B59A70]" />
                          {inq.phone}
                        </a>
                      )}
                    </div>
                  </div>

                  {inq.property && (
                    <Link
                      to={`/properties/${inq.property._id}`}
                      className="flex shrink-0 items-center gap-2.5 rounded-xl border border-[#E9E5DE] bg-[#F7F5F0] px-3 py-2 text-xs transition hover:border-[#B59A70]"
                    >
                      <Building2 size={15} className="text-[#B59A70]" />
                      <div className="max-w-[200px]">
                        <p className="truncate font-semibold text-[#252525]">
                          {inq.property.title}
                        </p>
                        <p className="truncate text-[11px] text-[#777777]">
                          {inq.property.city}, {inq.property.state}
                        </p>
                      </div>
                    </Link>
                  )}
                </div>

                <p className="mt-4 rounded-xl border border-[#E9E5DE] bg-[#F7F5F0]/60 px-4 py-3 text-sm leading-relaxed text-[#252525]">
                  {inq.message}
                </p>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#E9E5DE] pt-3.5">
                  <div className="flex flex-wrap items-center gap-2">
                    {STATUS_ACTIONS.map((action) => (
                      <button
                        key={action.key}
                        type="button"
                        disabled={busyId === inq._id || inq.status === action.key}
                        onClick={() => handleStatusChange(inq._id, action.key)}
                        className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition disabled:opacity-40 ${
                          inq.status === action.key
                            ? "border-[#B59A70] bg-[#F2EEE6] text-[#252525]"
                            : "border-[#E9E5DE] bg-[#FFFFFF] text-[#252525] hover:border-[#B59A70]"
                        }`}
                      >
                        {action.label}
                      </button>
                    ))}
                  </div>

                  <Link
                    to="/chat"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#252525] px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-[#B59A70]"
                  >
                    <MessageCircle size={13} />
                    Open Chat
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default OwnerInquiries;
