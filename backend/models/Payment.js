// models/Payment.js
const mongoose = require("mongoose");

const paymentSchema = new mongoose.Schema(
  {
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Customer",
      required: true
    },
    saleId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Sale",
      default: null
    },
    amount: {
      type: Number,
      required: true,
      min: 0.01
    },
    method: {
      type: String,
      enum: ["cash", "mobile", "bank", "adjustment"],
      default: "cash"
    },
    note: { type: String, trim: true }
  },
  { timestamps: true }
);

module.exports = mongoose.model("Payment", paymentSchema);
