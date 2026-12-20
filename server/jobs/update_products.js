const Products = require('../models/Products');
const scraping_price = require('./scrape_price');

const updating_products = async () => {
    const products = await Products.find({});
    let updated = 0;
    let skipped = 0;

    for (const product of products) {
        // One failing product must never stop the others (or the alert step).
        try {
            const newPrice = await scraping_price(product.purl, product.website);
            if (!newPrice) {
                skipped++;
                console.warn(`[cron] No price found for "${product.pname}" (${product.website}) - selector may be stale or page blocked`);
                continue;
            }

            product.currentprice = newPrice;
            product.lastcheckedAt = new Date();
            product.priceHistory.push({ price: newPrice, date: new Date() });
            if (product.priceHistory.length > 90) {
                product.priceHistory = product.priceHistory.slice(-90);
            }
            await product.save();
            updated++;
        } catch (err) {
            skipped++;
            console.error(`[cron] Could not update "${product.pname}":`, err.message);
        }
    }

    console.log(`[cron] Products: ${products.length} total, ${updated} updated, ${skipped} skipped/failed`);
};

module.exports = updating_products;
