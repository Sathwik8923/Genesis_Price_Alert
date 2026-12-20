const mongoose = require('mongoose');

// If the database is unreachable the app is useless, so stop loudly
// (hosting platforms will restart it and show the error in the logs).
const connectDB = async () => {
    try {
        await mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 15000 });
        console.log("MongoDB connected");
    } catch (err) {
        console.error("❌ MongoDB connection failed:", err.message);
        process.exit(1);
    }
};

module.exports = connectDB;
