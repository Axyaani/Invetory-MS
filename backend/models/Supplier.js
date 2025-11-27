const mongoose = require("mongoose");

const supplierSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, minlength: 2, maxlength: 120 },
  phone: { type: String, trim: true, default: "" },
  address: { type: String, trim: true, default: "" },
}, { timestamps: true });

// ✅ Choose ONE rule:
// A) unique by phone (best if every supplier has a phone)
supplierSchema.index({ phone: 1 }, { unique: true, partialFilterExpression: { phone: { $type: "string", $ne: "" } } });

// OR B) unique by (name + phone) combo
// supplierSchema.index({ name: 1, phone: 1 }, { unique: true });

module.exports = mongoose.model("Supplier", supplierSchema);
