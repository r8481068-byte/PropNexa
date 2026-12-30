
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

// Owner: Fetch authenticated owner's listings with dynamic filters & facets
export const getOwnerProperties = async (params = {}) => {
  const response = await api.get("/properties/owner/my", { params });
  return response.data;
};

// Owner: Fetch a single owned property (any status) for viewing or editing
export const getOwnerSingleProperty = async (propertyId) => {
  const response = await api.get(`/properties/owner/${propertyId}`);
  return response.data;
};

// Owner: Fetch real Owner-scoped dashboard analytics & chart series
export const getOwnerAnalytics = async (range = "30d") => {
  const response = await api.get("/properties/owner/analytics", {
    params: { range },
  });
  return response.data;
};

// Owner: Create a new property (multipart FormData, always saved as pending)
export const createProperty = async (formData, onUploadProgress) => {
  const response = await api.post("/properties", formData, {
    headers: { "Content-Type": "multipart/form-data" },
    onUploadProgress,
  });
  return response.data;
};

// Owner: Update an existing property (multipart FormData)
export const updateProperty = async (propertyId, formData, onUploadProgress) => {
  const response = await api.put(`/properties/${propertyId}`, formData, {
    headers: { "Content-Type": "multipart/form-data" },
    onUploadProgress,
  });
  return response.data;
};

// Owner: Delete an owned property
export const deleteProperty = async (propertyId) => {
  const response = await api.delete(`/properties/${propertyId}`);
  return response.data;
};
