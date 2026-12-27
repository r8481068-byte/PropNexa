import api from "./api";

export const getForYouRecommendations = async (params = {}) => {
  const response = await api.get("/recommendations/for-you", { params });
  return response.data;
};

export const getSimilarRecommendations = async (propertyId, params = {}) => {
  const response = await api.get(`/recommendations/similar/${propertyId}`, {
    params,
  });
  return response.data;
};

export const getTrendingProperties = async (params = {}) => {
  const response = await api.get("/recommendations/trending", { params });
  return response.data;
};

export const getMyRecommendationFeedback = async () => {
  const response = await api.get("/recommendations/feedback");
  return response.data;
};

export const submitRecommendationFeedback = async ({
  propertyId,
  feedbackType,
  recommendationType = "personalized",
}) => {
  const response = await api.post("/recommendations/feedback", {
    propertyId,
    feedbackType,
    recommendationType,
  });
  return response.data;
};

export const removeRecommendationFeedback = async (
  propertyId,
  recommendationType = "personalized"
) => {
  const response = await api.delete(`/recommendations/feedback/${propertyId}`, {
    params: { recommendationType },
  });
  return response.data;
};
