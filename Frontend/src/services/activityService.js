import api from "./api";

export const getRecentlyViewed = async () => {
  const response = await api.get("/activity/recently-viewed");
  return response.data;
};

export const recordPropertyView = async (propertyId) => {
  const response = await api.post("/activity/recently-viewed", { propertyId });
  return response.data;
};

export const clearRecentlyViewed = async () => {
  const response = await api.delete("/activity/recently-viewed");
  return response.data;
};

export const getSearchHistory = async () => {
  const response = await api.get("/activity/search-history");
  return response.data;
};

export const recordSearch = async (searchPayload) => {
  const response = await api.post("/activity/search-history", searchPayload);
  return response.data;
};

export const clearSearchHistory = async () => {
  const response = await api.delete("/activity/search-history");
  return response.data;
};
