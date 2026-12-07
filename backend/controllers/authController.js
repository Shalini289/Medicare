const User = require("../models/User");
const Doctor = require("../models/Doctor");
const generateToken = require("../utils/generateToken");
const crypto = require("crypto");
const jwt = require("jsonwebtoken");
const sendEmail = require("../utils/sendEmail");
const { normalizePhone, validatePhone } = require("../utils/phoneValidation");

const toSafeUser = (user) => ({
  _id: user._id,
  name: user.name,
  email: user.email,
  phone: user.phone,
  role: user.role,
  createdAt: user.createdAt,
  updatedAt: user.updatedAt,
});

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const gmailWithDigitsPattern = /^[^\s@]*\d[^\s@]*@gmail\.com$/i;

const validateRegisterInput = ({ name = "", email = "", password = "", role = "user", specialization = "" }) => {
  const cleanName = name.trim();
  const cleanEmail = email.trim().toLowerCase();

  if (!cleanName || !cleanEmail || !password) {
    return "Name, email, and password are required";
  }

  if (cleanName.length < 2 || !/^[a-zA-Z\s.'-]+$/.test(cleanName)) {
    return "Enter a valid full name";
  }

  if (!emailPattern.test(cleanEmail) || !gmailWithDigitsPattern.test(cleanEmail)) {
    return "Enter a Gmail address with at least one digit before @gmail.com (for example, user23424@gmail.com)";
  }

  if (
    password.length < 8 ||
    !/[A-Z]/.test(password) ||
    !/[a-z]/.test(password) ||
    !/[0-9]/.test(password)
  ) {
    return "Password must be 8+ characters and include uppercase, lowercase, and a number";
  }

  if (!["user", "doctor", "pharmacy", "pathology", "hospital"].includes(role)) {
    return "Select a valid account type";
  }

  if (role === "doctor" && !specialization.trim()) {
    return "Specialization is required for doctor accounts";
  }

  return "";
};

const register = async (req, res) => {
  const { name, email, password } = req.body;
  // Public signup is for patient accounts only. Provider accounts are provisioned by admins.
  const role = "user";

  const validationError = validateRegisterInput({
    name,
    email,
    password,
    role,
    specialization: req.body.specialization,
  });

  if (validationError) {
    return res.status(400).json({ msg: validationError });
  }

  const cleanName = name.trim();
  const cleanEmail = email.trim().toLowerCase();
  const phone = normalizePhone(req.body.phone);
  const emergencyPhone = normalizePhone(req.body.emergencyPhone);

  const phoneError = validatePhone(phone, "Phone", { required: false }) ||
    validatePhone(emergencyPhone, "Emergency phone", { required: false });

  if (phoneError) {
    return res.status(400).json({ msg: phoneError });
  }

  const exists = await User.findOne({ email: cleanEmail });
  if (exists) return res.status(400).json({ msg: "User exists" });

  const user = await User.create({
    name: cleanName,
    email: cleanEmail,
    password,
    phone,
    role,
  });

  if (role === "doctor") {
    await Doctor.create({
      user: user._id,
      name: cleanName,
      specialization: req.body.specialization.trim(),
      hospital: req.body.hospital?.trim() || "MediCare Online Clinic",
      city: req.body.city?.trim() || "",
      address: req.body.address?.trim() || "",
      about: req.body.about?.trim() || `${cleanName} is available for patient chat, video calls, appointments, and digital prescriptions.`,
      experience: Number(req.body.experience) || 0,
      fees: Number(req.body.fees) || 0,
      image: req.body.image || "/doctor-hero.png",
      rating: 0,
      availability: req.body.availability?.trim() || "Online consultation",
      availableToday: true,
      availabilitySchedule: [
        { day: "Monday", startTime: "09:00", endTime: "17:00", mode: "video" },
        { day: "Wednesday", startTime: "09:00", endTime: "17:00", mode: "video" },
        { day: "Friday", startTime: "09:00", endTime: "17:00", mode: "video" },
      ],
    });
  }

  if (role === "hospital") {
    const Hospital = require("../models/Hospital");
    await Hospital.create({
      user: user._id,
      name: req.body.hospitalName?.trim() || cleanName,
      city: req.body.city?.trim() || "",
      address: req.body.address?.trim() || "",
      phone,
      emergencyPhone,
      beds: {
        ICU: Number(req.body.ICU || 0),
        oxygen: Number(req.body.oxygen || 0),
        general: Number(req.body.general || 0),
      },
      occupiedBeds: {
        ICU: 0,
        oxygen: 0,
        general: 0,
      },
    });
  }

  res.json({ token: generateToken(user), user: toSafeUser(user) });
};

const createTwoFactorCode = () => String(Math.floor(100000 + Math.random() * 900000));

const hashTwoFactorCode = (code) =>
  crypto.createHash("sha256").update(code).digest("hex");

const issueTwoFactorChallenge = async (user) => {
  const code = createTwoFactorCode();

  user.twoFactorCodeHash = hashTwoFactorCode(code);
  user.twoFactorExpire = Date.now() + 1000 * 60 * 10;
  await user.save({ validateBeforeSave: false });

  const sent = await sendEmail(
    user.email,
    "MediCare login verification code",
    `Your MediCare verification code is ${code}. It expires in 10 minutes.`
  );

  return {
    tempToken: jwt.sign(
      { id: user._id, purpose: "2fa" },
      process.env.JWT_SECRET,
      { expiresIn: "10m" }
    ),
    devCode: !sent && process.env.NODE_ENV !== "production" ? code : undefined,
  };
};

const forgotPassword = async (req, res) => {
  const cleanEmail = req.body.email?.trim().toLowerCase();

  if (!cleanEmail) {
    return res.status(400).json({ msg: "Email is required" });
  }

  if (!emailPattern.test(cleanEmail)) {
    return res.status(400).json({ msg: "Enter a valid email address" });
  }

  const user = await User.findOne({ email: cleanEmail });

  if (!user) {
    return res.json({ msg: "If an account exists, a reset link has been sent." });
  }

  const resetToken = user.createPasswordResetToken();
  await user.save({ validateBeforeSave: false });

  const frontendUrl = (
    process.env.FRONTEND_URL ||
    process.env.CLIENT_URL ||
    req.get("origin") ||
    "http://localhost:3000"
  ).replace(/\/$/, "");
  const resetUrl = `${frontendUrl}/reset-password/${resetToken}`;
  const sent = await sendEmail(
    user.email,
    "MediCare password reset",
    `Use this link to reset your password. It expires in 15 minutes:\n\n${resetUrl}`
  );

  res.json({
    msg: sent
      ? "Password reset link sent to your email."
      : "Email could not be sent. Use the reset link shown below.",
    resetUrl: sent ? undefined : resetUrl,
  });
};

const resetPassword = async (req, res) => {
  const { password } = req.body;

  if (
    !password ||
    password.length < 8 ||
    !/[A-Z]/.test(password) ||
    !/[a-z]/.test(password) ||
    !/[0-9]/.test(password)
  ) {
    return res.status(400).json({ msg: "Password must be 8+ characters and include uppercase, lowercase, and a number" });
  }

  const hashedToken = crypto
    .createHash("sha256")
    .update(req.params.token)
    .digest("hex");

  const user = await User.findOne({
    resetPasswordToken: hashedToken,
    resetPasswordExpire: { $gt: Date.now() },
  });

  if (!user) {
    return res.status(400).json({ msg: "Reset link is invalid or expired" });
  }

  user.password = password;
  user.resetPasswordToken = undefined;
  user.resetPasswordExpire = undefined;
  await user.save();

  res.json({ msg: "Password reset successful" });
};

const login = async (req, res) => {
  const { email, password } = req.body;

  const user = await User.findOne({ email: email?.trim().toLowerCase() });

  if (user && await user.matchPassword(password)) {
    if (user.twoFactorEnabled) {
      const challenge = await issueTwoFactorChallenge(user);
      return res.json({
        requiresTwoFactor: true,
        tempToken: challenge.tempToken,
        devCode: challenge.devCode,
        msg: "Verification code sent",
      });
    }

    res.json({ token: generateToken(user), user: toSafeUser(user) });
  } else {
    res.status(400).json({ msg: "Invalid credentials" });
  }
};

const getProfile = async (req, res) => {
  const user = await User.findById(req.user.id);

  if (!user) {
    return res.status(404).json({ msg: "User not found" });
  }

  res.json({ user: toSafeUser(user) });
};

const updateProfile = async (req, res) => {
  const user = await User.findById(req.user.id);

  if (!user) {
    return res.status(404).json({ msg: "User not found" });
  }

  const name = req.body.name?.trim();
  const phone = normalizePhone(req.body.phone);

  if (!name || name.length < 2 || !/^[a-zA-Z\s.'-]+$/.test(name)) {
    return res.status(400).json({ msg: "Enter a valid full name" });
  }

  const phoneError = validatePhone(phone, "Phone", { required: false });
  if (phoneError) {
    return res.status(400).json({ msg: phoneError });
  }

  user.name = name;
  user.phone = phone;
  await user.save({ validateBeforeSave: false });

  if (user.role === "doctor") {
    await Doctor.findOneAndUpdate({ user: user._id }, { name });
  }

  res.json({ user: toSafeUser(user), msg: "Profile updated successfully" });
};

const changePassword = async (req, res) => {
  const { currentPassword, newPassword } = req.body;

  if (!currentPassword || !newPassword) {
    return res.status(400).json({ msg: "Current password and new password are required" });
  }

  if (
    newPassword.length < 8 ||
    !/[A-Z]/.test(newPassword) ||
    !/[a-z]/.test(newPassword) ||
    !/[0-9]/.test(newPassword)
  ) {
    return res.status(400).json({ msg: "New password must be 8+ characters and include uppercase, lowercase, and a number" });
  }

  if (currentPassword === newPassword) {
    return res.status(400).json({ msg: "New password must be different from your current password" });
  }

  const user = await User.findById(req.user.id);

  if (!user) {
    return res.status(404).json({ msg: "User not found" });
  }

  const matches = await user.matchPassword(currentPassword);

  if (!matches) {
    return res.status(400).json({ msg: "Current password is incorrect" });
  }

  user.password = newPassword;
  user.resetPasswordToken = undefined;
  user.resetPasswordExpire = undefined;
  user.twoFactorCodeHash = undefined;
  user.twoFactorExpire = undefined;
  await user.save();

  res.json({ msg: "Password changed successfully" });
};

const verifyTwoFactorLogin = async (req, res) => {
  const { tempToken, code } = req.body;

  if (!tempToken || !code) {
    return res.status(400).json({ msg: "Verification code is required" });
  }

  let decoded;

  try {
    decoded = jwt.verify(tempToken, process.env.JWT_SECRET);
  } catch {
    return res.status(401).json({ msg: "Verification session expired" });
  }

  if (decoded.purpose !== "2fa") {
    return res.status(401).json({ msg: "Invalid verification session" });
  }

  const user = await User.findById(decoded.id);

  if (!user || !user.twoFactorCodeHash || user.twoFactorExpire < Date.now()) {
    return res.status(400).json({ msg: "Verification code expired" });
  }

  if (user.twoFactorCodeHash !== hashTwoFactorCode(code)) {
    return res.status(400).json({ msg: "Invalid verification code" });
  }

  user.twoFactorCodeHash = undefined;
  user.twoFactorExpire = undefined;
  await user.save({ validateBeforeSave: false });

  res.json({ token: generateToken(user), user: toSafeUser(user) });
};

const getTwoFactorSettings = async (req, res) => {
  const user = await User.findById(req.user.id);
  res.json({ enabled: Boolean(user?.twoFactorEnabled), email: user?.email || "" });
};

const updateTwoFactorSettings = async (req, res) => {
  const user = await User.findById(req.user.id);

  if (!user) {
    return res.status(404).json({ msg: "User not found" });
  }

  user.twoFactorEnabled = Boolean(req.body.enabled);
  user.twoFactorCodeHash = undefined;
  user.twoFactorExpire = undefined;
  await user.save({ validateBeforeSave: false });

  res.json({ enabled: user.twoFactorEnabled });
};

module.exports = {
  register,
  login,
  getProfile,
  updateProfile,
  changePassword,
  verifyTwoFactorLogin,
  getTwoFactorSettings,
  updateTwoFactorSettings,
  forgotPassword,
  resetPassword,
};
