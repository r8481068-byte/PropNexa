import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  MessageSquare,
  MessageCircle,
  RefreshCw,
  AlertCircle,
  MapPin,
  Calendar,
  ArrowRight,
  Search,
  ImageOff,
} from "lucide-react";

import { getMyInquiries } from "../../services/inquiryService";
import { createOrGetConversation } from "../../services/chatService";
import {
  formatDate,
  formatLocation,
  formatPrice,
  INQUIRY_STATUS_STYLES,
} from "../../components/buyer/propertyFormatters";

const BuyerInquiries = () => {
  const navigate = useNavigate();
  const [inquiries, setInquiries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [chatBusyId, setChatBusyId] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const handleOpenChat = async (inquiryId) => {
    setChatBusyId(inquiryId);
    setError("");
    try {
      const data = await createOrGetConversation({ inquiryId });
      const convId = data?.conversation?._id;
      if (convId) navigate(`/chat/${convId}`);
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to open chat for this inquiry."
      );
    } finally {
      setChatBusyId(null);
    }
  };

  useEffect(() => {
    let active = true;

    const loadInquiries = async () => {
      try {
        const data = await getMyInquiries();
        if (!active) return;

        setInquiries(data.inquiries || []);
        setError("");
      } catch (err) {
        if (!active) return;
        setError(
          err.response?.data?.message ||
            "Unable to load your inquiries. Please try again."
        );
      } finally {
        if (active) setLoading(false);
      }
    };

    loadInquiries();

    return () => {
      active = false;
    };
  }, [refreshKey]);

  const handleRefresh = () => {
    setLoading(true);
    setError("");
    setRefreshKey((prev) => prev + 1);
  };

  return (
    <div className="min-h-screen bg-slate-50 pb-16">
      <section className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
                <MessageSquare size={13} />
                Inquiry History
              </span>

              <h1 className="mt-3 text-3xl font-bold tracking-tight text-slate-900">
                My Inquiries
              </h1>

              <p className="mt-1.5 text-sm text-slate-600">
                Track messages you have sent to property owners and their status.
              </p>
            </div>

            <button
              type="button"
              onClick={handleRefresh}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 disabled:opacity-50"
            >
              <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
              Refresh
            </button>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-4 pt-8 sm:px-6 lg:px-8">
        {loading && (
          <div className="space-y-4">
            {Array.from({ length: 3 }).map((_, idx) => (
              <div
                key={idx}
                className="h-36 animate-pulse rounded-2xl border border-slate-200 bg-white p-5"
              />
            ))}
          </div>
        )}

        {!loading && error && (
          <div className="flex flex-col items-center rounded-2xl border border-red-200 bg-red-50 px-6 py-10 text-center">
            <AlertCircle size={28} className="text-red-600" />
            <p className="mt-3 text-sm font-semibold text-red-800">{error}</p>
            <button
              type="button"
              onClick={handleRefresh}
              className="mt-4 rounded-xl bg-red-600 px-5 py-2 text-sm font-semibold text-white hover:bg-red-700"
            >
              Try Again
            </button>
          </div>
        )}

        {!loading && !error && inquiries.length === 0 && (
          <div className="flex flex-col items-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
              <MessageSquare size={26} />
            </div>
            <h2 className="mt-4 text-lg font-semibold text-slate-900">
              No Inquiries Sent Yet
            </h2>
            <p className="mt-2 max-w-md text-sm text-slate-500">
              When you contact a property owner from a listing page, your inquiry
              and its status will appear here.
            </p>
            <Link
              to="/properties"
              className="mt-6 inline-flex items-center gap-2 rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-800"
            >
              <Search size={16} />
              Browse Properties
            </Link>
          </div>
        )}

        {!loading && !error && inquiries.length > 0 && (
          <div className="space-y-4">
            {inquiries.map((inquiry) => {
              const prop = inquiry.property;
              const imgUrl = prop?.images?.[0]?.url;
              const statusStyle =
                INQUIRY_STATUS_STYLES[inquiry.status] ||
                INQUIRY_STATUS_STYLES.pending;

              return (
                <article
                  key={inquiry._id}
                  className="overflow-hidden rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-blue-200"
                >
                  <div className="flex flex-col gap-5 md:flex-row">
                    {/* Thumbnail */}
                    <div className="h-32 w-full shrink-0 overflow-hidden rounded-xl bg-slate-100 md:h-28 md:w-44">
                      {imgUrl ? (
                        <img
                          src={imgUrl}
                          alt={prop?.title || "Property"}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-slate-400">
                          <ImageOff size={24} />
                        </div>
                      )}
                    </div>

                    {/* Details */}
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0">
                          <h2 className="truncate text-lg font-bold text-slate-900">
                            {prop?.title || "Property Listing"}
                          </h2>
                          {prop && (
                            <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-500">
                              <MapPin size={14} className="text-blue-600" />
                              {formatLocation(prop)} ·{" "}
                              <span className="font-semibold text-blue-700">
                                {formatPrice(prop.price, prop.listingType)}
                              </span>
                            </p>
                          )}
                        </div>

                        <span
                          className={`rounded-full border px-3 py-1 text-xs font-semibold capitalize ${statusStyle}`}
                        >
                          {inquiry.status}
                        </span>
                      </div>

                      <p className="mt-3 rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-700">
                        {inquiry.message}
                      </p>

                      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
                        <div className="flex flex-wrap items-center gap-4">
                          <span className="inline-flex items-center gap-1.5">
                            <Calendar size={13} />
                            Sent {formatDate(inquiry.createdAt)}
                          </span>
                          <span>
                            Owner:{" "}
                            <strong className="font-medium text-slate-700">
                              {inquiry.owner?.name || "Property Owner"}
                            </strong>
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-3">
                          <button
                            type="button"
                            disabled={chatBusyId === inquiry._id}
                            onClick={() => handleOpenChat(inquiry._id)}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 transition hover:bg-blue-100 disabled:opacity-50"
                          >
                            <MessageCircle size={13} />
                            {chatBusyId === inquiry._id
                              ? "Opening..."
                              : "Chat with Owner"}
                          </button>

                          {prop?._id && prop.status === "approved" && (
                            <Link
                              to={`/properties/${prop._id}`}
                              className="inline-flex items-center gap-1 font-semibold text-blue-700 hover:underline"
                            >
                              View Property
                              <ArrowRight size={13} />
                            </Link>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default BuyerInquiries;
