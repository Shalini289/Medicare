const crypto = require("crypto");
const mongoose = require("mongoose");
const createRazorpayClient = require("../config/razorpay");
const Medicine = require("../models/Medicine");
const PaymentIntent = require("../models/PaymentIntent");

const createPaymentOrder = async (req, res) => {
  const razorpay = createRazorpayClient();
  if (!razorpay) return res.status(503).json({ msg: "Razorpay is not configured. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in backend/.env and restart the backend." });
  const items = req.body.items;
  if (!Array.isArray(items) || !items.length || items.length > 100) return res.status(400).json({ msg: "Valid cart items are required" });
  const quantities = new Map();
  for (const item of items) {
    const quantity = Number(item.quantity);
    if (!mongoose.isValidObjectId(item.medicine) || !Number.isSafeInteger(quantity) || quantity < 1) return res.status(400).json({ msg: "Invalid cart item" });
    const id = String(item.medicine);
    quantities.set(id, (quantities.get(id) || 0) + quantity);
  }
  const medicines = await Medicine.find({ _id: { $in: [...quantities.keys()] } });
  if (medicines.length !== quantities.size) return res.status(404).json({ msg: "A medicine was not found" });
  let amount = 0;
  for (const medicine of medicines) {
    const quantity = quantities.get(String(medicine._id));
    if (medicine.stock < quantity || (medicine.expiryDate && new Date(medicine.expiryDate) < new Date())) return res.status(400).json({ msg: `${medicine.name} is unavailable` });
    amount += Math.round(Number(medicine.price) * 100) * quantity;
  }
  if (!Number.isSafeInteger(amount) || amount <= 0) return res.status(400).json({ msg: "Invalid order total" });
  try {
    const order = await razorpay.orders.create({ amount, currency: "INR", receipt: `medicare_${crypto.randomBytes(10).toString("hex")}` });
    await PaymentIntent.create({ user: req.user.id, gatewayOrderId: order.id, amount, items: [...quantities].map(([medicine, quantity]) => ({ medicine, quantity })) });
    return res.json({ id: order.id, amount: order.amount, currency: order.currency, keyId: createRazorpayClient.getCredentials().key });
  } catch (err) {
    console.error("Razorpay order creation failed", err.statusCode || err.code || "gateway error");
    return res.status(502).json({ msg: "Razorpay could not create the order. Check the backend key ID and secret." });
  }
};

const verifyPayment = async (req, res) => {
  const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;
  const { secret } = createRazorpayClient.getCredentials();
  if (!secret) return res.status(503).json({ msg: "Razorpay is not configured" });
  if (![razorpay_order_id, razorpay_payment_id, razorpay_signature].every((value) => typeof value === "string") || !/^[a-f0-9]{64}$/i.test(razorpay_signature)) return res.status(400).json({ msg: "Invalid payment details" });
  const intent = await PaymentIntent.findOne({ user: req.user.id, gatewayOrderId: razorpay_order_id, consumed: false });
  if (!intent) return res.status(404).json({ msg: "Payment order not found" });
  const expected = crypto.createHmac("sha256", secret).update(`${intent.gatewayOrderId}|${razorpay_payment_id}`).digest();
  if (!crypto.timingSafeEqual(expected, Buffer.from(razorpay_signature, "hex"))) return res.status(400).json({ msg: "Payment verification failed" });
  try {
    const payment = await createRazorpayClient().payments.fetch(razorpay_payment_id);
    if (payment.order_id !== intent.gatewayOrderId || payment.amount !== intent.amount || payment.currency !== "INR" || payment.status !== "captured") {
      return res.status(409).json({ msg: "Payment is not captured yet. Please check payment status before retrying." });
    }
  } catch {
    return res.status(502).json({ msg: "Could not confirm payment status with Razorpay." });
  }
  intent.paymentId = razorpay_payment_id;
  await intent.save();
  return res.json({ verified: true, paymentId: razorpay_payment_id });
};

module.exports = { createPaymentOrder, verifyPayment };
