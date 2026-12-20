// Amazon.in search scraper
const { withPage, sleep } = require('./utils/browser');
const { parsePrice } = require('./utils/price');

const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) ' +
  'AppleWebKit/537.36 (KHTML, like Gecko) ' +
  'Chrome/121.0.0.0 Safari/537.36';

const scrapeProduct = (name) =>
  withPage(
    async (page) => {
      console.log('🔍 [Amazon] Scraping for:', name);

      await page.evaluateOnNewDocument(() => {
        Object.defineProperty(navigator, 'webdriver', { get: () => false });
      });

      await page.goto(`https://www.amazon.in/s?k=${encodeURIComponent(name)}`, {
        waitUntil: 'domcontentloaded',
      });

      await sleep(2000);

      const blocked = await page.evaluate(() => {
        const h1 = document.querySelector('h1');
        return !!(h1 && h1.innerText.includes('Oops'));
      });
      if (blocked) {
        console.log('⛔ [Amazon] blocked this request.');
        return [];
      }

      await page.waitForSelector('div[data-component-type="s-search-result"]', { timeout: 20000 });

      const raw = await page.evaluate(() => {
        const results = [];
        const cards = document.querySelectorAll('div[data-component-type="s-search-result"]');

        for (const card of cards) {
          if (card.innerText.includes('Sponsored')) continue;

          const title = card.querySelector('a > h2 > span')?.innerText;
          const image = card.querySelector('img.s-image')?.src;
          const href = card.querySelector('a.a-link-normal')?.getAttribute('href');
          const priceEl = card.querySelector('span.a-offscreen');
          const priceText = priceEl ? priceEl.innerText || priceEl.textContent : null;

          if (title && image && href && priceText) {
            results.push({ title, image, href, priceText });
          }
          if (results.length === 5) break;
        }
        return results;
      });

      return raw
        .map((r) => ({
          title: r.title,
          price: parsePrice(r.priceText),
          image: r.image,
          link: r.href.startsWith('http') ? r.href : `https://www.amazon.in${r.href}`,
          website: 'Amazon',
        }))
        .filter((r) => r.price);
    },
    { userAgent: USER_AGENT }
  );

module.exports = scrapeProduct;
