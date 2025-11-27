// controllers/report.controller.js
const Product = require("../models/Product");
const Sale = require("../models/Sale");
const Customer = require("../models/Customer");
const Purchase = require("../models/Purchase");
const Supplier = require("../models/Supplier");   // ⬅️ IMPORTANT: added

/* =====================================================
   STOCK ON HAND
===================================================== */
exports.stockOnHand = async (req, res) => {
  const rows = await Product.aggregate([
    {
      $project: {
        name: 1,
        quantity: 1,
        price: 1,
        costPrice: 1,
        stockValueRetail: { $multiply: ["$price", "$quantity"] },
        stockValueCost: { $multiply: ["$costPrice", "$quantity"] },
      },
    },
  ]);

  res.json(rows);
};

/* =====================================================
   LOW STOCK
===================================================== */
exports.lowStock = async (req, res) => {
  const min = Number(req.query.min || 10);
  const rows = await Product.find({ quantity: { $lte: min } })
    .select("name quantity")
    .sort("quantity");

  res.json(rows);
};

/* =====================================================
   SALES SUMMARY
===================================================== */
exports.salesSummary = async (req, res) => {
  const match = {};

  if (req.query.from || req.query.to) {
    match.createdAt = {};
    if (req.query.from) match.createdAt.$gte = new Date(req.query.from);
    if (req.query.to) match.createdAt.$lte = new Date(req.query.to);
  }

  const rows = await Sale.aggregate([
    { $match: match },
    {
      $group: {
        _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } },
        invoices: { $sum: 1 },
        totalSales: { $sum: "$totalAmount" },
        totalPaid: { $sum: "$paidAmount" },
        totalDue: { $sum: "$dueAmount" },
      },
    },
    { $sort: { _id: 1 } },
  ]);

  res.json(rows);
};

/* =====================================================
   CUSTOMER BALANCES
===================================================== */
exports.customerBalances = async (req, res) => {
  const rows = await Customer.find({ balance: { $gt: 0 } })
    .select("name phone balance")
    .sort("-balance");

  const total = rows.reduce((sum, c) => sum + (c.balance || 0), 0);

  res.json({ total, rows });
};

/* =====================================================
   SUPPLIER PURCHASES (FIXED NAME LOOKUP)
===================================================== */
exports.supplierPurchases = async (req, res) => {
  const match = {};

  if (req.query.from || req.query.to) {
    match.createdAt = {};
    if (req.query.from) match.createdAt.$gte = new Date(req.query.from);
    if (req.query.to) match.createdAt.$lte = new Date(req.query.to);
  }

  const rows = await Purchase.aggregate([
    { $match: match },
    { $unwind: "$items" },

    // Group purchases by supplierId
    {
      $group: {
        _id: "$supplierId",
        totalSpend: { $sum: { $multiply: ["$items.cost", "$items.quantity"] } },
        totalQty: { $sum: "$items.quantity" },
      },
    },

    // Lookup Supplier record
    {
      $lookup: {
        from: Supplier.collection.collectionName, // "suppliers"
        localField: "_id",
        foreignField: "_id",
        as: "supplier",
      },
    },

    // Unwrap supplier array
    {
      $unwind: {
        path: "$supplier",
        preserveNullAndEmptyArrays: true,
      },
    },

    // Projection
    {
      $project: {
        _id: 1,
        totalSpend: 1,
        totalQty: 1,
        supplierName: "$supplier.name",
        supplierPhone: "$supplier.phone",
      },
    },

    { $sort: { totalSpend: -1 } },
  ]);

  res.json(rows);
};
