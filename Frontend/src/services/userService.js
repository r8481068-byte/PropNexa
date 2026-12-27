import api from "./api";

// Fetch the logged-in buyer's saved property preferences
export const getBuyerPreferences = async () => {
  const response = await api.get("/users/preferences");
  return response.data;
};

// Create or update the logged-in buyer's property preferences
export const saveBuyerPreferences = async (preferences) => {
  const response = await api.put("/users/preferences", preferences);
  return response.data;
};
