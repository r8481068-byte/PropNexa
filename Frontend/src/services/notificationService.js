import api from "./api";

export const getNotifications = async (params = {}) => {
  const { data } = await api.get("/notifications", { params });
  return data;
};

export const getUnreadNotificationCount = async () => {
  const { data } = await api.get("/notifications/unread-count");
  return data;
};

export const markNotificationRead = async (notificationId) => {
  const { data } = await api.patch(`/notifications/${notificationId}/read`);
  return data;
};

export const markAllNotificationsRead = async () => {
  const { data } = await api.patch("/notifications/read-all");
  return data;
};

export const deleteNotification = async (notificationId) => {
  const { data } = await api.delete(`/notifications/${notificationId}`);
  return data;
};

export const clearAllNotifications = async () => {
  const { data } = await api.delete("/notifications");
  return data;
};

export const getNotificationPreferences = async () => {
  const { data } = await api.get("/notifications/preferences");
  return data;
};

export const updateNotificationPreferences = async (payload) => {
  const { data } = await api.put("/notifications/preferences", payload);
  return data;
};
