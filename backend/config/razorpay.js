const Razorpay = require("razorpay");

const getRazorpayCredentials = () => ({
  key: (process.env.RAZORPAY_KEY_ID || process.env.RAZORPAY_KEY || "").trim(),
  secret: (process.env.RAZORPAY_KEY_SECRET || process.env.RAZORPAY_SECRET || "").trim(),
});

const createRazorpayClient = () => {
  const { key, secret } = getRazorpayCredentials();
  if (!key || !secret) {
    return null;
  }

  return new Razorpay({
    key_id: key,
    key_secret: secret,
  });
};

module.exports = createRazorpayClient;
module.exports.getCredentials = getRazorpayCredentials;
