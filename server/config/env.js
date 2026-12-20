// Loads .env ONCE and fails fast with a clear message if something is missing.
require('dotenv').config();

const isProd = process.env.NODE_ENV === 'production';
const emailProvider = (process.env.EMAIL_PROVIDER || 'smtp').toLowerCase();

const required = ['MONGO_URI', 'JWT_SECRET'];
if (isProd) required.push('APP_BASE_URL');
if (emailProvider === 'brevo') {
  required.push('BREVO_API_KEY', 'EMAIL_FROM_ADDRESS');
} else {
  required.push('EMAIL_HOST', 'EMAIL_USER', 'EMAIL_PASS');
}

const missing = required.filter((key) => !process.env[key]);
if (missing.length) {
  console.error(`\n❌ Missing required environment variables: ${missing.join(', ')}`);
  console.error('   Copy server/.env.example to server/.env and fill them in.\n');
  process.exit(1);
}

const stripSlash = (url) => (url || '').replace(/\/+$/, '');

const appBaseUrl = stripSlash(process.env.APP_BASE_URL) || 'http://localhost:3000';

const corsOrigins = [
  appBaseUrl,
  ...(process.env.CORS_ORIGINS || '').split(',').map((s) => stripSlash(s.trim())).filter(Boolean),
  ...(isProd ? [] : ['http://localhost:3000']),
];

module.exports = {
  isProd,
  port: Number(process.env.PORT) || 8000,
  appBaseUrl,
  corsOrigins,
  emailProvider,
  enableCron: process.env.ENABLE_CRON !== 'false',
  cronSecret: process.env.CRON_SECRET || '',
  trustProxy: process.env.TRUST_PROXY === undefined ? 1 : Number(process.env.TRUST_PROXY),
};
