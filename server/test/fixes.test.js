const test = require('node:test');
const assert = require('node:assert');
process.env.JWT_SECRET = 'test-secret';

const { decideAlert, previousPrice } = require('../utils/alertRules');
const { signProduct, verifyProduct } = require('../utils/productSignature');
const { isStoreUrl } = require('../utils/storeUrl');
const { createCache } = require('../utils/ttlCache');
const Products = require('../models/Products');
const Trackedproducts = require('../models/Trackedproducts');
const { trackProduct } = require('../Controllers/TrackController');

const item = { title: 'Phone', price: 1000, link: 'https://www.amazon.in/dp/B0ABCDEFGH', image: 'https://img/x.jpg', website: 'Amazon' };
const reply = () => ({ status(c) { this.code = c; return this; }, json(b) { this.body = b; return this; } });

test('a second drop alerts again after the price went back up', () => {
  let lastNotified = null;
  const seen = [900, 1200, 950].map((price) => {
    const action = decideAlert({ price, target: 1000, lastNotified });
    if (action === 'alert') lastNotified = price;
    if (action === 'reset') lastNotified = null;
    return action;
  });
  assert.deepStrictEqual(seen, ['alert', 'reset', 'alert']);
});

test('previous price', () => {
  assert.strictEqual(previousPrice(900, [{ price: 1200 }, { price: 900 }]), 1200);
  assert.strictEqual(previousPrice(900, [{ price: 800 }, { price: 900 }]), null);
});

test('signature rejects edits and old results', () => {
  const signed = signProduct(item);
  assert.ok(verifyProduct(signed));
  assert.ok(!verifyProduct({ ...signed, price: 1 }));
  assert.ok(!verifyProduct({ ...signed, link: 'http://localhost' }));
  assert.ok(!verifyProduct(signed, Date.now() + 2 * 3600 * 1000));
});

test('only https store links', () => {
  assert.ok(isStoreUrl(item.link, 'Amazon'));
  for (const bad of ['http://www.amazon.in/x', 'https://amazon.in.evil.com/x', 'https://evilamazon.in/x', 'http://127.0.0.1/']) {
    assert.ok(!isStoreUrl(bad, 'Amazon'), bad);
  }
});

test('/track rejects unsigned data and reports duplicates', async (t) => {
  const upsert = t.mock.method(Products, 'findOneAndUpdate', async () => ({ _id: 'p1' }));
  t.mock.method(Trackedproducts, 'create', async () => { throw Object.assign(new Error('dup'), { code: 11000 }); });

  const forged = reply();
  await trackProduct({ body: { detail: item, target_price: 900 }, user: { userId: 'u' } }, forged);
  assert.strictEqual(forged.code, 400);
  assert.strictEqual(upsert.mock.callCount(), 0);

  const dup = reply();
  await trackProduct({ body: { detail: signProduct(item), target_price: 900 }, user: { userId: 'u' } }, dup);
  assert.strictEqual(dup.body.message, 'Already tracking this product');
});

test('target price must be below the current price', async (t) => {
  const upsert = t.mock.method(Products, 'findOneAndUpdate', async () => ({ _id: 'p1', currentprice: 1000 }));
  const create = t.mock.method(Trackedproducts, 'create', async () => ({}));
  for (const target of [1000, 1500]) {
    const res = reply();
    await trackProduct({ body: { detail: signProduct(item), target_price: target }, user: { userId: 'u' } }, res);
    assert.strictEqual(res.code, 400);
    assert.match(res.body.message, /lower than the current price/);
  }
  assert.strictEqual(upsert.mock.callCount(), 0);
  assert.strictEqual(create.mock.callCount(), 0);
  const ok = reply();
  await trackProduct({ body: { detail: signProduct(item), target_price: 999 }, user: { userId: 'u' } }, ok);
  assert.strictEqual(ok.code, 201);
});

test('cache shares one run per key', async () => {
  let runs = 0;
  const cache = createCache({ ttlMs: 1000 });
  const load = async () => ++runs;
  await Promise.all([cache('a', load), cache('a', load)]);
  assert.strictEqual(runs, 1);
});
