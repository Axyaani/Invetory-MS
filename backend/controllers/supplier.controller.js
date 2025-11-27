// controllers/supplier.controller.js
const Supplier = require("../models/Supplier");

/* ----------------------- helpers ----------------------- */
const clean = (s) => String(s || "").trim();
const ciExact = (s) => new RegExp(`^${String(s || "").trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i");

/* ----------------------- CREATE ------------------------ */
exports.createSupplier = async (req, res) => {
  try {
    const name = clean(req.body.name);
    const phone = clean(req.body.phone);
    const address = clean(req.body.address);

    if (!name) return res.status(400).json({ message: "Name is required" });

    // prevent duplicates by (name + phone), case-insensitive on name
    const exists = await Supplier.findOne({ name: ciExact(name), phone });
    if (exists) return res.status(409).json({ message: "Supplier already exists" });

    const s = await Supplier.create({ name, phone, address });
    return res.status(201).json(s);
  } catch (err) {
    if (err?.code === 11000) {
      return res.status(409).json({ message: "Supplier already exists" });
    }
    return res.status(400).json({ message: err.message || "Create failed" });
  }
};

/* ----------------------- LIST ------------------------- */
// Supports: ?search= &page= &limit=
exports.listSuppliers = async (req, res) => {
  try {
    const search = clean(req.query.search);
    const page = Math.max(1, Number(req.query.page || 1));
    const limit = Math.min(100, Math.max(1, Number(req.query.limit || 50)));
    const skip = (page - 1) * limit;

    const q = search ? { name: { $regex: search, $options: "i" } } : {};

    const [items, total] = await Promise.all([
      Supplier.find(q).sort({ createdAt: -1 }).skip(skip).limit(limit),
      Supplier.countDocuments(q),
    ]);

    return res.json({ items, total, page, limit });
  } catch (err) {
    return res.status(400).json({ message: err.message || "List failed" });
  }
};

/* ----------------------- GET ONE ---------------------- */
exports.getSupplier = async (req, res) => {
  try {
    const s = await Supplier.findById(req.params.id);
    if (!s) return res.status(404).json({ message: "Not found" });
    return res.json(s);
  } catch (err) {
    return res.status(400).json({ message: err.message || "Fetch failed" });
  }
};

/* ----------------------- UPDATE ----------------------- */
// Prevent changing into a duplicate (name+phone)
exports.updateSupplier = async (req, res) => {
  try {
    const name = req.body.name !== undefined ? clean(req.body.name) : undefined;
    const phone = req.body.phone !== undefined ? clean(req.body.phone) : undefined;
    const address = req.body.address !== undefined ? clean(req.body.address) : undefined;

    const updates = {};
    if (name !== undefined) updates.name = name;
    if (phone !== undefined) updates.phone = phone;
    if (address !== undefined) updates.address = address;

    // If name/phone provided, ensure uniqueness against others
    if (updates.name !== undefined || updates.phone !== undefined) {
      const current = await Supplier.findById(req.params.id).lean();
      if (!current) return res.status(404).json({ message: "Not found" });

      const newName = updates.name ?? current.name;
      const newPhone = updates.phone ?? current.phone;

      const clash = await Supplier.findOne({
        _id: { $ne: req.params.id },
        name: ciExact(newName),
        phone: newPhone,
      }).lean();

      if (clash) return res.status(409).json({ message: "Supplier already exists" });
    }

    const s = await Supplier.findByIdAndUpdate(req.params.id, updates, {
      new: true,
      runValidators: true,
    });
    if (!s) return res.status(404).json({ message: "Not found" });
    return res.json(s);
  } catch (err) {
    if (err?.code === 11000) {
      return res.status(409).json({ message: "Supplier already exists" });
    }
    return res.status(400).json({ message: err.message || "Update failed" });
  }
};

/* ----------------------- DELETE ----------------------- */
exports.deleteSupplier = async (req, res) => {
  try {
    const s = await Supplier.findByIdAndDelete(req.params.id);
    if (!s) return res.status(404).json({ message: "Not found" });
    return res.json({ message: "Deleted" });
  } catch (err) {
    return res.status(400).json({ message: err.message || "Delete failed" });
  }
};
