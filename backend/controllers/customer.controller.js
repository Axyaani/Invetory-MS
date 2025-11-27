// controllers/customer.controller.js
const Customer = require("../models/Customer");
const Sale = require("../models/Sale");
const Payment = require("../models/Payment");

/* =========================
   ✅ CREATE
========================= */
exports.createCustomer = async (req, res) => {
  try {
    const c = await Customer.create(req.body);
    res.status(201).json(c);
  } catch (err) {
    res.status(400).json({ message: err.message || "Create failed" });
  }
};

/* =========================
   ✅ LIST (with optional search)
========================= */
exports.listCustomers = async (req, res) => {
  try {
    const q = req.query.search
      ? { name: { $regex: req.query.search, $options: "i" } }
      : {};

    const customers = await Customer.find(q).sort("-createdAt");
    res.json(customers);
  } catch (err) {
    res.status(400).json({ message: err.message || "List failed" });
  }
};

/* =========================
   ✅ GET ONE
========================= */
exports.getCustomer = async (req, res) => {
  try {
    const c = await Customer.findById(req.params.id);
    if (!c) return res.status(404).json({ message: "Not found" });
    res.json(c);
  } catch (err) {
    res.status(400).json({ message: err.message || "Fetch failed" });
  }
};

/* =========================
   ✅ UPDATE
========================= */
exports.updateCustomer = async (req, res) => {
  try {
    const c = await Customer.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true,
    });
    if (!c) return res.status(404).json({ message: "Not found" });
    res.json(c);
  } catch (err) {
    res.status(400).json({ message: err.message || "Update failed" });
  }
};

/* =========================
   ✅ DELETE
========================= */
exports.deleteCustomer = async (req, res) => {
  try {
    const c = await Customer.findByIdAndDelete(req.params.id);
    if (!c) return res.status(404).json({ message: "Not found" });
    res.json({ message: "Deleted" });
  } catch (err) {
    res.status(400).json({ message: err.message || "Delete failed" });
  }
};

/* =========================
   ✅ STATEMENT (sales + payments)
   - For showing all invoices & payments history
========================= */
exports.customerStatement = async (req, res) => {
  try {
    const id = req.params.id;

    const [sales, pays] = await Promise.all([
      Sale.find({ customerId: id }).sort("createdAt"),
      Payment.find({ customerId: id }).sort("createdAt"),
    ]);

    res.json({ sales, payments: pays });
  } catch (err) {
    res.status(400).json({ message: err.message || "Statement failed" });
  }
};

/* =========================
   (Optional) ✅ LIST WITH BALANCE
   - If you want to show calculated balance from Sales & Payments
========================= */
exports.listCustomersWithBalance = async (req, res) => {
  try {
    const customers = await Customer.find().lean();

    const customerIds = customers.map((c) => c._id);

    const [salesAgg, paysAgg] = await Promise.all([
      Sale.aggregate([
        { $match: { customerId: { $in: customerIds } } },
        {
          $group: {
            _id: "$customerId",
            totalDue: { $sum: "$dueAmount" },
          },
        },
      ]),
      Payment.aggregate([
        { $match: { customerId: { $in: customerIds } } },
        {
          $group: {
            _id: "$customerId",
            totalPaid: { $sum: "$amount" },
          },
        },
      ]),
    ]);

    const dueMap = new Map(salesAgg.map((s) => [String(s._id), s.totalDue || 0]));
    const payMap = new Map(paysAgg.map((p) => [String(p._id), p.totalPaid || 0]));

    const result = customers.map((c) => {
      const id = String(c._id);
      const totalDue = dueMap.get(id) || 0;
      const totalPaid = payMap.get(id) || 0;
      const balance = totalDue - totalPaid;

      return {
        ...c,
        balance,
      };
    });

    res.json(result);
  } catch (err) {
    res.status(400).json({ message: err.message || "List with balance failed" });
  }
};
