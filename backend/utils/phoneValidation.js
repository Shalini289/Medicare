const normalizePhone = (value = "") => String(value || "").trim();

const isValidPhone = (value = "", { required = false } = {}) => {
  const phone = normalizePhone(value);

  if (!phone) return !required;
  return /^\d{10}$/.test(phone);
};

const validatePhone = (value = "", label = "Phone", options = {}) => {
  if (!isValidPhone(value, options)) {
    return `${label} must be exactly 10 digits`;
  }

  return "";
};

module.exports = {
  normalizePhone,
  isValidPhone,
  validatePhone,
};
