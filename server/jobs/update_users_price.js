const Trackedproducts = require('../models/Trackedproducts');
const PriceAlertHistory = require('../models/PriceAlertHistory');
const sendMail = require('../utils/sendEmail');
const escapeHtml = require('../utils/escapeHtml');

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
            const name = tp.pid.pname;

            const text = oldPrice === newPrice
                ? `Good news! ${name} is now ₹${newPrice}, which meets your target price of ₹${tp.tprice}.`
                : `Good news! The price for ${name} dropped from ₹${oldPrice} to ₹${newPrice}.`;

            const html = `<p>${escapeHtml(text)}</p><p><a href="${escapeHtml(tp.pid.purl)}">View product on ${escapeHtml(tp.website)}</a></p>`;

            // If this throws, we do NOT record the alert, so it is retried on the next run.
            await sendMail({ to: tp.uid.email, subject: 'Price Drop Alert! 🎉', text, html });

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
