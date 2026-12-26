
import api from "./api";

// Fetch all approved properties
export const getAllProperties = async (params = {}) => {
  const response = await api.get("/properties", {
    params,
  });

  return response.data;
};

// Fetch single property details
export const getSingleProperty = async (propertyId) => {
  const response = await api.get(`/properties/${propertyId}`);

  return response.data;
};
