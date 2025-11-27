const express = require("express");
const router = express.Router();

const upload = require("../middleware/upload");
const { protect, requireAdmin } = require("../middleware/auth");

const {
  createProduct,
  listProducts,
  getProduct,
  updateProduct,
  deleteProduct,
} = require("../controllers/product.controller");

router.post("/", protect, requireAdmin, upload.single("image"), createProduct);
router.get("/", protect, listProducts);
router.get("/:id", protect, getProduct);
router.put("/:id", protect, requireAdmin, upload.single("image"), updateProduct);
router.delete("/:id", protect, requireAdmin, deleteProduct);

module.exports = router;
