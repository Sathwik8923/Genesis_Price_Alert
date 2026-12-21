// Signs each search result so /track only accepts products this server itself returned.
const crypto = require('crypto');

const MAX_AGE_MS = 60 * 60 * 1000; // a result can be tracked for 1 hour

const mac = (p, ts) =>
  crypto
    .createHmac('sha256', process.env.JWT_SECRET)
    .update(JSON.stringify(['product', p.title, p.price, p.link, p.image, p.website, ts]))
    .digest('hex');

const signProduct = (p, now = Date.now()) => ({ ...p, ts: now, sig: mac(p, now) });

const verifyProduct = (p, now = Date.now()) => {
  if (!p || typeof p.sig !== 'string' || !Number.isFinite(p.ts) || now - p.ts > MAX_AGE_MS) return false;
  const expected = Buffer.from(mac(p, p.ts));
  const given = Buffer.from(p.sig);
  return given.length === expected.length && crypto.timingSafeEqual(given, expected);
};

module.exports = { signProduct, verifyProduct };
