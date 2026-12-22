const config = require('./config/env'); // loads .env + validates it (must be first)
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const rateLimit = require('express-rate-limit');

const scrapeProduct = require('./webscrape');
const scrapingcroma = require('./scrapings/scrape_croma');
const scrapingflipkart = require('./scrapings/scrape_flipcart');
const scrapingReliance = require('./scrapings/scrape_reliance');
const connectDB = require('./db');
const authMiddleware = require('./middleware/auth');
const Products = require('./models/Products');
const Trackedproducts = require('./models/Trackedproducts');
const PriceAlertHistory = require('./models/PriceAlertHistory');
const startCron = require('./jobs/cron');
const runPriceCheck = require('./jobs/runPriceCheck');
const { closeBrowser } = require('./utils/browser');
const { signProduct } = require('./utils/productSignature');
const { createCache } = require('./utils/ttlCache');
const { targetError } = require('./utils/targetPrice');
const { trackProduct } = require('./Controllers/TrackController');
const { interleave } = require('./utils/interleave');
const {
    signup,
    login,
    verifyEmail,
    resendVerification,
    forgotPassword,
    resetEmailVerify,
    resetPassword
} = require('./Controllers/AuthController');
const {
    signupValidation,
    loginValidation,
    forgotPasswordValidation,
    resetPasswordValidation,
    verifyValidation
} = require('./middleware/Validation');

const app = express();

// Behind a hosting proxy (Render, Fly, Railway...) the real client IP is in X-Forwarded-For.
// Without this, rate limiting treats every user as the same IP.
app.set('trust proxy', config.trustProxy);

app.use(express.json());
app.use(cors({
    origin: (origin, cb) => {
        // no Origin header = curl / health checks / server-to-server -> allow
        if (!origin || config.corsOrigins.includes(origin)) return cb(null, true);
        return cb(null, false);
    }
}));

// max 10 searches per IP per minute (each search launches real browser pages)
const searchLimiter = rateLimit({
    windowMs: 60 * 1000,
    limit: 10,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Too many search requests. Please wait a moment and try again." }
});

// slow down password guessing / signup spam
const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 30,
    standardHeaders: true,
    legacyHeaders: false,
    message: { message: "Too many attempts. Please try again in a few minutes.", success: false }
});

const safeScrape = async (scraper, name, label) => {
    try {
        const result = await scraper(name);
        const list = Array.isArray(result) ? result : [];
        console.log(`✅ [${label}] ${list.length} result(s)`);
        return list;
    } catch (error) {
        console.error(`❌ [${label}] scraper failed:`, error.message);
        return [];
    }
};

// same search within 5 minutes is answered from memory (empty results are not cached)
const cachedSearch = createCache({ ttlMs: 5 * 60 * 1000, shouldCache: (data) => data.length > 0 });

const searchStores = async (name) => {
    const encoded = encodeURIComponent(name);
    // All four run together; utils/browser.js limits how many pages are open at once.
    const [amazon, croma, flipkart, reliance] = await Promise.all([
        safeScrape(scrapeProduct, name, 'Amazon'),
        safeScrape(scrapingcroma, encoded, 'Croma'),
        safeScrape(scrapingflipkart, encoded, 'Flipkart'),
        safeScrape(scrapingReliance, name, 'Reliance'),
    ]);
    // Each store lists best match first, so keep that order and mix the stores.
    const valid = (list) => list.filter(item => item && item.price);
    return interleave([valid(amazon), valid(flipkart), valid(croma), valid(reliance)]);
};

app.get('/health', (req, res) => {
    const dbUp = mongoose.connection.readyState === 1;
    res.status(dbUp ? 200 : 503).json({ status: dbUp ? 'ok' : 'db_down', uptime: Math.round(process.uptime()) });
});

// Lets a free external scheduler (e.g. cron-job.org) trigger the price check
// on hosts that sleep when idle. Disabled unless CRON_SECRET is set.
app.post('/internal/run-check', (req, res) => {
    if (!config.cronSecret || req.get('x-cron-secret') !== config.cronSecret) {
        return res.status(401).json({ message: 'Unauthorized' });
    }
    runPriceCheck(); // runs in the background; overlap-guarded
    res.status(202).json({ message: 'Price check triggered' });
});

