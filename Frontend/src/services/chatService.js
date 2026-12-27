import api from "./api";

export const createOrGetConversation = async (payload) => {
  const { data } = await api.post("/conversations", payload);
  return data;
};

export const getConversations = async (params = {}) => {
  const { data } = await api.get("/conversations", { params });
  return data;
};

export const getUnreadMessagesCount = async () => {
  const { data } = await api.get("/conversations/unread-count");
  return data;
};

export const getConversationById = async (conversationId) => {
  const { data } = await api.get(`/conversations/${conversationId}`);
  return data;
};

export const toggleArchiveConversation = async (conversationId, archived) => {
  const { data } = await api.patch(`/conversations/${conversationId}/archive`, {
    archived,
  });
  return data;
};

export const getConversationMessages = async (conversationId, params = {}) => {
  const { data } = await api.get(`/conversations/${conversationId}/messages`, {
    params,
  });
  return data;
};

export const sendConversationMessage = async (conversationId, message) => {
  const { data } = await api.post(`/conversations/${conversationId}/messages`, {
    message,
  });
  return data;
};

export const markConversationRead = async (conversationId) => {
  const { data } = await api.patch(`/conversations/${conversationId}/read`);
  return data;
};
