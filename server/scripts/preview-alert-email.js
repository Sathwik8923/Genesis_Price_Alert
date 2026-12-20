// node scripts/preview-alert-email.js   ->  writes debug/alert-email-preview.html, open it in your browser.
// Lets you see (and tweak utils/alertEmail.js) without waiting for a real price drop.
const fs = require('fs');
const path = require('path');
const { buildPriceAlertEmail } = require('../utils/alertEmail');

const { subject, html } = buildPriceAlertEmail({
  name: 'Samsung Galaxy S25 5G (Silver Shadow, 12GB RAM, 128GB Storage)',
  store: 'Amazon',
  image: 'https://placehold.co/200x180/e2e8f0/0f172a?text=Product',
  url: 'https://www.amazon.in/dp/B0EXAMPLE12',
  newPrice: 57069,
  wasPrice: 59999,
  targetPrice: 58000,
  manageUrl: 'http://localhost:3000/tracked',
});

const outDir = path.join(__dirname, '..', 'debug');
fs.mkdirSync(outDir, { recursive: true });
const file = path.join(outDir, 'alert-email-preview.html');
fs.writeFileSync(file, html);
console.log('Subject:', subject);
console.log('Open this file in your browser:', file);
