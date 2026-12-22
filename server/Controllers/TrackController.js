const Products = require('../models/Products');
const Trackedproducts = require('../models/Trackedproducts');
const { normalizeProductUrl } = require('../utils/normalizeUrl');
const { verifyProduct } = require('../utils/productSignature');
const { targetError } = require('../utils/targetPrice');
const { isStoreUrl } = require('../utils/storeUrl');

const trackProduct = async (req, res) => {
    try {
        const detail = req.body?.detail;
        const targetPrice = Number(req.body?.target_price);
        if (!detail || !(targetPrice > 0) || !Number.isFinite(targetPrice)) {
            return res.status(400).json({ message: "Invalid product or target price" });
        }
        if (!verifyProduct(detail)) {
            return res.status(400).json({ message: "These search results are out of date. Please search again." });
        }
        const tooHigh = targetError(targetPrice, detail.price);
        if (tooHigh) return res.status(400).json({ message: tooHigh });
        const purl = normalizeProductUrl(detail.link);
        if (!isStoreUrl(purl, detail.website)) {
            return res.status(400).json({ message: "Unsupported store link" });
        }

        const now = new Date();
        // upsert: two requests at once can't create the same product twice
        const product = await Products.findOneAndUpdate(
            { purl },
            {
                $setOnInsert: {
                    pname: detail.title,
                    imageurl: detail.image,
                    currentprice: detail.price,
                    website: detail.website,
                    lastcheckedAt: now,
                    priceHistory: [{ price: detail.price, date: now }]
                }
            },
            { upsert: true, returnDocument: 'after' }
        );

        // a stored price can be newer (and lower) than the search result
        const stale = targetError(targetPrice, product.currentprice);
        if (stale) return res.status(400).json({ message: stale });

        await Trackedproducts.create({
            uid: req.user.userId,
            pid: product._id,
            tprice: targetPrice,
            website: detail.website
        });

        res.status(201).json({ message: "Product tracked successfully" });
    }
    catch (err) {
        if (err.code === 11000) {
            return res.status(400).json({ message: "Already tracking this product" });
        }
        console.error(err);
        res.status(500).json({ message: "Tracking failed" });
    }
};

module.exports = { trackProduct };
