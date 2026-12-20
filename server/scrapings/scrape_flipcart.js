// Flipkart search scraper
// NOTE: Flipkart uses auto-generated class names (.lvJbLV, .hZ3P6w ...) that change
// every few months. If this scraper suddenly returns nothing, the selectors are stale.
const { withPage } = require('../utils/browser');
const { parsePrice } = require('../utils/price');

const scrapingflipkart = (name) =>
  withPage(async (page) => {
    console.log('🔍 [Flipkart] Scraping for:', name);

    await page.goto(`https://www.flipkart.com/search?q=${name}`, {
      waitUntil: 'domcontentloaded',
    });

    await page.waitForSelector('.lvJbLV');

    const raw = await page.evaluate(() => {
      const results = [];

      for (const card of document.querySelectorAll('.lvJbLV')) {
        let titleEl = card.querySelector('.RG5Slk');
        let priceEl = card.querySelector('.hZ3P6w');
        let imgEl = card.querySelector('img');
        let linkEl = card.querySelector('a');

        if (!titleEl || !priceEl || !imgEl || !linkEl) {
          // older layout
          imgEl = card.querySelector('img.UCc1lI');
          titleEl = card.querySelector('a.pIpigb');
          linkEl = card.querySelector('a.pIpigb');
          priceEl = card.querySelector('a.fb4uj3>div>div.hZ3P6w');
          if (!titleEl || !priceEl || !imgEl || !linkEl) continue;
        }

        results.push({
          title: titleEl.textContent.trim(),
          priceText: priceEl.textContent,
          image: imgEl.src,
          href: linkEl.getAttribute('href'),
        });

        if (results.length === 5) break;
      }
      return results;
    });

    return raw
      .map((r) => ({
        title: r.title,
        price: parsePrice(r.priceText),
        image: r.image,
        link: r.href.startsWith('http') ? r.href : `https://www.flipkart.com${r.href}`,
        website: 'Flipkart',
      }))
      .filter((r) => r.price);
  });

module.exports = scrapingflipkart;
