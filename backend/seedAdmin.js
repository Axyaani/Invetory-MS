require("dotenv").config();
const mongoose = require("mongoose");
const User = require("./models/User");

async function createAdmin() {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    const email = "admin@example.com";

    const exists = await User.findOne({ email });
    if (exists) {
      console.log("🔹 Admin already exists");
      return process.exit(0);
    }

    await User.create({
      name: "Super Admin",
      email,
      password: "123456",
      role: "admin",
    });

    console.log("✅ Admin created:");
    console.log("   Email: admin@example.com");
    console.log("   Password: 123456");
    process.exit(0);
  } catch (err) {
    console.error("❌ Error:", err.message);
    process.exit(1);
  }
}

createAdmin();
