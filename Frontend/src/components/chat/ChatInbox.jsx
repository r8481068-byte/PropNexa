import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useSocket } from "../../context/SocketContext";
import {
  getConversationById,
  getConversationMessages,
  getConversations,
  markConversationRead,
  sendConversationMessage,
  toggleArchiveConversation,
} from "../../services/chatService";
import ConversationList from "./ConversationList";
import ChatWindow from "./ChatWindow";

const ChatInbox = () => {
  const { conversationId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const currentUserId = user?._id || user?.id || "";
  const { socket, isUserOnline, setUnreadMessages } = useSocket();

  const [conversations, setConversations] = useState([]);
  const [activeConv, setActiveConv] = useState(null);
  const [messages, setMessages] = useState([]);
  const [hasMore, setHasMore] = useState(false);
  const [oldestCursor, setOldestCursor] = useState(null);

  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [filterMode, setFilterMode] = useState("active");

  const [loadingList, setLoadingList] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [listError, setListError] = useState("");
  const [chatError, setChatError] = useState("");
  const [typingUserName, setTypingUserName] = useState("");

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search.trim()), 280);
    return () => clearTimeout(t);
  }, [search]);

  const loadConversations = useCallback(async () => {
    setLoadingList(true);
    setListError("");
    try {
      const data = await getConversations({
        filter: filterMode,
        search: debouncedSearch || undefined,
        limit: 40,
      });
      setConversations(data.conversations || []);
      if (typeof data.totalUnreadMessages === "number") {
        setUnreadMessages(data.totalUnreadMessages);
      }
    } catch (err) {
      setListError(
        err.response?.data?.message || "Unable to load conversations."
      );
    } finally {
      setLoadingList(false);
    }
  }, [filterMode, debouncedSearch, setUnreadMessages]);

  useEffect(() => {
    loadConversations();
  }, [loadConversations]);

  const loadThread = useCallback(
    async (convId) => {
      if (!convId) {
        setActiveConv(null);
        setMessages([]);
        return;
      }

      setLoadingMessages(true);
      setChatError("");
      setTypingUserName("");

      try {
        const [convRes, msgRes] = await Promise.all([
          getConversationById(convId),
          getConversationMessages(convId, { limit: 30 }),
        ]);

        setActiveConv(convRes.conversation || null);
        setMessages(msgRes.messages || []);
        setHasMore(Boolean(msgRes.hasMore));
        setOldestCursor(msgRes.oldestCursor || null);

        // Clear unread count for this thread
        const readRes = await markConversationRead(convId);
        if (typeof readRes.totalUnreadMessages === "number") {
          setUnreadMessages(readRes.totalUnreadMessages);
        }
        setConversations((prev) =>
          prev.map((c) => (c._id === convId ? { ...c, unreadCount: 0 } : c))
        );
      } catch (err) {
        setChatError(
          err.response?.data?.message || "Unable to load conversation."
        );
      } finally {
        setLoadingMessages(false);
      }
    },
    [setUnreadMessages]
  );

  useEffect(() => {
    loadThread(conversationId);
  }, [conversationId, loadThread]);

  // Join / leave Socket.IO room for active conversation
  useEffect(() => {
    if (!socket || !conversationId) return;
    socket.emit("chat:join", { conversationId });

    return () => {
      socket.emit("chat:leave", { conversationId });
    };
  }, [socket, conversationId]);

  // Real-time chat & read-receipt listeners
  useEffect(() => {
    if (!socket) return;

    const handleNewMessage = (payload) => {
      const msg = payload?.message;
      const convId = payload?.conversationId;
      if (!msg || !convId) return;

      // Append inside active window with deduplication
      if (convId === conversationId) {
        setMessages((prev) => {
          if (prev.some((m) => m._id === msg._id)) return prev;
          return [...prev, msg];
        });

        const senderId =
          typeof msg.sender === "object" ? msg.sender?._id : msg.sender;
        if (String(senderId) !== String(currentUserId)) {
          markConversationRead(convId)
            .then((r) => {
              if (typeof r.totalUnreadMessages === "number") {
                setUnreadMessages(r.totalUnreadMessages);
              }
            })
            .catch(() => {});
        }
      }

      // Refresh or bump conversation in list
      setConversations((prev) => {
        const exists = prev.some((c) => c._id === convId);
        if (!exists) {
          loadConversations();
          return prev;
        }
        const updated = prev.map((c) => {
          if (c._id !== convId) return c;
          const isCurrent = convId === conversationId;
          return {
            ...c,
            lastMessage: payload.lastMessage ?? msg.message,
            lastMessageAt: payload.lastMessageAt ?? msg.createdAt,
            unreadCount: isCurrent
              ? 0
              : typeof payload.unreadCount === "number"
                ? payload.unreadCount
                : (Number(c.unreadCount) || 0) + 1,
          };
        });
        return updated.sort(
          (a, b) =>
            new Date(b.lastMessageAt || 0) - new Date(a.lastMessageAt || 0)
        );
      });
    };

    const handleDelivered = (payload) => {
      if (!payload?.messageId) return;
      setMessages((prev) =>
        prev.map((m) =>
          m._id === payload.messageId && m.status === "sent"
            ? { ...m, status: "delivered", deliveredAt: payload.deliveredAt }
            : m
        )
      );
    };

    const handleRead = (payload) => {
      if (payload?.conversationId !== conversationId) return;
      if (String(payload.readBy) === String(currentUserId)) return;
      setMessages((prev) =>
        prev.map((m) => {
          const senderId =
            typeof m.sender === "object" ? m.sender?._id : m.sender;
          if (String(senderId) === String(currentUserId)) {
            return { ...m, status: "read", readAt: payload.readAt };
          }
          return m;
        })
      );
    };

    const handleTypingStart = (payload) => {
      if (payload?.conversationId !== conversationId) return;
      if (String(payload.userId) === String(currentUserId)) return;
      setTypingUserName(payload.userName || "User");
    };

    const handleTypingStop = (payload) => {
      if (payload?.conversationId !== conversationId) return;
      if (String(payload.userId) === String(currentUserId)) return;
      setTypingUserName("");
    };

    socket.on("message:new", handleNewMessage);
    socket.on("message:delivered", handleDelivered);
    socket.on("message:read", handleRead);
    socket.on("typing:start", handleTypingStart);
    socket.on("typing:stop", handleTypingStop);

    return () => {
      socket.off("message:new", handleNewMessage);
      socket.off("message:delivered", handleDelivered);
      socket.off("message:read", handleRead);
      socket.off("typing:start", handleTypingStart);
      socket.off("typing:stop", handleTypingStop);
    };
  }, [socket, conversationId, currentUserId, setUnreadMessages, loadConversations]);

  const handleSelectConversation = (conv) => {
    navigate(`/chat/${conv._id}`);
  };

  const handleLoadOlder = async () => {
    if (!conversationId || !oldestCursor || loadingOlder) return;
    setLoadingOlder(true);
    try {
      const res = await getConversationMessages(conversationId, {
        before: oldestCursor,
        limit: 25,
      });
      setMessages((prev) => {
        const existingIds = new Set(prev.map((m) => m._id));
        const older = (res.messages || []).filter(
          (m) => !existingIds.has(m._id)
        );
        return [...older, ...prev];
      });
      setHasMore(Boolean(res.hasMore));
      setOldestCursor(res.oldestCursor || null);
    } catch {
      setChatError("Unable to load older messages.");
    } finally {
      setLoadingOlder(false);
    }
  };

  const handleSendMessage = async (text) => {
    if (!conversationId) return false;
    setChatError("");
    try {
      const res = await sendConversationMessage(conversationId, text);
      if (res.data) {
        setMessages((prev) => {
          if (prev.some((m) => m._id === res.data._id)) return prev;
          return [...prev, res.data];
        });
      }
      setConversations((prev) =>
        prev
          .map((c) =>
            c._id === conversationId
              ? {
                  ...c,
                  lastMessage: res.lastMessage ?? text,
                  lastMessageAt: res.lastMessageAt ?? new Date().toISOString(),
                }
              : c
          )
          .sort(
            (a, b) =>
              new Date(b.lastMessageAt || 0) - new Date(a.lastMessageAt || 0)
          )
      );
      return true;
    } catch (err) {
      setChatError(
        err.response?.data?.message || "Failed to send message. Try again."
      );
      return false;
    }
  };

  const handleTypingChange = useCallback(
    (isTyping) => {
      if (!socket || !conversationId) return;
      socket.emit(isTyping ? "typing:start" : "typing:stop", {
        conversationId,
      });
    },
    [socket, conversationId]
  );

  const handleToggleArchive = async (convId, archived) => {
    try {
      await toggleArchiveConversation(convId, archived);
      setActiveConv((prev) =>
        prev && prev._id === convId ? { ...prev, isArchived: archived } : prev
      );
      await loadConversations();
    } catch (err) {
      setChatError(
        err.response?.data?.message || "Failed to update archive status."
      );
    }
  };

  const otherParticipantId = activeConv?.otherParticipant?._id;
  const isOwner = user?.role === "owner";
  const isBuyer = user?.role === "buyer";
  const isOtherOnline =
    isUserOnline(otherParticipantId) ||
    Boolean(activeConv?.otherParticipantOnline);

  return (
    <div className="flex h-[calc(100vh-76px)] min-h-[540px] w-full max-w-full flex-col overflow-hidden border-t border-slate-200 bg-white">
      {(isOwner || isBuyer) && (
        <div className="flex shrink-0 items-center border-b border-[#E9E5DE] bg-[#F7F5F0] px-4 py-2">
          <Link
            to={isOwner ? "/owner/properties" : "/buyer/dashboard"}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#252525] transition hover:text-[#B59A70]"
          >
            <ArrowLeft size={14} className="text-[#B59A70]" />
            {isOwner ? "Back to My Properties" : "Back to Dashboard"}
          </Link>
        </div>
      )}
      <div className="grid min-h-0 flex-1 grid-cols-1 overflow-hidden md:grid-cols-[270px_minmax(0,1fr)] lg:grid-cols-[340px_minmax(0,1fr)]">
      {/* Inbox Panel — hidden on mobile when a chat is open */}
      <div
        className={`h-full min-h-0 min-w-0 overflow-hidden ${
          conversationId ? "hidden md:block" : "block"
        }`}
      >
        <ConversationList
          conversations={conversations}
          activeId={conversationId}
          loading={loadingList}
          error={listError}
          search={search}
          onSearchChange={setSearch}
          filterMode={filterMode}
          onFilterChange={setFilterMode}
          onSelect={handleSelectConversation}
          isUserOnline={isUserOnline}
        />
      </div>

      {/* Active Chat Panel — hidden on mobile when viewing inbox */}
      <div
        className={`h-full min-h-0 min-w-0 overflow-hidden ${
          conversationId ? "block" : "hidden md:block"
        }`}
      >
        <ChatWindow
          conversation={activeConv}
          currentUserId={currentUserId}
          messages={messages}
          loadingMessages={loadingMessages}
          hasMore={hasMore}
          loadingOlder={loadingOlder}
          typingUserName={typingUserName}
          error={chatError}
          isOtherOnline={isOtherOnline}
          onBack={() => navigate("/chat")}
          onLoadOlder={handleLoadOlder}
          onSendMessage={handleSendMessage}
          onTypingChange={handleTypingChange}
          onToggleArchive={handleToggleArchive}
        />
      </div>
      </div>
    </div>
  );
};

export default ChatInbox;
