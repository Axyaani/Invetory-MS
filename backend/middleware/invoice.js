// middleware/invoice.js
const Sale = require("../models/Sale");

exports.canPrintInvoice = async (req, res, next) => {
  const saleId = req.params.id;

  const s = await Sale.findById(saleId);
  if (!s) return res.status(404).json({ message: "Sale not found" });

  if (req.user.role === "admin") return next();

  if (String(s.userId) === String(req.user._id)) return next();

  return res.status(403).json({ message: "Not allowed" });
};
