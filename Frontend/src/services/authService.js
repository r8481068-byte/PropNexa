
import api from "./api";

// Register a new user
export const registerUser = async (userData) => {
  const response = await api.post("/auth/register", userData);
  return response.data;
};

// Login user
export const loginUser = async (credentials) => {
  const response = await api.post("/auth/login", credentials);
  return response.data;
};

// Generate a new access token using refresh cookie
export const refreshAccessToken = async () => {
  const response = await api.post("/auth/refresh");
  return response.data;
};

// Get logged-in user's profile
export const getUserProfile = async () => {
  const response = await api.get("/users/profile");
  return response.data;
};

// Logout user
export const logoutUser = async () => {
  const response = await api.post("/auth/logout");
  return response.data;
};
