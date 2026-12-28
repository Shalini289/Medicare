export const normalizePhone = (value = "") =>
  String(value || "").replace(/\D/g, "");

export const digitsOnlyPhone = (value = "") => normalizePhone(value).slice(0, 10);

export const isTenDigitPhone = (value = "", { required = false } = {}) => {
  const phone = String(value || "").trim();
  if (!phone) return !required;
  return /^\d{10}$/.test(phone);
};

export const phoneError = (value = "", label = "Phone", options = {}) =>
  isTenDigitPhone(value, options) ? "" : `${label} must be exactly 10 digits.`;
