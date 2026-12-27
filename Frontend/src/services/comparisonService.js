import api from "./api";

export const previewComparison = async (propertyIds) => {
  const response = await api.post("/comparisons/preview", { propertyIds });
  return response.data;
};

export const getSavedComparisons = async (params = {}) => {
  const response = await api.get("/comparisons", { params });
  return response.data;
};

export const getSavedComparisonById = async (id) => {
  const response = await api.get(`/comparisons/${id}`);
  return response.data;
};

export const saveComparison = async ({ title, propertyIds }) => {
  const response = await api.post("/comparisons", { title, propertyIds });
  return response.data;
};

export const updateComparison = async (id, payload) => {
  const response = await api.patch(`/comparisons/${id}`, payload);
  return response.data;
};

export const deleteComparison = async (id) => {
  const response = await api.delete(`/comparisons/${id}`);
  return response.data;
};

export const getPropertyEstimation = async (propertyId) => {
  const response = await api.get(`/estimations/property/${propertyId}`);
  return response.data;
};

export const estimateCustomProperty = async (payload) => {
  const response = await api.post("/estimations/estimate", payload);
  return response.data;
};
