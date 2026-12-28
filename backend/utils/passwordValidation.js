const validatePassword = (password) => {
  if (
    typeof password !== "string" ||
    password.length < 8 ||
    !/[A-Z]/.test(password) ||
    !/[a-z]/.test(password) ||
    !/[0-9]/.test(password)
  ) {
    return "Password must be 8+ characters and include uppercase, lowercase, and a number";
  }

  return "";
};

module.exports = validatePassword;
