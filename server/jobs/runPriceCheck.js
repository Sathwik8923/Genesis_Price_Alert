// The whole "refresh prices -> send alerts" cycle, with a guard so two runs never overlap.
const updateProducts = require('./update_products');
const updateTargetPrices = require('./update_users_price');

let running = false;

const runPriceCheck = async () => {
    if (running) {
        console.log('[cron] Previous run still in progress, skipping this one.');
        return;
    }
    running = true;
    const startedAt = Date.now();
    try {
        console.log('[cron] Price check started');
        await updateProducts();
        await updateTargetPrices();
        console.log(`[cron] Price check finished in ${Math.round((Date.now() - startedAt) / 1000)}s`);
    } catch (err) {
        console.error('[cron] Price check crashed:', err);
    } finally {
        running = false;
    }
};

module.exports = runPriceCheck;
