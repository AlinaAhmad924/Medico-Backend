// config/db.js
const mongoose = require("mongoose");

const connectDB = async() => {
    try {
        const mongoUri = process.env.MONGODB_URI;
        if (!mongoUri) {
            console.error("FATAL ERROR: MONGODB_URI is not defined");
            process.exit(1);
        }

        await mongoose.connect(mongoUri);

        console.log("✅ MongoDB Connected");
    } catch (error) {
        console.error("❌ MongoDB connection error:", error.message);
        process.exit(1);
    }
};

module.exports = connectDB;