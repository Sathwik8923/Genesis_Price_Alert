// Builds the price-drop alert email. Email clients ignore most CSS, so this uses tables + inline styles.
const escapeHtml = require('./escapeHtml');

const inr = (n) => `₹${Number(n).toLocaleString('en-IN')}`;
const safeUrl = (u) => (/^https?:\/\//i.test(String(u || '')) ? String(u) : '');
const shorten = (text, max) => (text.length > max ? `${text.slice(0, max - 1).trim()}…` : text);

/**
 * @param {object} d
 * @param {string} d.name        product title
 * @param {string} d.store       "Amazon", "Flipkart", ...
 * @param {string} d.image       product image URL (optional)
 * @param {string} d.url         product page URL
 * @param {number} d.newPrice    price now
 * @param {number|null} d.wasPrice  earlier higher price, if we know one (optional)
 * @param {number} d.targetPrice the user's target
 * @param {string} d.manageUrl   link to the user's tracked products page
 */
const buildPriceAlertEmail = (d) => {
  const hasWas = d.wasPrice && d.wasPrice > d.newPrice;
  const saved = hasWas ? d.wasPrice - d.newPrice : 0;
  const savedPct = hasWas ? Math.round((saved / d.wasPrice) * 100) : 0;
  const image = safeUrl(d.image);
  const url = safeUrl(d.url);
  const manageUrl = safeUrl(d.manageUrl);

  const subject = `Price drop: ${shorten(d.name, 55)} is now ${inr(d.newPrice)}`;

  const headline = hasWas
    ? `Down ${inr(saved)} (${savedPct}%) and now at your target`
    : `Now at or below your target of ${inr(d.targetPrice)}`;

  const text = [
    `${d.name} (${d.store})`,
    `Now ${inr(d.newPrice)}${hasWas ? ` (was ${inr(d.wasPrice)})` : ''}. Your target: ${inr(d.targetPrice)}.`,
    url ? `View deal: ${url}` : '',
    manageUrl ? `Manage your tracked products: ${manageUrl}` : '',
  ].filter(Boolean).join('\n');

  const html = `<!doctype html>
<html><body style="margin:0;padding:0;background:#f1f5f9;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f1f5f9;padding:24px 12px;">
<tr><td align="center">
  <table role="presentation" width="520" cellpadding="0" cellspacing="0" style="max-width:520px;width:100%;background:#ffffff;border-radius:16px;overflow:hidden;font-family:Arial,Helvetica,sans-serif;">
    <tr><td style="background:#0f172a;padding:18px 24px;font-size:22px;font-weight:bold;color:#ffffff;">Deal<span style="color:#10b981;">Hunt</span></td></tr>
    <tr><td style="padding:24px 24px 8px 24px;">
      <div style="font-size:13px;font-weight:bold;color:#047857;text-transform:uppercase;letter-spacing:1px;">Price drop alert</div>
      <div style="font-size:15px;color:#475569;margin-top:6px;">${escapeHtml(headline)}</div>
    </td></tr>
    ${image ? `<tr><td align="center" style="padding:12px 24px;"><img src="${escapeHtml(image)}" alt="${escapeHtml(d.name)}" height="180" style="max-height:180px;max-width:100%;height:auto;border-radius:8px;"></td></tr>` : ''}
    <tr><td style="padding:8px 24px 0 24px;">
      <div style="font-size:17px;font-weight:bold;color:#0f172a;line-height:1.35;">${escapeHtml(d.name)}</div>
      <div style="margin-top:6px;"><span style="display:inline-block;background:#ecfdf5;color:#047857;border-radius:999px;padding:3px 12px;font-size:12px;font-weight:bold;">${escapeHtml(d.store)}</span></div>
    </td></tr>
    <tr><td style="padding:16px 24px 0 24px;">
      <span style="font-size:32px;font-weight:bold;color:#059669;">${escapeHtml(inr(d.newPrice))}</span>
      ${hasWas ? `<span style="font-size:16px;color:#94a3b8;text-decoration:line-through;margin-left:10px;">${escapeHtml(inr(d.wasPrice))}</span>` : ''}
      <div style="font-size:14px;color:#64748b;margin-top:6px;">Your target price: <strong style="color:#0f172a;">${escapeHtml(inr(d.targetPrice))}</strong></div>
    </td></tr>
    ${url ? `<tr><td style="padding:22px 24px 8px 24px;"><a href="${escapeHtml(url)}" style="display:inline-block;background:#10b981;color:#ffffff;text-decoration:none;font-weight:bold;font-size:15px;padding:13px 28px;border-radius:10px;">View deal on ${escapeHtml(d.store)}</a></td></tr>` : ''}
    <tr><td style="padding:20px 24px 24px 24px;border-top:1px solid #f1f5f9;margin-top:16px;font-size:12px;color:#94a3b8;line-height:1.6;">
      You're getting this because you're tracking this product on DealHunt. Prices are re-checked every 30 minutes and can change at any time, so check the final price on the store.
      ${manageUrl ? `<br><a href="${escapeHtml(manageUrl)}" style="color:#059669;">Manage or pause your tracked products</a>` : ''}
    </td></tr>
  </table>
</td></tr>
</table>
</body></html>`;

  return { subject, html, text };
};

module.exports = { buildPriceAlertEmail };
