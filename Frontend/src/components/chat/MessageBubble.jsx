import { Check, CheckCheck } from "lucide-react";

const formatMsgTime = (value) => {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
  });
};

const MessageBubble = ({ message, isOwn }) => {
  const status = message.status || "sent";

  return (
    <div className={`flex ${isOwn ? "justify-end" : "justify-start"}`}>
      <div
        className={`max-w-[82%] rounded-2xl px-3.5 py-2.5 shadow-2xs sm:max-w-[72%] ${
          isOwn
            ? "rounded-br-md bg-blue-700 text-white"
            : "rounded-bl-md border border-slate-200 bg-white text-slate-900"
        }`}
      >
        <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">
          {message.message}
        </p>

        <div
          className={`mt-1 flex items-center justify-end gap-1 text-[10px] ${
            isOwn ? "text-blue-100" : "text-slate-400"
          }`}
        >
          <span>{formatMsgTime(message.createdAt)}</span>
          {isOwn && (
            <span
              aria-label={`Message ${status}`}
              className="inline-flex items-center"
            >
              {status === "read" ? (
                <CheckCheck size={13} className="text-sky-200" />
              ) : status === "delivered" ? (
                <CheckCheck size={13} className="text-blue-200" />
              ) : (
                <Check size={13} className="text-blue-200" />
              )}
            </span>
          )}
        </div>
      </div>
    </div>
  );
};

export default MessageBubble;
