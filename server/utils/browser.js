// ONE shared Chromium for every scraper.
//  - pages are always closed in `finally` (no leaked pages)
//  - at most SCRAPER_MAX_PAGES pages run at once (protects small servers)
//  - every page has a timeout (no "wait forever")
//  - Chromium never gives memory back by itself, so we CLOSE the whole browser when it has been
//    idle for BROWSER_IDLE_MS, and after BROWSER_MAX_PAGES_PER_LAUNCH pages. The next search
//    simply launches a fresh one (costs ~1-2 s) and memory drops back to almost nothing.
//  - if Chromium crashes, the next call launches a fresh one
const puppeteer = require('puppeteer-extra');
const StealthPlugin = require('puppeteer-extra-plugin-stealth');
const AdblockerPlugin = require('puppeteer-extra-plugin-adblocker');

puppeteer.use(StealthPlugin());
if (process.env.SCRAPER_ADBLOCK !== 'false') {
  puppeteer.use(AdblockerPlugin({ blockTrackers: true }));
}

const MAX_PAGES = Number(process.env.SCRAPER_MAX_PAGES) || 2;
const PAGE_TIMEOUT = Number(process.env.SCRAPER_TIMEOUT_MS) || 45000;
const IDLE_MS = Number(process.env.BROWSER_IDLE_MS ?? 60000);          // 0 = never close when idle
const MAX_USES = Number(process.env.BROWSER_MAX_PAGES_PER_LAUNCH) || 40;
const BLOCK_IMAGES = process.env.SCRAPER_BLOCK_IMAGES === 'true';

let browserPromise = null;
let pagesThisLaunch = 0;
let idleTimer = null;
let active = 0;
const waiters = [];

const clearIdleTimer = () => {
  if (idleTimer) {
    clearTimeout(idleTimer);
    idleTimer = null;
  }
};

const scheduleIdleClose = () => {
  clearIdleTimer();
  if (!(IDLE_MS > 0)) return;
  idleTimer = setTimeout(() => {
    idleTimer = null;
    if (active === 0 && waiters.length === 0) closeBrowser('idle');
  }, IDLE_MS);
  if (idleTimer.unref) idleTimer.unref(); // never keep the process alive just for this timer
};

const acquire = () => {
  clearIdleTimer();
  return new Promise((resolve) => {
    if (active < MAX_PAGES) {
      active += 1;
      resolve();
    } else {
      waiters.push(resolve);
    }
  });
};

const release = () => {
  const next = waiters.shift();
  if (next) {
    next(); // hand the slot straight to the next waiter
    return;
  }
  active -= 1;
  if (active === 0) {
    if (pagesThisLaunch >= MAX_USES) closeBrowser('recycle');
    else scheduleIdleClose();
  }
};

const getBrowser = () => {
  if (!browserPromise) {
    const args = [
      // the sandbox stays on unless the host can't support it (e.g. inside Docker)
      ...(process.env.PUPPETEER_NO_SANDBOX === 'true' ? ['--no-sandbox', '--disable-setuid-sandbox'] : []),
      // optional: route scraping through a proxy (stores often block datacenter IP addresses)
      ...(process.env.SCRAPER_PROXY ? [`--proxy-server=${process.env.SCRAPER_PROXY}`] : []),
      '--disable-dev-shm-usage', // important inside Docker (small /dev/shm)
      '--disable-notifications',
      '--disable-infobars',
      '--disable-blink-features=AutomationControlled',
    ];
    // Optional: don't download pictures (we only read their URLs). Saves a lot of memory + bandwidth.
    if (BLOCK_IMAGES) args.push('--blink-settings=imagesEnabled=false');

    browserPromise = puppeteer
      .launch({
        headless: process.env.PUPPETEER_HEADLESS === 'false' ? false : true,
        defaultViewport: null,
        executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || undefined,
        args,
      })
      .then((browser) => {
        pagesThisLaunch = 0;
        console.log('[browser] launched');
        browser.on('disconnected', () => {
          if (browserPromise && browserPromise === current) browserPromise = null;
        });
        return browser;
      })
      .catch((err) => {
        browserPromise = null;
        throw err;
      });
    const current = browserPromise;
  }
  return browserPromise;
};

/**
 * Run `fn(page)` on a fresh page. The page is always closed afterwards.
 * options.userAgent: optional custom user agent for this page.
 */
async function withPage(fn, options = {}) {
  await acquire();
  let page;
  try {
    const browser = await getBrowser();
    page = await browser.newPage();
    pagesThisLaunch += 1;
    page.setDefaultTimeout(PAGE_TIMEOUT);
    page.setDefaultNavigationTimeout(PAGE_TIMEOUT);
    if (process.env.SCRAPER_PROXY_USER) {
      await page.authenticate({ username: process.env.SCRAPER_PROXY_USER, password: process.env.SCRAPER_PROXY_PASS || '' });
    }
    if (options.userAgent) await page.setUserAgent(options.userAgent);
    return await fn(page);
  } finally {
    if (page) await page.close().catch(() => {});
    release();
  }
}

async function closeBrowser(reason) {
  clearIdleTimer();
  if (!browserPromise) return;
  const pending = browserPromise;
  browserPromise = null; // set synchronously: a search that starts right now launches a fresh browser
  try {
    const browser = await pending;
    await browser.close();
    if (reason) console.log(`[browser] closed (${reason}) - memory released`);
  } catch (_) {
    /* already closed */
  }
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

module.exports = { withPage, closeBrowser, sleep };
