const jwt = require('jsonwebtoken');
const UserModel = require('../models/User');

const authMiddleware = async (req, res, next) => {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
        return res.status(401).json({ message: "Unauthorized" });
    }

    const token = authHeader.split(" ")[1];

    // 1. Is the token genuine and unexpired?
    let decoded;
    try {
        decoded = jwt.verify(token, process.env.JWT_SECRET);
    } catch (err) {
        return res.status(401).json({
            message: err.name === 'TokenExpiredError' ? "Session expired" : "Invalid token"
        });
    }
    if (!decoded.userId) {
        return res.status(401).json({ message: "Invalid token" });
    }

    // 2. Does the user still exist? (a deleted account must not keep working until the token expires)
    try {
        const user = await UserModel.findById(decoded.userId).select('tokenVersion');
        if (!user) {
            return res.status(401).json({ message: "User no longer exists" });
        }
        if ((decoded.tv || 0) !== (user.tokenVersion || 0)) {
            return res.status(401).json({ message: "Session expired" });
        }
    } catch (err) {
        // A database problem is NOT the user's fault: answer 503, never 401,
        // otherwise the client would log everybody out during a DB hiccup.
        console.error('[auth] user lookup failed:', err.message);
        return res.status(503).json({ message: "Service temporarily unavailable" });
    }

    req.user = decoded;
    next();
};

module.exports = authMiddleware;
