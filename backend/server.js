// server.js
require("dotenv").config();

const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const path = require("path");

// Optional (loaded only if installed)
let helmet, morgan;
try { helmet = require("helmet"); } catch {}
try { morgan = require("morgan"); } catch {}

const app = express();

/* ---------------------------
   ✅ Core Middleware
--------------------------- */
if (helmet) {
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: "cross-origin" },   // ✅ allow images from :5173
    })
  );
}
if (morgan) app.use(morgan("dev"));

app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true }));

// ✅ CORS
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || "*";
app.use(
  cors({
    origin: CLIENT_ORIGIN === "*" ? true : CLIENT_ORIGIN,
    credentials: true,
  })
);

/* ---------------------------
   ✅ Static Uploads
--------------------------- */
const UPLOAD_DIR = process.env.UPLOAD_DIR || "uploads";

// ✅ Allow /uploads files to load from another origin (frontend :5173)
app.use(
  "/uploads",
  (req, res, next) => {
    res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
    next();
  },
  express.static(path.join(process.cwd(), UPLOAD_DIR))
);

/* ---------------------------
   ✅ Health Check
--------------------------- */
app.get("/health", (req, res) =>
  res.json({ ok: true, env: process.env.NODE_ENV || "development" })
);

/* ---------------------------
   ✅ Routes
--------------------------- */
app.use("/auth", require("./routes/auth.routes"));
app.use("/products", require("./routes/product.routes"));
app.use("/suppliers", require("./routes/supplier.routes"));
app.use("/purchase", require("./routes/purchase.routes"));
app.use("/sales", require("./routes/sale.routes"));
app.use("/customers", require("./routes/customer.routes"));
app.use("/payments", require("./routes/payment.routes"));
app.use("/reports", require("./routes/report.routes"));
// app.use("/dashboard", require("./routes/dashboard.routes"));

/* ---------------------------
   ✅ 404
--------------------------- */
app.use((req, res) => {
  return res.status(404).json({ message: "Route not found" });
});

/* ---------------------------
   ✅ Error Handler
--------------------------- */
app.use((err, req, res, next) => {
  console.error("❌ Error:", err);
  const code = err.status || 500;
  res.status(code).json({ message: err.message || "Server error" });
});

/* ---------------------------
   ✅ Seed First Admin
--------------------------- */
const User = require("./models/User");

async function seedAdmin() {
  try {
    const adminEmail = process.env.SEED_ADMIN_EMAIL || "admin@example.com";
    const adminPass = process.env.SEED_ADMIN_PASSWORD || "123456";
    const adminName = process.env.SEED_ADMIN_NAME || "Super Admin";

    const exists = await User.findOne({ email: adminEmail });
    if (exists) {
      console.log("🔹 Seed: admin already exists");
      return;
    }

    await User.create({
      name: adminName,
      email: adminEmail,
      password: adminPass,
      role: "admin",
    });

    console.log("✅ Seed admin created:");
    console.log(`   Email: ${adminEmail}`);
    console.log(`   Password: ${adminPass}`);
  } catch (err) {
    console.error("❌ Failed to seed admin:", err.message);
  }
}

/* ---------------------------
   ✅ DB Connect + Start Server
--------------------------- */
const PORT = process.env.PORT || 3000;
const MONGO_URI =
  process.env.MONGO_URI || "mongodb://127.0.0.1:27017/inventory_db";

mongoose
  .connect(MONGO_URI)
  .then(async () => {
    console.log("✅ MongoDB connected");

    await seedAdmin();

    app.listen(PORT, () => {
      console.log(`🚀 Server running on http://localhost:${PORT}`);
    });
  })
  .catch((err) => {
    console.error("❌ MongoDB connection error:", err.message);
    process.exit(1);
  });

/* ---------------------------
   ✅ Graceful Shutdown
--------------------------- */
const shutdown = () => {
  console.log("\n⏳ Shutting down...");
  mongoose.connection.close(false, () => {
    console.log("✅ MongoDB connection closed");
    process.exit(0);
  });
};
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
