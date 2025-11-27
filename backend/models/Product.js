const mongoose = require("mongoose");

const fifoLayerSchema = new mongoose.Schema(
  {
    qty: {
      type: Number,
      required: true,
      min: 0,
    },
    unitCost: {
      type: Number,
      required: true,
      min: 0,
    },
    // optional reference to the purchase that created this layer
    purchaseId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Purchase",
      default: null,
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false }
);

const productSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 120,
      index: true,
    },

    // selling price
    price: {
      type: Number,
      required: true,
      min: 0,
    },

    // last (or default) purchase cost
    costPrice: {
      type: Number,
      default: 0,
      min: 0,
    },

    // total quantity in stock (sum of fifoLayers.qty)
    quantity: {
      type: Number,
      default: 0,
      min: 0,
    },

    image: {
      type: String, // optional
      default: null,
    },

    /* -----------------------------------
       ✅ FIFO layers for cost tracking
       Each purchase adds one layer:
       { qty, unitCost, purchaseId }
       Sales consume from oldest layer first.
    ------------------------------------*/
    fifoLayers: {
      type: [fifoLayerSchema],
      default: [],
    },

    // optional: quickly see last purchase cost
    lastPurchaseCost: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  { timestamps: true }
);

/* -----------------------------------
 ✅ Virtual: stock status
------------------------------------*/
productSchema.virtual("status").get(function () {
  const q = Number(this.quantity || 0);
  if (q <= 0) return "out-of-stock";
  if (q <= 10) return "low-stock";
  return "in-stock";
});

/* -----------------------------------
 ✅ JSON & object options
    ‣ Include virtuals in JSON
    ‣ Remove __v
------------------------------------*/
productSchema.set("toJSON", {
  virtuals: true,
  transform: (_doc, ret) => {
    delete ret.__v;
    return ret;
  },
});

productSchema.set("toObject", { virtuals: true });

/* -----------------------------------
 ✅ Index newest first
------------------------------------*/
productSchema.index({ createdAt: -1 });

module.exports = mongoose.model("Product", productSchema);
