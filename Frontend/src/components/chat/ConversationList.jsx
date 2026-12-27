import { Search, MessageSquare, Archive } from "lucide-react";
import { formatRelativeTime } from "../notifications/notificationUtils";

const ConversationList = ({
  conversations,
  activeId,
  loading,
  error,
  search,
  onSearchChange,
  filterMode,
  onFilterChange,
  onSelect,
  isUserOnline,
}) => {
  return (
    <div className="flex h-full flex-col border-r border-slate-200 bg-white">
      <div className="border-b border-slate-200 p-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-lg font-bold text-slate-900">Messages</h2>
          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
            {conversations.length}
          </span>
        </div>

        <div className="relative mt-3">
          <Search
            size={15}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search by user or property..."
            aria-label="Search conversations"
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-800 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none"
          />
        </div>

        <div className="mt-3 flex gap-1.5">
          {[
            { key: "active", label: "All" },
            { key: "unread", label: "Unread" },
            { key: "archived", label: "Archived", Icon: Archive },
          ].map(({ key, label, Icon }) => (
            <button
              key={key}
              type="button"
              onClick={() => onFilterChange(key)}
              className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold transition ${
                filterMode === key
                  ? "bg-blue-700 text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              {Icon && <Icon size={11} />}
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 divide-y divide-slate-100 overflow-y-auto">
        {loading ? (
          <div className="space-y-3 p-4">
            {[1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className="h-16 animate-pulse rounded-xl bg-slate-100"
              />
            ))}
          </div>
        ) : error ? (
          <p className="px-4 py-8 text-center text-xs font-medium text-red-600">
            {error}
          </p>
        ) : conversations.length === 0 ? (
          <div className="flex flex-col items-center px-5 py-14 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
              <MessageSquare size={22} />
            </div>
            <p className="mt-3 text-sm font-semibold text-slate-700">
              No conversations yet
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {filterMode === "unread"
                ? "All messages are read."
                : filterMode === "archived"
                  ? "No archived chats."
                  : "Start a chat from any property listing page."}
            </p>
          </div>
        ) : (
          conversations.map((conv) => {
            const other = conv.otherParticipant;
            const online = isUserOnline(other?._id) || conv.otherParticipantOnline;
            const isSelected = conv._id === activeId;
            const unread = Number(conv.unreadCount) || 0;
            const thumb = conv.property?.images?.[0]?.url;

            return (
              <button
                key={conv._id}
                type="button"
                onClick={() => onSelect(conv)}
                className={`flex w-full items-start gap-3 px-4 py-3.5 text-left transition ${
                  isSelected
                    ? "bg-blue-50/90"
                    : "bg-white hover:bg-slate-50"
                }`}
              >
                <div className="relative shrink-0">
                  {other?.profileImage?.url ? (
                    <img
                      src={other.profileImage.url}
                      alt={other.name || "User"}
                      className="h-11 w-11 rounded-full object-cover"
                    />
                  ) : (
                    <div className="flex h-11 w-11 items-center justify-center rounded-full bg-blue-100 text-sm font-bold text-blue-700">
                      {(other?.name || "U").charAt(0).toUpperCase()}
                    </div>
                  )}
                  <span
                    title={online ? "Online" : "Offline"}
                    className={`absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-white ${
                      online ? "bg-emerald-500" : "bg-slate-300"
                    }`}
                  />
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p
                      className={`truncate text-sm ${
                        unread > 0
                          ? "font-bold text-slate-900"
                          : "font-semibold text-slate-800"
                      }`}
                    >
                      {other?.name || "PropNexa User"}
                    </p>
                    <span className="shrink-0 text-[11px] text-slate-400">
                      {formatRelativeTime(conv.lastMessageAt)}
                    </span>
                  </div>

                  {conv.property?.title && (
                    <div className="mt-0.5 flex items-center gap-1.5">
                      {thumb && (
                        <img
                          src={thumb}
                          alt=""
                          className="h-4 w-5 shrink-0 rounded object-cover"
                        />
                      )}
                      <p className="truncate text-[11px] font-medium text-blue-700">
                        {conv.property.title}
                      </p>
                    </div>
                  )}

                  <div className="mt-1 flex items-center justify-between gap-2">
                    <p
                      className={`truncate text-xs ${
                        unread > 0
                          ? "font-medium text-slate-800"
                          : "text-slate-500"
                      }`}
                    >
                      {conv.lastMessage || "No messages yet — say hello!"}
                    </p>
                    {unread > 0 && (
                      <span className="flex min-w-[18px] shrink-0 items-center justify-center rounded-full bg-blue-700 px-1.5 text-[10px] font-bold leading-[18px] text-white">
                        {unread > 99 ? "99+" : unread}
                      </span>
                    )}
                  </div>
                </div>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
};

export default ConversationList;
