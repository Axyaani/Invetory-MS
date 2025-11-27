const express = require("express");
const router = express.Router();

const { protect, requireAdmin } = require("../middleware/auth");
const {
  createPurchase,
  listPurchases,
  getPurchase,
  updatePurchase,
  deletePurchase,
} = require("../controllers/purchase.controller");

// ====================
//   /purchase
// ====================
router
  .route("/")
  .post(protect, requireAdmin, createPurchase)
  .get(protect, requireAdmin, listPurchases);

// ====================
//   /purchase/:id
// ====================
router
  .route("/:id")
  .get(protect, requireAdmin, getPurchase)
  .put(protect, requireAdmin, updatePurchase)
  .delete(protect, requireAdmin, deletePurchase);

module.exports = router;
