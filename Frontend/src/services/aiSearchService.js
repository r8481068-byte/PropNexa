import api from "./api";

export const aiSearchProperties = async (payload) => {
  const response = await api.post("/ai/search", payload);
  return response.data;
};

export const aiRefineSearch = async (payload) => {
  const response = await api.post("/ai/refine", payload);
  return response.data;
};
