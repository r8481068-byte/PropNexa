import { Link } from "react-router-dom";
import { MapPin, ExternalLink, ImageOff } from "lucide-react";
import { formatLocation, formatPrice } from "../buyer/propertyFormatters";

const PropertyChatCard = ({ property, inquiry }) => {
  if (!property) return null;
  const imgUrl = property.images?.[0]?.url;

  return (
    <div className="flex items-center gap-3 border-b border-slate-200 bg-slate-50/90 px-4 py-2.5">
      <div className="h-11 w-14 shrink-0 overflow-hidden rounded-lg bg-slate-200">
        {imgUrl ? (
          <img
            src={imgUrl}
            alt={property.title || "Property"}
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-slate-400">
            <ImageOff size={16} />
          </div>
        )}
      </div>

      <div className="min-w-0 flex-1">
        <p className="truncate text-xs font-bold text-slate-900 sm:text-sm">
          {property.title}
        </p>
        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-600">
          <span className="inline-flex items-center gap-0.5">
            <MapPin size={11} className="text-blue-600" />
            {formatLocation(property)}
          </span>
          <span className="font-semibold text-blue-700">
            {formatPrice(property.price, property.listingType)}
          </span>
          {inquiry?.status && (
            <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold capitalize text-indigo-700">
              Inquiry: {inquiry.status}
            </span>
          )}
        </div>
      </div>

      {property._id && property.status === "approved" && (
        <Link
          to={`/properties/${property._id}`}
          className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-blue-700 transition hover:bg-blue-50"
        >
          <span className="hidden sm:inline">View</span>
          <ExternalLink size={12} />
        </Link>
      )}
    </div>
  );
};

export default PropertyChatCard;
