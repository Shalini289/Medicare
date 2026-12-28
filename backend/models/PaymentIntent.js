const mongoose = require("mongoose");

const schema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  gatewayOrderId: { type: String, required: true, unique: true },
  amount: { type: Number, required: true },
  items: [{ medicine: { type: mongoose.Schema.Types.ObjectId, ref: "Medicine", required: true }, quantity: { type: Number, required: true } }],
  paymentId: { type: String, default: "" },
  consumed: { type: Boolean, default: false },
}, { timestamps: true });

module.exports = mongoose.models.PaymentIntent || mongoose.model("PaymentIntent", schema);
