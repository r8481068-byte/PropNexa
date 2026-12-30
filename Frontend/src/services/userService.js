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

// Update the logged-in user's profile (name, phone, address)
export const updateUserProfile = async (payload) => {
  const response = await api.put("/users/profile", payload);
  return response.data;
};

// Upload a new profile photo via Cloudinary
export const uploadProfilePhoto = async (file, onUploadProgress) => {
  const formData = new FormData();
  formData.append("photo", file);
  const response = await api.post("/users/profile-photo", formData, {
    headers: { "Content-Type": "multipart/form-data" },
    onUploadProgress,
  });
  return response.data;
};

// Remove the logged-in user's profile photo
export const removeProfilePhoto = async () => {
  const response = await api.delete("/users/profile-photo");
  return response.data;
};

// Change authenticated user's password
export const changeUserPassword = async (payload) => {
  const response = await api.put("/users/change-password", payload);
  return response.data;
};
