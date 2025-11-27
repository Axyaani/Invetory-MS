// routes/payment.routes.js
const express = require("express");
const router = express.Router();

const { protect } = require("../middleware/auth");
const {
  recordPayment,
  listPayments,
} = require("../controllers/payment.controller");

router.post("/", protect, recordPayment);
router.get("/", protect, listPayments);

module.exports = router;
