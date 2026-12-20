// Re-checks EVERY tracked product page the same way the 30-minute cron does, and explains failures.
//   node scripts/debug-product-prices.js            (headless + adblock = same as the real cron)
//   node scripts/debug-product-prices.js --headed   (visible browser, to compare)
// Output: a summary table, price-looking elements for each failed page, screenshots + JSON in server/debug/
require('dotenv').config({ quiet: true });
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const puppeteer = require('puppeteer-extra');
puppeteer.use(require('puppeteer-extra-plugin-stealth')());
if (process.env.SCRAPER_ADBLOCK !== 'false') {
  puppeteer.use(require('puppeteer-extra-plugin-adblocker')({ blockTrackers: true }));
}
const Products = require('../models/Products');
const { readPriceFromPage } = require('../jobs/scrape_price');

const headed = process.argv.includes('--headed');
const outDir = path.join(__dirname, '..', 'debug');
fs.mkdirSync(outDir, { recursive: true });

(async () => {
  await mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 15000 });
  const products = await Products.find({}).select('pname purl website currentprice priceHistory');
  console.log(`Found ${products.length} product(s). Mode: ${headed ? 'HEADED' : 'headless'}, adblock: ${process.env.SCRAPER_ADBLOCK !== 'false'}\n`);

  const browser = await puppeteer.launch({
    headless: !headed,
    defaultViewport: null,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-notifications', '--disable-blink-features=AutomationControlled'],
  });

  const rows = [];
  const details = [];
  let i = 0;
  for (const p of products) {
    i += 1;
    const row = {
      '#': i, site: p.website, product: p.pname.slice(0, 38),
      saved: p.currentprice, history: p.priceHistory.length,
      parsed: null, layer: null, text: null, pageTitle: null,
    };
    const page = await browser.newPage();
    page.setDefaultTimeout(45000);
    try {
      await page.goto(p.purl, { waitUntil: 'domcontentloaded' });

      // exactly what the cron job runs
      const res = await readPriceFromPage(page, p.website);
      row.parsed = res.price;
      row.layer = res.layer;
      row.text = res.raw ? String(res.raw).slice(0, 20) : null;
      row.pageTitle = (await page.title()).slice(0, 45);

      if (!res.price) {
        const candidates = await page.evaluate(() => {
          const seen = new Set();
          const out = [];
          for (const e of document.querySelectorAll('body *')) {
            if (e.children.length !== 0) continue;
            const text = (e.textContent || '').trim();
            if (!/₹\s*[\d,]+/.test(text)) continue;
            const cls = (e.getAttribute('class') || '').slice(0, 70);
            const key = e.tagName + cls + text;
            if (seen.has(key)) continue;
            seen.add(key);
            out.push({ tag: e.tagName.toLowerCase(), class: cls, text: text.slice(0, 40) });
            if (out.length >= 10) break;
          }
          return out;
        });
        details.push({ '#': i, site: p.website, url: p.purl, candidates });
      }
      await page.screenshot({ path: path.join(outDir, `product-${i}-${p.website}.png`) });
    } catch (err) {
      row.pageTitle = `ERROR: ${err.message.slice(0, 60)}`;
      details.push({ '#': i, site: p.website, url: p.purl, error: err.message });
    } finally {
      await page.close().catch(() => {});
    }
    rows.push(row);
  }

  await browser.close();
  await mongoose.disconnect();

  console.log('===== SUMMARY =====');
  console.table(rows);
  if (details.length) {
    console.log('\n===== FAILED PAGES: price-looking elements found on them =====');
    for (const d of details) {
      console.log(`\n#${d['#']} ${d.site}\n  url: ${d.url}`);
      if (d.error) console.log('  error:', d.error);
      for (const c of d.candidates || []) console.log(`  <${c.tag} class="${c.class}"> ${c.text}`);
    }
  }
  fs.writeFileSync(path.join(outDir, 'product-prices.json'), JSON.stringify({ rows, details }, null, 2));
  console.log(`\nScreenshots + product-prices.json saved in ${outDir}`);
})().catch((err) => { console.error('Script failed:', err); process.exit(1); });
