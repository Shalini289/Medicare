import { api } from "@/utils/api";

export const getPrescriptions = () =>
  api("/api/prescriptions");

export const analyzePrescription = (file, options = {}) => {
  const formData = new FormData();
  formData.append("file", file);
  Object.entries(options).forEach(([key, value]) => formData.append(key, String(value)));

  return api("/api/prescriptions/analyze", {
    method: "POST",
    body: formData,
  });
};

export const reviewPrescription = (payload) => api("/api/prescriptions/review", "POST", payload);
