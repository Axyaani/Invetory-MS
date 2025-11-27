// routes/sales.js
const express = require("express");
const router = express.Router();

const { protect } = require("../middleware/auth");
const { canPrintInvoice } = require("../middleware/invoice");

const {
  createSale,
  listSales,
  getSale,
  printSale,
  updatePayment,
  deleteSale,
} = require("../controllers/sale.controller");

// ============================
//        SALES ROUTES
// ============================

// Create a new sale
router.post("/", protect, createSale);

// List all sales
router.get("/", protect, listSales);

// Get a single sale (SaleView)
router.get("/:id", protect, getSale);

// Add extra payment to an existing sale
// router.patch("/:id/pay", protect, updatePayment);

// Delete a sale (restore stock + adjust customer balance)
router.delete("/:id", protect, deleteSale);

// Print invoice (restricted)
router.get("/:id/print", protect, canPrintInvoice, printSale);

module.exports = router;
