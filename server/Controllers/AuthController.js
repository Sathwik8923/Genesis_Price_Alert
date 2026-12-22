const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const UserModel = require('../models/User');
const sendMail = require('../utils/sendEmail');
const escapeHtml = require('../utils/escapeHtml');
const config = require('../config/env');

const FRONTEND_BASE = config.appBaseUrl;

const makeToken = (size = 20) => crypto.randomBytes(size).toString('hex');
const normalizeEmail = (email) => String(email || '').trim().toLowerCase();

const signup = async (req, res) => {
    try {
        const { name, password } = req.body;
        const email = normalizeEmail(req.body.email);

        const passwordHash = await bcrypt.hash(password, 10);
        const done = { message: "Check your email to finish signing up.", success: true };
        if (await UserModel.findOne({ email })) {
            // same reply as a new signup, so nobody can probe which emails are registered
            sendMail({
                to: email,
                subject: 'You already have a DealHunt account',
                html: `<p>Someone tried to sign up with this email. To get in, use <a href="${FRONTEND_BASE}/forgot-password">Forgot password</a>.</p>`
            }).catch((e) => console.error('[signup] notice failed:', e.message));
            return res.status(201).json(done);
        }

        const token = makeToken();
        const expires = Date.now() + 24 * 60 * 60 * 1000;

        const userModel = new UserModel({
            name,
            email,
            password: passwordHash,
            verifyToken: token,
            verifyTokenExpires: expires
        });
        await userModel.save();

        const verifyUrl = `${FRONTEND_BASE}/verify?token=${token}&email=${encodeURIComponent(email)}`;
        try {
            await sendMail({
                to: email,
                subject: 'Verify your email',
                html: `<p>Hello ${escapeHtml(name)},</p><p>Verify your email here: <a href="${verifyUrl}">${verifyUrl}</a></p>`
            });
        } catch (mailErr) {
            // The account exists now, so don't leave the user stuck with a 500.
            console.error('[signup] verification email failed:', mailErr.message);
            return res.status(201).json({
                message: "Account created, but we couldn't send the verification email. Use 'Resend verification' on the login page.",
                success: true
            });
        }

        res.status(201).json(done);
    } catch (err) {
        console.error('[signup] error:', err);
        res.status(500).json({ message: "Internal server error", success: false });
    }
};

const verifyEmail = async (req, res) => {
    try {
        const { token, password } = req.body;
        const email = normalizeEmail(req.body.email);
        const user = await UserModel.findOne({ email, verifyToken: token });

        if (!user || (user.verifyTokenExpires && user.verifyTokenExpires < Date.now())) {
            return res.status(400).json({ message: "Invalid or expired token", success: false });
        }

        // Clicking the link is not enough: otherwise someone could sign up with your
        // email and their password, and your click would activate their account.
        if (!(await bcrypt.compare(password, user.password))) {
            return res.status(400).json({ message: "Wrong password. If you didn't create this account, use 'Forgot password' to take it over.", success: false });
        }

        user.isVerified = true;
        user.verifyToken = undefined;
        user.verifyTokenExpires = undefined;
        await user.save();

        res.status(200).json({ message: "Email verified successfully!", success: true });
    } catch (err) {
        console.error('[verify] error:', err);
        res.status(500).json({ message: "Verification failed", success: false });
    }
};

const login = async (req, res) => {
    try {
        const { password } = req.body;
        const email = normalizeEmail(req.body.email);
        const user = await UserModel.findOne({ email });
        if (!user) return res.status(403).json({ message: 'Invalid credentials', success: false });

        const isPassEqual = await bcrypt.compare(password, user.password);
        if (!isPassEqual) return res.status(403).json({ message: 'Invalid credentials', success: false });

        if (!user.isVerified) {
            return res.status(403).json({ message: "Please verify your email first", success: false, needVerify: true });
        }
        const jwtToken = jwt.sign(
            { email: user.email, userId: user._id, tv: user.tokenVersion || 0 },
            process.env.JWT_SECRET,
            { expiresIn: '24h' }
        );

        res.status(200).json({ message: "Login Success", success: true, jwtToken, email: user.email, name: user.name });
    } catch (err) {
        console.error('[login] error:', err);
        res.status(500).json({ message: "Internal server error", success: false });
    }
};