app.post("/search", searchLimiter, async (req, res) => {
    try {
        const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
        if (!name || name.length > 100) {
            return res.status(400).json({ error: "Please enter a product name (max 100 characters)." });
        }
        console.log("Search:", name);
        const data = await cachedSearch(name.toLowerCase(), () => searchStores(name));
        res.status(200).json(data.map((item) => signProduct(item)));
    }
    catch (err) {
        console.error(err);
        res.status(500).json({ error: "Scraping failed" });
    }
});

app.post("/track", authMiddleware, trackProduct);

app.get("/tracked", authMiddleware, async (req, res) => {
    try {
        const userId = req.user.userId;
        const products_tracked = await Trackedproducts.find({ uid: userId }).populate("pid");
        if (products_tracked.length === 0) {
            res.status(200).json({ message: "No Tracked Products" });
        }
        else {
            res.status(200).json(products_tracked);
        }
    }
    catch (err) {
        console.error(err);
        res.status(400).json({
            message: "Failed To Track Products"
        });
    }
});

app.delete("/tracked/:id", authMiddleware, async (req, res) => {
    try {
        const deleted = await Trackedproducts.findOneAndDelete({
            _id: req.params.id,
            uid: req.user.userId
        });

        if (!deleted) {
            return res.status(404).json({ message: "Item not found" });
        }

        res.json({ message: "Tracked product deleted" });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Pause / Resume tracking
app.patch("/tracked/:id/toggle", authMiddleware, async (req, res) => {
    try {
        const tp = await Trackedproducts.findOne({ _id: req.params.id, uid: req.user.userId });
        if (!tp) return res.status(404).json({ message: "Item not found" });
        tp.isActive = !tp.isActive;
        await tp.save();
        res.json({ message: tp.isActive ? "Tracking resumed" : "Tracking paused", isActive: tp.isActive });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Edit target price
app.patch("/tracked/:id/target", authMiddleware, async (req, res) => {
    try {
        const { tprice } = req.body;
        if (!tprice || isNaN(tprice) || Number(tprice) <= 0) {
            return res.status(400).json({ message: "Invalid target price" });
        }
        const tp = await Trackedproducts.findOne({ _id: req.params.id, uid: req.user.userId }).populate('pid', 'currentprice');
        if (!tp) return res.status(404).json({ message: "Item not found" });
        const tooHigh = targetError(Number(tprice), tp.pid?.currentprice);
        if (tooHigh) return res.status(400).json({ message: tooHigh });
        tp.tprice = Number(tprice);
        tp.lastNotifiedPrice = null; // reset so it can notify at new target
        await tp.save();
        res.json({ message: "Target price updated", tprice: tp.tprice });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Price history for a product (for charts)
app.get('/product/:id/history', authMiddleware, async (req, res) => {
    try {
        const product = await Products.findById(req.params.id).select('priceHistory pname');
        if (!product) return res.status(404).json({ message: 'Product not found' });
        res.json(product);
    } catch (err) {
        res.status(500).json({ message: 'Failed to fetch price history' });
    }
});

app.get('/price-alerts', authMiddleware, async (req, res) => {
    try {
        const alerts = await PriceAlertHistory
            .find({ uid: req.user.userId })
            .populate('pid')
            .sort({ alertedAt: -1 });

        res.json(alerts);
    } catch (err) {
        res.status(500).json({ message: "Failed to fetch alert history" });
    }
});

app.post("/signup", authLimiter, signupValidation, signup);
app.post("/login", authLimiter, loginValidation, login);
app.post("/verify", authLimiter, verifyValidation, verifyEmail);
app.post("/resend", authLimiter, forgotPasswordValidation, resendVerification);
app.post("/forgot", authLimiter, forgotPasswordValidation, forgotPassword);
app.get("/reset", resetEmailVerify);
app.post("/reset", authLimiter, resetPasswordValidation, resetPassword);

const shutdown = async (signal) => {
    console.log(`${signal} received, shutting down...`);
    await closeBrowser();
    process.exit(0);
};
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

(async () => {
    await connectDB(); // exits the process if the DB is unreachable
    app.listen(config.port, () => console.log("Listening to port", config.port));
    if (config.enableCron) {
        startCron();
        console.log("Cron scheduled (every 30 min)");
    } else {
        console.log("Cron disabled (ENABLE_CRON=false)");
    }
})();
