// controllers/purchase.controller.js
const Purchase = require("../models/Purchase");
const Product = require("../models/Product");

// Generate invoice number
const genPurNo = () => `PUR-${Date.now()}`;

/* =====================================================
   CREATE PURCHASE  (with FIFO layers)
===================================================== */
exports.createPurchase = async (req, res) => {
  const { supplierId, items, invoiceNumber, note } = req.body;

  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ message: "No items" });
  }

  // 1) Load all products in one query
  const productIds = [...new Set(items.map((it) => it.productId))];
  const products = await Product.find({ _id: { $in: productIds } });

  const productMap = new Map(products.map((p) => [String(p._id), p]));

  let total = 0;

  // Helper: layers to add per product for this purchase
  const layersToAdd = {};

  // 2) Validate items + compute total
  for (const it of items) {
    const pid = String(it.productId);
    const p = productMap.get(pid);

    if (!p) {
      return res.status(404).json({ message: "Product not found" });
    }

    const qty = Number(it.quantity || 0);
    const unitCost = Number(it.cost || 0);

    if (qty <= 0) {
      return res.status(400).json({ message: "Invalid quantity for a purchase item" });
    }
    if (unitCost < 0) {
      return res.status(400).json({ message: "Invalid cost for a purchase item" });
    }

    total += unitCost * qty;

    if (!layersToAdd[pid]) layersToAdd[pid] = [];
    layersToAdd[pid].push({ qty, unitCost });
  }

  // 3) Create Purchase document first
  const purchase = await Purchase.create({
    supplierId,
    items,
    note: note || "",
    invoiceNumber: invoiceNumber || genPurNo(),
    totalAmount: total,
  });

  // 4) Update each product's stock + FIFO layers
  for (const [pid, product] of productMap.entries()) {
    const productItems = layersToAdd[pid];
    if (!productItems || productItems.length === 0) continue;

    // existing layers
    let layers = Array.isArray(product.fifoLayers) ? [...product.fifoLayers] : [];

    // 🔄 Backwards-compatible migration:
    // If there were no layers but quantity > 0, treat old stock as one opening layer
    if (layers.length === 0 && Number(product.quantity || 0) > 0) {
      layers.push({
        qty: Number(product.quantity || 0),
        unitCost: Number(product.costPrice || 0),
        // purchaseId left null for legacy stock
      });
    }

    // Add new layers from this purchase
    for (const l of productItems) {
      layers.push({
        qty: l.qty,
        unitCost: l.unitCost,
        purchaseId: purchase._id, // optional, but useful for tracing
        createdAt: new Date(),
      });
    }

    // Recalculate quantity from FIFO layers
    const newQty = layers.reduce((sum, layer) => sum + Number(layer.qty || 0), 0);

    // Last layer's cost = most recent purchase cost
    const lastLayer = layers[layers.length - 1];

    product.fifoLayers = layers;
    product.quantity = newQty;
    product.costPrice = lastLayer ? lastLayer.unitCost : product.costPrice;
    product.lastPurchaseCost = lastLayer ? lastLayer.unitCost : product.lastPurchaseCost;

    await product.save();
  }

  return res.json(purchase);
};

/* =====================================================
   LIST ALL PURCHASES
===================================================== */
exports.listPurchases = async (req, res) => {
  const search = req.query.search || "";

  const match = search
    ? {
        $or: [
          { invoiceNumber: { $regex: search, $options: "i" } },
          { note: { $regex: search, $options: "i" } },
        ],
      }
    : {};

  const purchases = await Purchase.find(match)
    .sort("-createdAt")
    .populate("supplierId", "name")
    .populate("items.productId", "name");

  res.json(purchases);
};

/* =====================================================
   GET SINGLE PURCHASE
===================================================== */
exports.getPurchase = async (req, res) => {
  try {
    const p = await Purchase.findById(req.params.id)
      .populate("supplierId", "name")
      .populate("items.productId", "name");

    if (!p) {
      return res.status(404).json({ message: "Purchase not found" });
    }

    res.json(p);
  } catch (err) {
    res.status(400).json({ message: err.message || "Error fetching purchase" });
  }
};

/* =====================================================
   UPDATE PURCHASE
   (⚠️ This does NOT adjust FIFO or stock.
    Usually better to forbid editing old purchases.)
===================================================== */
exports.updatePurchase = async (req, res) => {
  try {
    const updated = await Purchase.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
    })
      .populate("supplierId", "name")
      .populate("items.productId", "name");

    if (!updated) {
      return res.status(404).json({ message: "Purchase not found" });
    }

    res.json(updated);
  } catch (err) {
    res.status(400).json({ message: err.message || "Update failed" });
  }
};

/* =====================================================
   DELETE PURCHASE
   ⚠️ Currently only deletes the document.
   Does NOT roll back stock/FIFO (dangerous if you have sales).
   In real systems, better to lock historic purchases or
   implement a proper stock reversal that respects FIFO.
===================================================== */
exports.deletePurchase = async (req, res) => {
  try {
    const p = await Purchase.findById(req.params.id);
    if (!p) {
      return res.status(404).json({ message: "Purchase not found" });
    }

    await Purchase.findByIdAndDelete(req.params.id);
    res.json({ message: "Purchase deleted" });
  } catch (err) {
    res.status(400).json({ message: err.message || "Delete failed" });
  }
};
