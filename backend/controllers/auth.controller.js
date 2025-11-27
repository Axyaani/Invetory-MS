const jwt = require("jsonwebtoken");
const User = require("../models/User");

/* ---------------------------------------
   Helpers
----------------------------------------- */

// Sign JWT
const sign = (u) =>
  jwt.sign({ id: u._id, role: u.role }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES || "7d",
  });

// Remove password before sending to frontend
const publicUser = (u) => ({
  id: u._id,
  name: u.name,
  email: u.email,
  role: u.role,
  image: u.image || null,
  createdAt: u.createdAt,
  updatedAt: u.updatedAt,
});

// Build image path from uploaded file
const buildUserImagePath = (req) => {
  if (!req.file) return null;
  return `/uploads/users/${req.file.filename}`;
};

/* =========================
   AUTH
========================= */

// First admin
exports.registerAdmin = async (req, res) => {
  const { name, email, password } = req.body;

  if (!name || !email || !password) {
    return res
      .status(400)
      .json({ message: "Name, email and password are required" });
  }

  const exists = await User.findOne({ email });
  if (exists) return res.status(400).json({ message: "Email already in use" });

  const image = buildUserImagePath(req);

  const admin = await User.create({
    name,
    email,
    password,
    role: "admin",
    image,
  });

  res.json(publicUser(admin));
};

// Admin creates user
exports.createUser = async (req, res) => {
  const { name, email, password, role = "user" } = req.body;

  if (!name || !email || !password) {
    return res
      .status(400)
      .json({ message: "Name, email and password are required" });
  }

  const exists = await User.findOne({ email });
  if (exists) return res.status(400).json({ message: "Email already in use" });

  const image = buildUserImagePath(req); // uploaded image

  const user = await User.create({
    name,
    email,
    password,
    role,
    image,
  });

  res.json(publicUser(user));
};

// Login
exports.login = async (req, res) => {
  const { email, password } = req.body;
  const u = await User.findOne({ email });

  if (!u || !(await u.comparePassword(password))) {
    return res.status(401).json({ message: "Invalid credentials" });
  }

  res.json({
    token: sign(u),
    user: publicUser(u),
  });
};

// Get current logged-in user
exports.me = async (req, res) => {
  const id = req.user?.id || req.user?._id;
  if (!id) return res.status(401).json({ message: "Not authenticated" });

  const u = await User.findById(id);
  if (!u) return res.status(404).json({ message: "User not found" });

  res.json(publicUser(u));
};

/* =========================
   USER MANAGEMENT (ADMIN)
========================= */

// List users
exports.listUsers = async (req, res) => {
  const { search } = req.query;

  const query = {};
  if (search) {
    query.$or = [
      { name: new RegExp(search, "i") },
      { email: new RegExp(search, "i") },
    ];
  }

  const users = await User.find(query).sort({ createdAt: -1 });
  res.json(users.map(publicUser));
};

// Get one user
exports.getUser = async (req, res) => {
  const u = await User.findById(req.params.id);
  if (!u) return res.status(404).json({ message: "User not found" });

  res.json(publicUser(u));
};

// Update user
exports.updateUser = async (req, res) => {
  const { name, email, role, password, image } = req.body;

  const u = await User.findById(req.params.id);
  if (!u) return res.status(404).json({ message: "User not found" });

  // Email update + check unique
  if (email && email !== u.email) {
    const exists = await User.findOne({ email });
    if (exists && String(exists._id) !== String(u._id)) {
      return res.status(400).json({ message: "Email already in use" });
    }
    u.email = email;
  }

  if (name !== undefined) u.name = name;
  if (role !== undefined) u.role = role;

  // Uploaded image replaces old
  const uploadedImage = buildUserImagePath(req);
  if (uploadedImage) {
    u.image = uploadedImage;
  } else if (image !== undefined) {
    u.image = image; // fallback
  }

  if (password) {
    u.password = password; // hashed via pre-save hook
  }

  await u.save();

  res.json(publicUser(u));
};

// Delete user
exports.deleteUser = async (req, res) => {
  const { id } = req.params;

  if (String(id) === String(req.user.id || req.user._id)) {
    return res
      .status(400)
      .json({ message: "You cannot delete your own account" });
  }

  const u = await User.findByIdAndDelete(id);
  if (!u) return res.status(404).json({ message: "User not found" });

  res.json({ message: "User deleted" });
};
