// Re-checks the price on ONE product page (used by the 30-minute job).
// Three layers, first hit wins:
//   1. "selector"  - the price element we know for that site
//   2. "jsonld"    - the structured product data most shops embed for Google
//   3. "heuristic" - the biggest visible ₹ amount near the top of the page
//                    (survives the shops renaming their CSS classes)
const { withPage, sleep } = require('../utils/browser');
const { parsePrice } = require('../utils/price');

const SELECTORS = {
  Amazon: [
    { css: '#corePrice_feature_div .a-price .a-price-whole', rupee: false },
    { css: '.priceToPay .a-price-whole', rupee: false },
    { css: '.a-price-whole', rupee: false },
  ],
  Flipkart: [
    { css: '.v1zwn20', rupee: true }, // product-page price (seen Dec 2026)
    { css: '.hZ3P6w', rupee: true },  // older layout / search-page class
  ],
  Croma: [{ css: '.amount', rupee: true }],
};
const DEFAULT_SELECTORS = [{ css: '.product-price', rupee: false }]; // Reliance Digital

// Croma hides the price behind a "Select your location" popup until a pincode is entered.
const CROMA_PINCODE = process.env.CROMA_PINCODE || '400001';

// Runs INSIDE the browser page (must not use anything from outside this function).
function extractInPage(selectors) {
  // 1. known selectors
  for (const { css, rupee } of selectors) {
    for (const el of document.querySelectorAll(css)) {
      const text = (el.textContent || '').trim();
      if (rupee ? /₹\s*[\d,]+/.test(text) : /\d/.test(text)) {
        return { layer: 'selector', text };
      }
    }
  }

  // 2. JSON-LD product data
  const prices = [];
  const visit = (node) => {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) { node.forEach(visit); return; }
    const types = [].concat(node['@type'] || []);
    if (types.includes('Product') && node.offers) {
      for (const o of [].concat(node.offers)) {
        const v = Number(o && (o.price !== undefined ? o.price : o.lowPrice));
        if (v > 0) prices.push(v);
      }
    }
    Object.keys(node).forEach((k) => visit(node[k]));
  };
  for (const s of document.querySelectorAll('script[type="application/ld+json"]')) {
    try { visit(JSON.parse(s.textContent)); } catch (e) { /* ignore bad JSON */ }
  }
  if (prices.length) return { layer: 'jsonld', text: String(prices[0]) };

  // 3. heuristic: biggest visible "₹12,345" near the top of the page
  const re = /^₹\s*[\d,]+(?:\.\d+)?$/;
  let best = null;
  for (const e of document.querySelectorAll('body *')) {
    if (e.children.length) continue;
    const t = (e.textContent || '').trim();
    if (!re.test(t)) continue;
    const r = e.getBoundingClientRect();
    if (!r.width || !r.height) continue;
    const cs = window.getComputedStyle(e);
    if (cs.display === 'none' || cs.visibility === 'hidden') continue;
    const top = r.top + (window.scrollY || 0);
    if (top > 1800) continue;
    const size = parseFloat(cs.fontSize) || 0;
    if (!best || size > best.size || (size === best.size && top < best.top)) {
      best = { t, size, top };
    }
  }
  if (best) return { layer: 'heuristic', text: best.t };

  return { layer: null, text: null };
}

async function handleCromaPincode(page) {
  try {
    const input = await page.waitForSelector('input[placeholder="Enter Pincode" i]', { timeout: 6000, visible: true });
    await input.type(CROMA_PINCODE, { delay: 80 });
    await page.evaluate(() => {
      const btn = [...document.querySelectorAll('button')].find((b) => /^continue$/i.test((b.textContent || '').trim()));
      if (btn) btn.click();
    });
    await sleep(3000);
  } catch (_) {
    /* popup not shown - nothing to do */
  }
}

// Works on an already-open page. Returns { price, layer, raw }.
async function readPriceFromPage(page, website) {
  const selectors = SELECTORS[website] || DEFAULT_SELECTORS;
  if (website === 'Croma') await handleCromaPincode(page);

  // Pages render in stages: keep trying until a reliable layer (selector/jsonld) hits.
  // If only the heuristic ever hits, accept it at the deadline.
  const deadline = Date.now() + 12000;
  let found = { layer: null, text: null };
  while (true) {
    found = await page.evaluate(extractInPage, selectors);
    if (found.layer === 'selector' || found.layer === 'jsonld') break;
    if (Date.now() >= deadline) break;
    await sleep(1000);
  }
  return { price: parsePrice(found.text), layer: found.layer, raw: found.text };
}

const scraping_price = (url, website) =>
  withPage(async (page) => {
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    const { price, layer } = await readPriceFromPage(page, website);
    if (price && layer !== 'selector') {
      console.log(`[cron] ${website}: price found via fallback layer "${layer}" (selector may be stale)`);
    }
    return price;
  });

module.exports = scraping_price;
module.exports.readPriceFromPage = readPriceFromPage;
module.exports.extractInPage = extractInPage;
