// Product links from search results carry per-search tracking junk (iid=..., ssid=..., ref=...),
// so the SAME product ended up saved several times. Keep only the part that identifies it.
const normalizeProductUrl = (rawUrl) => {
  try {
    const u = new URL(rawUrl);
    const host = u.hostname.replace(/^www\./, '');

    if (host.endsWith('amazon.in')) {
      const m = u.pathname.match(/\/(?:dp|gp\/product)\/([A-Za-z0-9]{10})/);
      if (m) return `https://www.amazon.in/dp/${m[1].toUpperCase()}`;
    }
    if (host.endsWith('flipkart.com')) {
      const pid = u.searchParams.get('pid');
      return pid ? `${u.origin}${u.pathname}?pid=${pid}` : `${u.origin}${u.pathname}`;
    }
    return `${u.origin}${u.pathname}`;
  } catch (_) {
    return rawUrl;
  }
};

module.exports = { normalizeProductUrl };
