// controllers/sale.controller.js
const mongoose = require("mongoose");
const Product = require("../models/Product");
const Sale = require("../models/Sale");
const Customer = require("../models/Customer");

const genInv = () => `INV-${Date.now()}`;
const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
const isTxnNotSupported = (err) =>
  err?.code === 20 || /Transaction numbers.*replica set/i.test(err?.message || "");

/* ───────────────── FIFO helpers ───────────────── */

/**
 * Ensure product has fifoLayers initialized.
 * If there is legacy stock (quantity > 0 but no layers),
 * we create ONE opening layer using costPrice.
 */
function ensureFifoLayers(product) {
  if (!Array.isArray(product.fifoLayers)) {
    product.fifoLayers = [];
  }

  if (product.fifoLayers.length === 0) {
    const existingQty = Number(product.quantity || 0);
    if (existingQty > 0) {
      product.fifoLayers.push({
        qty: existingQty,
        unitCost: Number(product.costPrice || 0),
        // purchaseId: null  // legacy stock
      });
    }
  }
}

/**
 * Consume quantity from FIFO layers.
 * Returns { totalCost, newLayers } or throws "out of stock" error.
 */
function consumeFromLayers(layers, qtyToSell, productName = "Product") {
  let remaining = Number(qtyToSell || 0);
  if (remaining <= 0) {
    const err = new Error("Invalid quantity");
    err.status = 400;
    throw err;
  }

  const resultLayers = [];
  let totalCost = 0;

  for (const layer of layers) {
    const layerQty = Number(layer.qty || 0);
    if (layerQty <= 0) continue;

    if (remaining <= 0) {
      // no more to consume; just keep the layer
      resultLayers.push(layer);
      continue;
    }

    const useQty = Math.min(layerQty, remaining);
    const leftover = layerQty - useQty;

    totalCost += useQty * Number(layer.unitCost || 0);

    if (leftover > 0) {
      // keep layer with reduced qty
      resultLayers.push({ ...layer, qty: leftover });
    }
    // else whole layer is consumed

    remaining -= useQty;
  }

  if (remaining > 0) {
    const err = new Error(`${productName} out of stock`);
    err.status = 400;
    throw err;
  }

  return { totalCost, newLayers: resultLayers };
}

/* ───────────────── money helper ───────────────── */
function computeMoney({ subtotal, discount, vatRate, paidNow }) {
  const discountAmount = Math.max(0, Math.min(Number(discount) || 0, subtotal));
  const taxable = Math.max(0, subtotal - discountAmount);
  const vatR = Math.max(0, Number(vatRate) || 0);
  const vatAmount = round2(taxable * vatR);
  const total = round2(taxable + vatAmount);
  const paidAmount = round2(Math.min(Number(paidNow) || 0, total));
  const dueAmount = round2(Math.max(0, total - paidAmount));
  const status = dueAmount === 0 ? "paid" : paidAmount > 0 ? "partial" : "due";
  return {
    discountAmount: round2(discountAmount),
    vatR,
    vatAmount,
    total,
    paidAmount,
    dueAmount,
    status,
  };
}

/* ───────────────── createSale (public) ───────────────── */
exports.createSale = async (req, res) => {
  try {
    return await createSaleWithTxn(req, res);
  } catch (err) {
    if (isTxnNotSupported(err)) {
      // fallback without transactions
      return await createSaleNoTxn(req, res);
    }
    console.error(err);
    return res
      .status(err.status || 500)
      .json({ message: err.message || "Failed to create sale" });
  }
};

