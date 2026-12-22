const mongoose = require('mongoose');

const Userschema = new mongoose.Schema({
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: true },
    
    isVerified: { type: Boolean, default: false },
    verifyToken: String,
    verifyTokenExpires: Date,
    
    resetToken: String,
    resetTokenExpires: Date,

    // bumped on password reset, which logs out every older session
    tokenVersion: { type: Number, default: 0 }
}, {
    timestamps: true
});

module.exports = mongoose.model("User", Userschema);