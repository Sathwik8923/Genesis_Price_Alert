const Trackedproducts = require('../models/Trackedproducts');
const PriceAlertHistory = require('../models/PriceAlertHistory');
const sendMail = require('../utils/sendEmail');
const { buildPriceAlertEmail } = require('../utils/alertEmail');
const config = require('../config/env');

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
            const shouldAlert =
                tp.tprice >= newPrice &&
                (tp.lastNotifiedPrice === null || newPrice < tp.lastNotifiedPrice);

            if (!shouldAlert) continue;

            const oldPrice = tp.lastNotifiedPrice ?? newPrice;

            // price shown crossed out in the email: the last price we alerted on, else the previous check
            const history = tp.pid.priceHistory || [];
            const previousCheck = history.length > 1 ? history[history.length - 2].price : null;
            const wasPrice = tp.lastNotifiedPrice ?? (previousCheck > newPrice ? previousCheck : null);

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