const forgotPassword = async (req, res) => {
    try {
        const email = normalizeEmail(req.body.email);
        const user = await UserModel.findOne({ email });
        if (!user) return res.json({ message: "If that email exists, a reset link was sent" });

        const token = makeToken();
        user.resetToken = token;
        user.resetTokenExpires = Date.now() + 3600000;
        await user.save();

        const resetUrl = `${FRONTEND_BASE}/reset?token=${token}&email=${encodeURIComponent(email)}`;
        await sendMail({
            to: email,
            subject: 'Password Reset Request',
            html: `<p>Reset your password here: <a href="${resetUrl}">${resetUrl}</a></p>`
        });

        res.json({ message: "If that email exists, a reset link was sent" });
    } catch (err) {
        console.error('[forgot] error:', err);
        res.status(500).json({ message: "Error sending reset email" });
    }
};

const resetPassword = async (req, res) => {
    try {
        const { token, password } = req.body;
        const email = normalizeEmail(req.body.email);

        const user = await UserModel.findOne({ email, resetToken: token });
        // FIX: expiry was never checked here, so old links kept working.
        if (!user || (user.resetTokenExpires && user.resetTokenExpires < Date.now())) {
            return res.status(400).json({ message: "Invalid or expired link", success: false });
        }

        const isSamePassword = await bcrypt.compare(password, user.password);
        if (isSamePassword) {
            return res.status(400).json({
                message: "New password cannot be the same as your old password. Please choose a different one.",
                success: false
            });
        }

        user.password = await bcrypt.hash(password, 10);
        user.resetToken = undefined;
        user.resetTokenExpires = undefined;
        user.tokenVersion = (user.tokenVersion || 0) + 1;
        user.isVerified = true; // the reset link proves they own the email
        user.verifyToken = undefined;
        user.verifyTokenExpires = undefined;
        await user.save();

        res.status(200).json({ message: "Password updated successfully!", success: true });
    } catch (err) {
        console.error('[reset] error:', err);
        res.status(500).json({ message: "Internal server error", success: false });
    }
};

const resendVerification = async (req, res) => {
    try {
        const email = normalizeEmail(req.body.email);
        const user = await UserModel.findOne({ email });
        // same answer either way, so this can't be used to find out who has an account
        const generic = { message: 'If that account needs verifying, an email was sent' };
        if (!user || user.isVerified) return res.json(generic);

        const token = makeToken();
        user.verifyToken = token;
        user.verifyTokenExpires = Date.now() + 24 * 60 * 60 * 1000;
        await user.save();

        const verifyUrl = `${FRONTEND_BASE}/verify?token=${token}&email=${encodeURIComponent(email)}`;
        await sendMail({
            to: email,
            subject: 'Verify your email',
            html: `<p>Click here to verify: <a href="${verifyUrl}">${verifyUrl}</a></p>`
        });

        res.json(generic);
    } catch (err) {
        console.error('[resend] error:', err);
        res.status(500).json({ message: "Internal server error" });
    }
};

const resetEmailVerify = async (req, res) => {
    try {
        const { token } = req.query;
        const email = normalizeEmail(req.query.email);
        if (!token || !email) {
            return res.status(400).json({ message: 'Invalid link', success: false });
        }

        const user = await UserModel.findOne({ email, resetToken: token });

        if (!user || (user.resetTokenExpires && user.resetTokenExpires < Date.now())) {
            return res.status(400).json({
                message: 'Invalid or expired token',
                success: false
            });
        }
        res.status(200).json({
            message: "Token valid",
            success: true,
            email,
            token
        });
    } catch (err) {
        console.error('[reset-verify] error:', err);
        res.status(500).json({ message: "Server error", success: false });
    }
};

module.exports = {
    signup,
    login,
    verifyEmail,
    resendVerification,
    forgotPassword,
    resetEmailVerify,
    resetPassword
};