/* ───────────────── transactional path (FIFO) ───────────────── */
async function createSaleWithTxn(req, res) {
  const {
    items,
    paidNow = 0,
    customerId = null,
    customer = null,
    discount = 0,
    vatRate = 0.05,
  } = req.body;

  if (!items?.length)
    return res.status(400).json({ message: "No items" });

  const session = await mongoose.startSession();
  session.startTransaction();
  try {
    const ids = items.map((i) => i.productId);
    const products = await Product.find({ _id: { $in: ids } }).session(session);

    // map for faster lookup
    const pMap = new Map(products.map((p) => [String(p._id), p]));

    let subtotal = 0;
    const saleItems = [];

    // (optional) track total COGS per sale if you later add fields
    let totalCogs = 0;

    // 1) Build sale line items & apply FIFO consumption in-memory
    for (const it of items) {
      const pid = String(it.productId);
      const product = pMap.get(pid);
      if (!product) {
        const err = new Error("Product not found");
        err.status = 404;
        throw err;
      }

      const qty = Number(it.quantity) || 0;
      if (qty <= 0) {
        const err = new Error("Invalid quantity");
        err.status = 400;
        throw err;
      }

      // Ensure FIFO layers exist (migrate legacy stock if needed)
      ensureFifoLayers(product);

      // Total stock from layers
      const totalStock = product.fifoLayers.reduce(
        (s, l) => s + Number(l.qty || 0),
        0
      );
      if (totalStock < qty) {
        const err = new Error(`${product.name} out of stock`);
        err.status = 400;
        throw err;
      }

      // Consume FIFO
      const { totalCost, newLayers } = consumeFromLayers(
        product.fifoLayers,
        qty,
        product.name
      );

      // Apply changes to product doc
      product.fifoLayers = newLayers;
      product.quantity = totalStock - qty;
      product.lastSalePrice = product.price; // optional field in Product

      subtotal += product.price * qty;
      totalCogs += totalCost;

      // NOTE: If you want to persist cost per item, extend Sale item schema
      saleItems.push({
        productId: product._id,
        name: product.name,
        price: product.price,
        quantity: qty,
        // costPerUnit: totalCost / qty,
        // costTotal: totalCost,
      });
    }

    subtotal = round2(subtotal);
    const money = computeMoney({ subtotal, discount, vatRate, paidNow });

    // 2) Customer (required for credit)
    let custDoc = null;
    let customerName = "";
    if (money.dueAmount > 0) {
      if (customerId) {
        custDoc = await Customer.findById(customerId).session(session);
        if (!custDoc) {
          const err = new Error("Customer not found");
          err.status = 404;
          throw err;
        }
      } else if (customer?.name) {
        const created = await Customer.create(
          [
            {
              name: customer.name,
              phone: customer.phone || "",
              address: customer.address || "",
              balance: 0,
            },
          ],
          { session }
        );
        custDoc = created[0];
      } else {
        const err = new Error("Customer required for credit sale");
        err.status = 400;
        throw err;
      }
      customerName = custDoc.name;
    }

    // 3) Save product stock & FIFO changes
    for (const p of products) {
      await p.save({ session });
    }

    // 4) Save sale
    const sale = await Sale.create(
      [
        {
          invoiceNumber: genInv(),
          userId: req.user._id,
          customerId: custDoc?._id || null,
          customerName,
          items: saleItems,

          subtotalAmount: subtotal,
          discountAmount: money.discountAmount,
          vatRate: money.vatR,
          vatAmount: money.vatAmount,
          totalAmount: money.total,
          paidAmount: money.paidAmount,
          dueAmount: money.dueAmount,
          status: money.status,

          // If you later add a field on Sale:
          // cogsAmount: round2(totalCogs),
        },
      ],
      { session }
    ).then((a) => a[0]);

    // 5) Update customer balance
    if (custDoc && money.dueAmount > 0) {
      custDoc.balance = round2((custDoc.balance || 0) + money.dueAmount);
      await custDoc.save({ session });
    }

    await session.commitTransaction();
    session.endSession();
    return res.json(sale);
  } catch (err) {
    await session.abortTransaction();
    session.endSession();
    throw err; // outer wrapper handles
  }
}

/* ───────────────── non-transaction fallback (FIFO) ───────────────── */
async function createSaleNoTxn(req, res) {
  const {
    items,
    paidNow = 0,
    customerId = null,
    customer = null,
    discount = 0,
    vatRate = 0.05,
  } = req.body;

  if (!items?.length)
    return res.status(400).json({ message: "No items" });

  try {
    const ids = items.map((i) => i.productId);
    const products = await Product.find({ _id: { $in: ids } });
    const pMap = new Map(products.map((p) => [String(p._id), p]));

    let subtotal = 0;
    const saleItems = [];
    let totalCogs = 0;

    // 1) apply FIFO in memory
    for (const it of items) {
      const pid = String(it.productId);
      const product = pMap.get(pid);
      if (!product) {
        return res.status(404).json({ message: "Product not found" });
      }

      const qty = Number(it.quantity) || 0;
      if (qty <= 0) {
        return res.status(400).json({ message: "Invalid quantity" });
      }

      ensureFifoLayers(product);
      const totalStock = product.fifoLayers.reduce(
        (s, l) => s + Number(l.qty || 0),
        0
      );
      if (totalStock < qty) {
        return res.status(400).json({ message: `${product.name} out of stock` });
      }

      const { totalCost, newLayers } = consumeFromLayers(
        product.fifoLayers,
        qty,
        product.name
      );

      product.fifoLayers = newLayers;
      product.quantity = totalStock - qty;
      product.lastSalePrice = product.price;

      subtotal += product.price * qty;
      totalCogs += totalCost;

      saleItems.push({
        productId: product._id,
        name: product.name,
        price: product.price,
        quantity: qty,
        // costPerUnit: totalCost / qty,
        // costTotal: totalCost,
      });
    }

    subtotal = round2(subtotal);
    const money = computeMoney({ subtotal, discount, vatRate, paidNow });

    // 2) customer
    let custDoc = null;
    let customerName = "";
    if (money.dueAmount > 0) {
      if (customerId) {
        custDoc = await Customer.findById(customerId);
        if (!custDoc)
          return res.status(404).json({ message: "Customer not found" });
      } else if (customer?.name) {
        custDoc = await Customer.create({
          name: customer.name,
          phone: customer.phone || "",
          address: customer.address || "",
          balance: 0,
        });
      } else {
        return res
          .status(400)
          .json({ message: "Customer required for credit sale" });
      }
      customerName = custDoc.name;
    }

    // 3) save products
    for (const p of products) {
      await p.save();
    }

    // 4) save sale
    const sale = await Sale.create({
      invoiceNumber: genInv(),
      userId: req.user._id,
      customerId: custDoc?._id || null,
      customerName,
      items: saleItems,

      subtotalAmount: subtotal,
      discountAmount: money.discountAmount,
      vatRate: money.vatR,
      vatAmount: money.vatAmount,
      totalAmount: money.total,
      paidAmount: money.paidAmount,
      dueAmount: money.dueAmount,
      status: money.status,

      // cogsAmount: round2(totalCogs),
    });

    // 5) update customer balance
    if (custDoc && money.dueAmount > 0) {
      custDoc.balance = round2((custDoc.balance || 0) + money.dueAmount);
      await custDoc.save();
    }

    return res.json(sale);
  } catch (err) {
    console.error(err);
    return res
      .status(err.status || 500)
      .json({ message: err.message || "Failed to create sale" });
  }
}

