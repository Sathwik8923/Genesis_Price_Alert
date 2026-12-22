const Products = require('../models/Products');
const Trackedproducts = require('../models/Trackedproducts');
const scraping_price = require('./scrape_price');
const { isStoreUrl } = require('../utils/storeUrl');

// keep at 1 on small servers; searches share the same browser page limit
const CONCURRENCY = Math.max(1, Number(process.env.CRON_CONCURRENCY) || 1);

const updateOne = async (product) => {
    try {
        // records saved before /track was locked down could point anywhere
        if (!isStoreUrl(product.purl, product.website)) {
            console.warn(`[cron] Skipping non-store link for "${product.pname}"`);
            return false;
        }
        const newPrice = await scraping_price(product.purl, product.website);
        if (!newPrice) {
            console.warn(`[cron] No price found for "${product.pname}" (${product.website}) - selector may be stale or page blocked`);
            return false;
        }
        product.currentprice = newPrice;
        product.lastcheckedAt = new Date();
        product.priceHistory.push({ price: newPrice, date: new Date() });
        if (product.priceHistory.length > 90) {
            product.priceHistory = product.priceHistory.slice(-90);
        }
        await product.save();
        return true;
    } catch (err) {
        console.error(`[cron] Could not update "${product.pname}":`, err.message);
        return false;
    }
};

const updating_products = async () => {
    // only products somebody is actively tracking
    const ids = await Trackedproducts.distinct('pid', { isActive: true });
    const products = await Products.find({ _id: { $in: ids } });
    const queue = [...products];
    let updated = 0;

    const worker = async () => {
        while (queue.length) {
            if (await updateOne(queue.shift())) updated++;
        }
    };
    await Promise.all(Array.from({ length: CONCURRENCY }, worker));

    console.log(`[cron] Products: ${products.length} total, ${updated} updated, ${products.length - updated} skipped/failed`);
};

module.exports = updating_products;
