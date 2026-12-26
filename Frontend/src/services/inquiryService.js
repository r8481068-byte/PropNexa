import api from "./api";

export const createInquiry = async (inquiryData) => {
  const response = await api.post("/inquiries", inquiryData);
  return response.data;
};

export const getMyInquiries = async () => {
  const response = await api.get("/inquiries/my");
  return response.data;
};

export const getReceivedInquiries = async () => {
  const response = await api.get("/inquiries/received");
  return response.data;
};

export const updateInquiryStatus = async (inquiryId, status) => {
  const response = await api.patch(`/inquiries/${inquiryId}/status`, { status });
  return response.data;
};
