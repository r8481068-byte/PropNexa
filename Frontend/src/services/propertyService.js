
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

// Admin: Fetch pending properties awaiting verification
export const getPendingProperties = async (params = {}) => {
  const response = await api.get("/properties/admin/pending", {
    params,
  });

  return response.data;
};

// Admin: Approve a pending property
export const approveProperty = async (propertyId) => {
  const response = await api.patch(`/properties/admin/${propertyId}/approve`);

  return response.data;
};

// Admin: Reject a pending property with a reason
export const rejectProperty = async (propertyId, rejectionReason) => {
  const response = await api.patch(`/properties/admin/${propertyId}/reject`, {
    rejectionReason,
  });

  return response.data;
};
