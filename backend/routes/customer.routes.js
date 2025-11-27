// routes/customer.routes.js
const express = require("express");
const router = express.Router();
const { protect, requireAdmin } = require("../middleware/auth");

const {
  createCustomer,
  listCustomers,
  getCustomer,
  updateCustomer,
  deleteCustomer,
  customerStatement,
  listCustomersWithBalance,
} = require("../controllers/customer.controller");

/* ===============================
   PUBLIC FOR ALL AUTH USERS
   (Admin + Cashier)
================================= */

// List customers (for sales, dashboard, etc.)
router.get("/", protect, listCustomers);

// Customer balances (dashboard + cashier)
router.get("/with-balance", protect, listCustomersWithBalance);

// Single customer details
router.get("/:id", protect, getCustomer);

// Statement (cashier needs this)
router.get("/:id/statement", protect, customerStatement);


/* ===============================
   ADMIN ONLY
================================= */

// Create new customer
router.post("/", protect, requireAdmin, createCustomer);

// Update customer
router.put("/:id", protect, requireAdmin, updateCustomer);

// Delete customer
router.delete("/:id", protect, requireAdmin, deleteCustomer);

module.exports = router;
