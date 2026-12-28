import { api } from "@/utils/api";

export const createPaymentOrder = (items) =>
  api("/api/payment/create-order", "POST", { items });

export const verifyPayment = (data) =>
  api("/api/payment/verify", "POST", data);
