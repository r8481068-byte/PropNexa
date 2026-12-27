import { useCallback, useEffect, useRef } from "react";
import {
  ArrowLeft,
  Archive,
  ArchiveRestore,
  MessageSquare,
  AlertCircle,
  Loader2,
} from "lucide-react";
import PropertyChatCard from "./PropertyChatCard";
import MessageBubble from "./MessageBubble";
import MessageInput from "./MessageInput";

const ChatWindow = ({
  conversation,
  currentUserId,
  messages,
  loadingMessages,
  hasMore,
  loadingOlder,
  typingUserName,
  error,
  isOtherOnline,
  onBack,
  onLoadOlder,
  onSendMessage,
  onTypingChange,
  onToggleArchive,
}) => {
  const scrollContainerRef = useRef(null);
  const prevLengthRef = useRef(0);

  const scrollToBottom = useCallback(() => {
    const el = scrollContainerRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, []);

  // Scroll message container directly without scrolling the outer window
  useEffect(() => {
    const prevLen = prevLengthRef.current;
    prevLengthRef.current = messages.length;
    if (!conversation?._id) return;
    if (prevLen === 0 || messages.length === prevLen + 1) {
      scrollToBottom();
    }
  }, [messages.length, conversation?._id, scrollToBottom]);

  useEffect(() => {
    prevLengthRef.current = 0;
  }, [conversation?._id]);

  if (!conversation) {
    return (
      <div className="flex h-full flex-col items-center justify-center bg-slate-50 px-6 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
          <MessageSquare size={30} />
        </div>
        <h3 className="mt-4 text-lg font-bold text-slate-900">
          Select a conversation
        </h3>
        <p className="mt-1.5 max-w-sm text-sm text-slate-500">
          Choose a thread from the inbox to chat in real time with buyers or
          property owners.
        </p>
      </div>
    );
  }

  const other = conversation.otherParticipant;
  const archived = Boolean(conversation.isArchived);

  return (
    <div className="flex h-full min-h-0 min-w-0 flex-col overflow-hidden bg-slate-50">
      {/* Header */}
      <div className="flex items-center justify-between gap-3 border-b border-slate-200 bg-white px-3 py-3 sm:px-4">
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to conversations"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 md:hidden"
          >
            <ArrowLeft size={18} />
          </button>

          <div className="relative shrink-0">
            {other?.profileImage?.url ? (
              <img
                src={other.profileImage.url}
                alt={other.name || "User"}
                className="h-10 w-10 rounded-full object-cover"
              />
            ) : (
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-100 text-sm font-bold text-blue-700">
                {(other?.name || "U").charAt(0).toUpperCase()}
              </div>
            )}
            <span
              className={`absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-white ${
                isOtherOnline ? "bg-emerald-500" : "bg-slate-300"
              }`}
            />
          </div>

          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-slate-900">
              {other?.name || "PropNexa User"}
            </p>
            <p className="text-[11px] text-slate-500">
              <span className="capitalize">{other?.role || "member"}</span>
              {" · "}
              {isOtherOnline ? (
                <span className="font-medium text-emerald-600">Online</span>
              ) : (
                <span>Offline</span>
              )}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onToggleArchive(conversation._id, !archived)}
          title={archived ? "Unarchive conversation" : "Archive conversation"}
          aria-label={archived ? "Unarchive conversation" : "Archive conversation"}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-100"
        >
          {archived ? <ArchiveRestore size={14} /> : <Archive size={14} />}
          <span className="hidden sm:inline">
            {archived ? "Unarchive" : "Archive"}
          </span>
        </button>
      </div>

      {/* Property context summary */}
      <PropertyChatCard
        property={conversation.property}
        inquiry={conversation.inquiry}
      />

      {/* Message stream */}
      <div
        ref={scrollContainerRef}
        className="flex-1 space-y-3 overflow-y-auto px-3 py-4 sm:px-5"
      >
        {hasMore && (
          <div className="flex justify-center pb-2">
            <button
              type="button"
              disabled={loadingOlder}
              onClick={onLoadOlder}
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-600 shadow-2xs transition hover:bg-slate-50 disabled:opacity-50"
            >
              {loadingOlder && <Loader2 size={12} className="animate-spin" />}
              Load older messages
            </button>
          </div>
        )}

        {error && (
          <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
            <AlertCircle size={15} className="shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {loadingMessages ? (
          <div className="space-y-3 py-4">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className={`h-12 w-2/3 animate-pulse rounded-2xl bg-slate-200 ${
                  i % 2 === 0 ? "ml-auto" : ""
                }`}
              />
            ))}
          </div>
        ) : messages.length === 0 ? (
          <div className="flex h-full min-h-[160px] flex-col items-center justify-center text-center">
            <p className="text-sm font-semibold text-slate-700">
              Start the conversation
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Send a message below to ask about availability, price, or site
              visits.
            </p>
          </div>
        ) : (
          messages.map((msg) => {
            const senderId =
              typeof msg.sender === "object" ? msg.sender?._id : msg.sender;
            return (
              <MessageBubble
                key={msg._id}
                message={msg}
                isOwn={String(senderId) === String(currentUserId)}
              />
            );
          })
        )}

        {typingUserName && (
          <div className="flex items-center gap-2 text-xs italic text-slate-500">
            <span>{typingUserName} is typing...</span>
          </div>
        )}
      </div>

      {/* Input */}
      <MessageInput
        onSend={onSendMessage}
        onTypingChange={onTypingChange}
        disabled={loadingMessages}
      />
    </div>
  );
};

export default ChatWindow;
