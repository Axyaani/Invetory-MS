// controllers/product.controller.js
const fs = require("fs");
const path = require("path");
const Product = require("../models/Product");

// Build a public URL for saved files (served via app.use("/uploads", express.static("uploads")))
const toPublicUrl = (req, file) => {
  if (!file) return null;
  // If your multer storage puts files in uploads/products, expose that path
  const filename = file.filename || path.basename(file.path || "");
  return `/uploads/products/${filename}`;
};

// Safely delete a file if it exists
const safeUnlink = (abs) => {
  try {
    if (abs && fs.existsSync(abs)) fs.unlinkSync(abs);
  } catch (_) {}
};

// ----------- CREATE -----------
exports.createProduct = async (req, res) => {
  try {
    const payload = {
      name: String(req.body.name || "").trim(),
      price: Number(req.body.price),
      costPrice: Number(req.body.costPrice || 0),
      quantity: Number(req.body.quantity || 0),
    };

    if (!payload.name || !Number.isFinite(payload.price)) {
      return res.status(400).json({ message: "Name and price are required" });
    }

    // image is optional
    if (req.file) {
      payload.image = toPublicUrl(req, req.file);
    }

    const p = await Product.create(payload);
    res.status(201).json(p);
  } catch (err) {
    res.status(400).json({ message: err.message || "Create failed" });
  }
};

// ----------- LIST (search + status + sort + pagination) -----------
exports.listProducts = async (req, res) => {
  try {
    const search = String(req.query.search || "").trim();
    const status = String(req.query.status || "all"); // in-stock | low-stock | out-of-stock | all

    const page = Math.max(1, Number(req.query.page || 1));
    const limit = Math.max(1, Math.min(100, Number(req.query.limit || 10)));
    const skip = (page - 1) * limit;

    // sort
    const sortByRaw = String(req.query.sortBy || "createdAt");
    const sortDirRaw = String(req.query.sortDir || "desc");
    const dir = sortDirRaw === "asc" ? 1 : -1;

    const allowedSort = new Set(["name", "price", "quantity", "createdAt"]);
    const sortBy = allowedSort.has(sortByRaw) ? sortByRaw : "createdAt";
    const sort = { [sortBy]: dir };

    // filter
    const match = {};
    if (search) match.name = { $regex: search, $options: "i" };

    // status filter on quantity
    if (status === "in-stock") match.quantity = { $gt: 10 };
    if (status === "low-stock") match.quantity = { $gt: 0, $lte: 10 };
    if (status === "out-of-stock") match.quantity = { $lte: 0 };

    const [items, total] = await Promise.all([
      Product.find(match).sort(sort).skip(skip).limit(limit),
      Product.countDocuments(match),
    ]);

    res.json({ items, total, page, limit });
  } catch (err) {
    res.status(400).json({ message: err.message || "List failed" });
  }
};

// ----------- GET ONE -----------
exports.getProduct = async (req, res) => {
  try {
    const p = await Product.findById(req.params.id);
    if (!p) return res.status(404).json({ message: "Not found" });
    res.json(p);
  } catch (err) {
    res.status(400).json({ message: err.message || "Fetch failed" });
  }
};

// ----------- UPDATE -----------
exports.updateProduct = async (req, res) => {
  try {
    const updates = {};
    if (req.body.name !== undefined) updates.name = String(req.body.name).trim();
    if (req.body.price !== undefined) updates.price = Number(req.body.price);
    if (req.body.costPrice !== undefined) updates.costPrice = Number(req.body.costPrice);
    if (req.body.quantity !== undefined) updates.quantity = Number(req.body.quantity);

    // if new image, plan to delete old one after successful update
    let oldImageAbsPath = null;
    if (req.file) {
      updates.image = toPublicUrl(req, req.file);
      const current = await Product.findById(req.params.id).lean();
      if (current?.image) {
        oldImageAbsPath = path.join(process.cwd(), current.image.replace(/^\//, ""));
      }
    }

    const p = await Product.findByIdAndUpdate(req.params.id, updates, {
      new: true,
      runValidators: true,
    });
    if (!p) return res.status(404).json({ message: "Not found" });

    if (oldImageAbsPath) safeUnlink(oldImageAbsPath);
    res.json(p);
  } catch (err) {
    res.status(400).json({ message: err.message || "Update failed" });
  }
};

// ----------- DELETE -----------
exports.deleteProduct = async (req, res) => {
  try {
    const p = await Product.findById(req.params.id);
    if (!p) return res.status(404).json({ message: "Not found" });

    await Product.findByIdAndDelete(req.params.id);

    if (p.image) {
      const abs = path.join(process.cwd(), p.image.replace(/^\//, ""));
      safeUnlink(abs);
    }

    res.json({ message: "Deleted" });
  } catch (err) {
    res.status(400).json({ message: err.message || "Delete failed" });
  }
};
