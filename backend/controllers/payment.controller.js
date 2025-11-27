// controllers/payment.controller.js
const Payment = require("../models/Payment");
const Customer = require("../models/Customer");
const Sale = require("../models/Sale");

/* ============================
   ➤ Record a payment
============================ */
exports.recordPayment = async (req, res) => {
  let { customerId, saleId = null, amount, method = "cash", note = "" } =
    req.body;

  amount = Number(amount);

  if (!amount || amount <= 0) {
    return res.status(400).json({ message: "Invalid amount" });
  }

  const customer = await Customer.findById(customerId);
  if (!customer)
    return res.status(404).json({ message: "Customer not found" });

  // If paying for a specific sale
  let sale = null;
  if (saleId) {
    sale = await Sale.findById(saleId);
    if (!sale) {
      return res.status(404).json({ message: "Sale not found" });
    }
    if (amount > sale.dueAmount) {
      return res.status(400).json({
        message: "Amount cannot be more than Sale Due",
      });
    }
  }

  // Create payment record
  const payment = await Payment.create({
    customerId,
    saleId: sale ? sale._id : null,
    amount,
    method,
    note,
  });

  // Update customer balance
  customer.balance = Math.max(0, Number(customer.balance || 0) - amount);
  await customer.save();

  // Update sale balance
  if (sale) {
    sale.paidAmount = Number(sale.paidAmount || 0) + amount;
    sale.dueAmount = Math.max(0, sale.totalAmount - sale.paidAmount);
    sale.status =
      sale.dueAmount === 0 ? "paid" : sale.paidAmount > 0 ? "partial" : "due";
    await sale.save();
  }

  res.json({
    message: "Payment recorded successfully",
    payment,
    customerBalance: customer.balance,
  });
};

/* ============================
   ➤ List payments
============================ */
exports.listPayments = async (req, res) => {
  const filter = {};
  if (req.query.customerId) filter.customerId = req.query.customerId;
  if (req.query.saleId) filter.saleId = req.query.saleId; // optional

  const payments = await Payment.find(filter)
    .populate("customerId", "name phone")
    .populate("saleId", "invoiceNumber totalAmount")
    .sort("-createdAt");

  res.json(payments);
};
