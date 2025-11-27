// routes/auth.js
const express = require("express");
const router = express.Router();

const upload = require("../middleware/upload");           // ⬅️ add this
const { protect, requireAdmin } = require("../middleware/auth");
const {
  registerAdmin,
  createUser,
  login,
  me,
  listUsers,
  getUser,
  updateUser,
  deleteUser,
} = require("../controllers/auth.controller");

/* ========== AUTH ========== */

// First admin (no auth required)
router.post(
  "/register-admin",
  upload.single("image"),          // ⬅️ optional image upload
  registerAdmin
);

// Login (no auth required)
router.post("/login", login);

// Current user (needs token)
router.get("/me", protect, me);

/* ========== ADMIN: CREATE USER ========== */

// Admin creates user
router.post(
  "/register",
  protect,
  requireAdmin,
  upload.single("image"),          // ⬅️ optional image upload
  createUser
);

/* ========== ADMIN: USER MANAGEMENT ========== */

// GET /api/auth/users
router.get("/users", protect, requireAdmin, listUsers);

// GET /api/auth/users/:id
router.get("/users/:id", protect, requireAdmin, getUser);

// PUT /api/auth/users/:id
router.put(
  "/users/:id",
  protect,
  requireAdmin,
  upload.single("image"),          // ⬅️ optional new image
  updateUser
);

// DELETE /api/auth/users/:id
router.delete("/users/:id", protect, requireAdmin, deleteUser);

module.exports = router;
