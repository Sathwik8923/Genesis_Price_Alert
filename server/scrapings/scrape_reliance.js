// Reliance Digital search scraper
// Goes straight to the results URL (no typing into the homepage search box - that step was the fragile part).
const { withPage, sleep } = require('../utils/browser');
const { parsePrice } = require('../utils/price');

const normalize = (text) => text.toLowerCase().replace(/[^a-z0-9 ]/g, '').trim();

// Runs INSIDE the browser page (must not use anything from outside this function).
function extractCards(words) {
  const results = [];
  const norm = (t) => t.toLowerCase().replace(/[^a-z0-9 ]/g, '').trim();

  for (const card of document.querySelectorAll('.main-grid .product-card')) {
    const titleEl = card.querySelector('.product-card-title');
    const priceEl = card.querySelector('.price');
    const linkEl = card.querySelector('.details-container');
    const imgEl = card.querySelector('.product-card-image>picture>source');

    if (!titleEl || !priceEl || !linkEl) continue;

    const title = titleEl.innerText.trim();
    if (!words.some((w) => norm(title).includes(w))) continue;

    const image = (imgEl && (imgEl.getAttribute('src') || imgEl.getAttribute('srcset'))) || null;
    if (!image) continue;

    results.push({ title, priceText: priceEl.innerText, image, link: linkEl.href });
    if (results.length === 5) break;
  }
  return results;
}

const scrapingReliance = (name) =>
  withPage(async (page) => {
    console.log('🔍 [Reliance] Scraping for:', name);

    const queryWords = normalize(name).split(' ').filter((w) => w.length > 2);
    const url = `https://www.reliancedigital.in/products?q=${encodeURIComponent(name)}&page_no=1&page_size=12&page_type=number`;

    await page.goto(url, { waitUntil: 'domcontentloaded' });

    try {
      await page.waitForSelector('.main-grid .product-card', { timeout: 25000 });
    } catch (err) {
      // tells us whether we were blocked (e.g. "Access Denied") or the page just changed
      const title = await page.title().catch(() => '?');
      console.warn(`[Reliance] results not found. Page title: "${title}" | URL: ${page.url()}`);
      throw err;
    }
    await sleep(2000); // let product images fill in

    const raw = await page.evaluate(extractCards, queryWords);

    return raw
      .map((r) => ({
        title: r.title,
        price: parsePrice(r.priceText), // "₹41,157.00" -> 41157
        image: r.image,
        link: r.link,
        website: 'Reliance Digital',
      }))
      .filter((r) => r.price);
  });

module.exports = scrapingReliance;
module.exports.extractCards = extractCards;