/* ───────────────── list / get / print ───────────────── */
exports.listSales = async (req, res) => {
  const q = {};
  if (req.query.mine === "1") q.userId = req.user._id;
  const sales = await Sale.find(q).sort("-createdAt");
  res.json(sales);
};

exports.getSale = async (req, res) => {
  const s = await Sale.findById(req.params.id);
  if (!s) return res.status(404).json({ message: "Not found" });
  res.json(s);
};

exports.printSale = async (req, res) => {
  const s = await Sale.findById(req.params.id);
  if (!s) return res.status(404).json({ message: "Not found" });
  const subtotal =
    s.subtotalAmount != null
      ? s.subtotalAmount
      : (s.totalAmount || 0) + (s.discountAmount || 0) - (s.vatAmount || 0);
  const taxable = round2(Math.max(0, subtotal - (s.discountAmount || 0)));
  res.json({
    invoiceNumber: s.invoiceNumber,
    customerName: s.customerName,
    items: s.items,
    subtotal,
    discount: s.discountAmount || 0,
    taxable,
    vatRate: s.vatRate || 0,
    vatAmount: s.vatAmount || 0,
    total: s.totalAmount,
    paid: s.paidAmount,
    due: s.dueAmount,
    status: s.status,
    date: s.createdAt,
    // cogsAmount: s.cogsAmount,  // if you add it later
  });
};

/* ───────────────── deleteSale (⚠️ NOT FIFO-safe) ───────────────── */
// Still just adjusts quantity; does not restore fifoLayers correctly,
// because we didn't store which layers were consumed.
// In real FIFO accounting, better to forbid deleting sales or store
// detailed cost layers per line to be able to reverse.
exports.deleteSale = async (req, res) => {
  try {
    return await deleteSaleWithTxn(req, res);
  } catch (err) {
    if (isTxnNotSupported(err)) return await deleteSaleNoTxn(req, res);
    console.error(err);
    return res
      .status(500)
      .json({ message: err.message || "Failed to delete sale" });
  }
};

async function deleteSaleWithTxn(req, res) {
  const session = await mongoose.startSession();
  session.startTransaction();
  try {
    const sale = await Sale.findById(req.params.id).session(session);
    if (!sale) {
      await session.abortTransaction();
      session.endSession();
      return res.status(404).json({ message: "Sale not found" });
    }

    for (const it of sale.items) {
      await Product.updateOne(
        { _id: it.productId },
        { $inc: { quantity: it.quantity } },
        { session }
      );
    }

    if (sale.customerId && sale.dueAmount > 0) {
      const cust = await Customer.findById(sale.customerId).session(session);
      if (cust) {
        cust.balance = round2(
          Math.max(0, (cust.balance || 0) - sale.dueAmount)
        );
        await cust.save({ session });
      }
    }

    await sale.deleteOne({ session });
    await session.commitTransaction();
    session.endSession();
    res.json({ message: "Sale deleted" });
  } catch (err) {
    await session.abortTransaction();
    session.endSession();
    throw err;
  }
}

async function deleteSaleNoTxn(req, res) {
  try {
    const sale = await Sale.findById(req.params.id);
    if (!sale) return res.status(404).json({ message: "Sale not found" });

    for (const it of sale.items) {
      await Product.updateOne(
        { _id: it.productId },
        { $inc: { quantity: it.quantity } }
      );
    }

    if (sale.customerId && sale.dueAmount > 0) {
      const cust = await Customer.findById(sale.customerId);
      if (cust) {
        cust.balance = round2(
          Math.max(0, (cust.balance || 0) - sale.dueAmount)
        );
        await cust.save();
      }
    }

    await sale.deleteOne();
    res.json({ message: "Sale deleted" });
  } catch (err) {
    console.error(err);
    res
      .status(500)
      .json({ message: err.message || "Failed to delete sale" });
  }
}
