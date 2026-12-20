// One place for ALL outgoing email (auth emails AND price alerts).
// EMAIL_PROVIDER=smtp  -> Nodemailer over SMTP (default, what you use locally with Gmail)
// EMAIL_PROVIDER=brevo -> Brevo HTTPS API (use this on hosts that block SMTP ports)
const nodemailer = require('nodemailer');
const escapeHtml = require('./escapeHtml');

const env = (name, fallback) => process.env[name] || fallback;

const fromName = () => env('EMAIL_FROM_NAME', 'Genesis Price Alert');
const fromAddress = () => env('EMAIL_FROM_ADDRESS', process.env.EMAIL_USER);

let cachedTransporter = null;

function getSmtpTransporter() {
  if (cachedTransporter) return cachedTransporter;

  const port = Number(env('EMAIL_PORT', '465'));
  const secure = env('EMAIL_SECURE') === 'true' ? true : port === 465;
  const debug = env('EMAIL_DEBUG') === 'true';

  cachedTransporter = nodemailer.createTransport({
    host: process.env.EMAIL_HOST,
    port,
    secure,
    auth: { user: process.env.EMAIL_USER, pass: process.env.EMAIL_PASS },
    logger: debug,
    debug,
    connectionTimeout: Number(env('EMAIL_CONN_TIMEOUT', 15000)),
    greetingTimeout: Number(env('EMAIL_GREET_TIMEOUT', 15000)),
    socketTimeout: Number(env('EMAIL_SOCKET_TIMEOUT', 20000)),
    requireTLS: port === 587 || env('EMAIL_REQUIRE_TLS') === 'true',
  });

  cachedTransporter.on('error', (err) => {
    console.error('[sendEmail] transporter error:', err.message);
  });

  return cachedTransporter;
}

async function sendViaSmtp({ to, subject, html, text }) {
  const info = await getSmtpTransporter().sendMail({
    from: `"${fromName()}" <${fromAddress()}>`,
    to,
    subject,
    text: text || undefined,
    html,
  });
  return info.messageId;
}

async function sendViaBrevo({ to, subject, html, text }) {
  const res = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: {
      'api-key': process.env.BREVO_API_KEY,
      'content-type': 'application/json',
      accept: 'application/json',
    },
    body: JSON.stringify({
      sender: { name: fromName(), email: fromAddress() },
      to: [{ email: to }],
      subject,
      htmlContent: html || `<p>${escapeHtml(text)}</p>`,
      textContent: text || undefined,
    }),
    signal: AbortSignal.timeout(15000),
  });

  if (!res.ok) {
    throw new Error(`Brevo API ${res.status}: ${await res.text()}`);
  }
  const data = await res.json();
  return data.messageId;
}

async function sendMail({ to, subject, html, text }) {
  const provider = (env('EMAIL_PROVIDER', 'smtp')).toLowerCase();
  try {
    const id = provider === 'brevo'
      ? await sendViaBrevo({ to, subject, html, text })
      : await sendViaSmtp({ to, subject, html, text });
    console.log(`[sendEmail] sent via ${provider} to ${to} (${id})`);
    return id;
  } catch (err) {
    console.error(`[sendEmail] ${provider} send failed:`, err.message);
    throw err;
  }
}

module.exports = sendMail;
