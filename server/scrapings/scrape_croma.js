// Croma search scraper
const { withPage } = require('../utils/browser');
const { parsePrice } = require('../utils/price');

const scrapingcroma = (name) =>
  withPage(async (page) => {
    console.log('🔍 [Croma] Scraping for:', name);

    await page.goto(`https://www.croma.com/searchB?q=${name}%3Arelevance&text=${name}`, {
      waitUntil: 'domcontentloaded',
    });

    await page.waitForSelector('li.product-item');

    const raw = await page.evaluate(() => {
      const results = [];
      for (const el of document.querySelectorAll('li.product-item')) {
        const title = el.querySelector('.product-title')?.textContent?.trim();
        const image = el.querySelector('img')?.src;
        const href = el.querySelector('a')?.getAttribute('href');
        const priceText = el.querySelector('.amount')?.textContent;

        if (!title || !image || !href || !priceText) continue;

        results.push({ title, image, href, priceText });
        if (results.length === 4) break;
      }
      return results;
    });

    return raw
      .map((r) => ({
        title: r.title,
        price: parsePrice(r.priceText),
        image: r.image,
        link: r.href.startsWith('http') ? r.href : `https://www.croma.com${r.href}`,
        website: 'Croma',
      }))
      .filter((r) => r.price);
  });

module.exports = scrapingcroma;
