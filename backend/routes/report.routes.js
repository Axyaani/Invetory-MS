const express = require("express");
const router = express.Router();

const { protect } = require("../middleware/auth");
const {
  stockOnHand,
  lowStock,
  salesSummary,
  customerBalances,
  supplierPurchases,
} = require("../controllers/report.controller");

router.get("/stock", protect, stockOnHand);
router.get("/low-stock", protect, lowStock);
router.get("/sales-summary", protect, salesSummary);
router.get("/customer-balances", protect, customerBalances);
router.get("/supplier-purchases", protect, supplierPurchases);

module.exports = router;
