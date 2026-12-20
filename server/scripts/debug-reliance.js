// Run:  node scripts/debug-reliance.js "oneplus nord"
// Opens a VISIBLE browser, walks through the Reliance Digital search, and saves a
// screenshot + the page HTML into server/debug/ so we can see why `.main-grid` isn't found.
const fs = require('fs');
const path = require('path');
const puppeteer = require('puppeteer-extra');
puppeteer.use(require('puppeteer-extra-plugin-stealth')());

const query = process.argv[2] || 'oneplus nord';
const outDir = path.join(__dirname, '..', 'debug');
fs.mkdirSync(outDir, { recursive: true });

(async () => {
  const browser = await puppeteer.launch({ headless: false, defaultViewport: null, args: ['--start-maximized'] });
  const page = await browser.newPage();
  try {
    await page.goto('https://www.reliancedigital.in/', { waitUntil: 'domcontentloaded' });
    await new Promise((r) => setTimeout(r, 4000));
    await page.screenshot({ path: path.join(outDir, '1-home.png') });

    const inputs = await page.evaluate(() =>
      [...document.querySelectorAll('input')].map((i) => ({
        cls: i.className, type: i.type, placeholder: i.placeholder, id: i.id,
      }))
    );
    console.log('Inputs on home page:', JSON.stringify(inputs, null, 2));

    const hasInput = await page.$('input.search-input');
    console.log('input.search-input found?', !!hasInput);
    if (hasInput) {
      await page.type('input.search-input', query, { delay: 120 });
      await page.keyboard.press('Enter');
      await new Promise((r) => setTimeout(r, 8000));
    }

    console.log('URL after search:', page.url());
    await page.screenshot({ path: path.join(outDir, '2-results.png'), fullPage: true });
    fs.writeFileSync(path.join(outDir, 'results.html'), await page.content());

    const info = await page.evaluate(() => ({
      mainGrid: !!document.querySelector('.main-grid'),
      productCards: document.querySelectorAll('.product-card').length,
      classesWithGrid: [...new Set([...document.querySelectorAll('[class*="grid"]')].map((e) => e.className))].slice(0, 15),
      classesWithProduct: [...new Set([...document.querySelectorAll('[class*="product"]')].map((e) => e.className))].slice(0, 25),
      title: document.title,
      bodyStart: document.body.innerText.slice(0, 300),
    }));
    console.log('Results page info:', JSON.stringify(info, null, 2));
    console.log(`\nSaved screenshots + HTML in ${outDir}`);
  } catch (err) {
    console.error('Debug run failed:', err.message);
  } finally {
    await new Promise((r) => setTimeout(r, 3000));
    await browser.close();
  }
})();
