const express = require("express");
const router = express.Router();

const { protect, requireAdmin } = require("../middleware/auth");
const {
  createSupplier,
  listSuppliers,
  getSupplier,
  updateSupplier,
  deleteSupplier,
} = require("../controllers/supplier.controller");

router.post("/", protect, requireAdmin, createSupplier);
router.get("/", protect, listSuppliers);
router.get("/:id", protect, getSupplier);
router.put("/:id", protect, requireAdmin, updateSupplier);
router.delete("/:id", protect, requireAdmin, deleteSupplier);

module.exports = router;
