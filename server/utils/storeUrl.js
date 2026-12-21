// The server's browser may only open product pages on the four supported stores.
const STORES = {
  Amazon: 'amazon.in',
  Flipkart: 'flipkart.com',
  Croma: 'croma.com',
  'Reliance Digital': 'reliancedigital.in',
};

const isStoreUrl = (rawUrl, website) => {
  const domain = STORES[website];
  if (!domain) return false;
  try {
    const u = new URL(rawUrl);
    return u.protocol === 'https:' && !u.port && !u.username &&
      (u.hostname === domain || u.hostname.endsWith(`.${domain}`));
  } catch (_) {
    return false;
  }
};

module.exports = { isStoreUrl };
