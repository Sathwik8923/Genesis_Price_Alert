const Trackedproducts = require('../models/Trackedproducts');
const PriceAlertHistory = require('../models/PriceAlertHistory');
const sendMail = require('../utils/sendEmail');
const { buildPriceAlertEmail } = require('../utils/alertEmail');
const config = require('../config/env');
const { decideAlert, previousPrice } = require('../utils/alertRules');

const updating_target_prices = async () => {
    const trackedproducts = await Trackedproducts
        .find({ isActive: true })   // skip paused items
        .populate("pid")
        .populate("uid");

    let sent = 0;

    for (const tp of trackedproducts) {
        try {
            // product or user may have been deleted
            if (!tp.pid || !tp.uid) continue;

            const newPrice = tp.pid.currentprice;
            const action = decideAlert({ price: newPrice, target: tp.tprice, lastNotified: tp.lastNotifiedPrice });

            if (action === 'reset') {
                tp.lastNotifiedPrice = null;
                await tp.save();
            }
            if (action !== 'alert') continue;

            // crossed-out price: the last price we alerted on, else the last different price we saw
            const wasPrice = tp.lastNotifiedPrice ?? previousPrice(newPrice, tp.pid.priceHistory);
            const oldPrice = wasPrice ?? newPrice;

            const mail = buildPriceAlertEmail({
                name: tp.pid.pname,
                store: tp.website,
                image: tp.pid.imageurl,
                url: tp.pid.purl,
                newPrice,
                wasPrice,
                targetPrice: tp.tprice,
                manageUrl: `${config.appBaseUrl}/tracked`
            });

            // If this throws, we do NOT record the alert, so it is retried on the next run.
            await sendMail({ to: tp.uid.email, ...mail });

            await PriceAlertHistory.create({
                uid: tp.uid._id,
                pid: tp.pid._id,
                oldPrice,
                newPrice,
                website: tp.website
            });

            tp.lastNotifiedPrice = newPrice;
            await tp.save();
            sent++;
        } catch (err) {
            console.error(`[cron] Alert failed for tracked item ${tp._id}:`, err.message);
        }
    }

    console.log(`[cron] Alerts sent: ${sent}`);
};

module.exports = updating_target_prices;
