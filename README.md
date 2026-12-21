# DealHunt – Price Comparison & Price-Drop Alerts

Search a product once, compare prices across **Amazon.in, Flipkart, Croma and Reliance Digital**, track the ones you care about, and get an email when the price falls to your target.

Built with the MERN stack plus Puppeteer for scraping.

## Demo

[![Watch the 90-second demo on YouTube](https://img.youtube.com/vi/CWfsIzAD7qU/hqdefault.jpg)](https://youtu.be/CWfsIzAD7qU)

**[Watch the demo video](https://youtu.be/CWfsIzAD7qU)**: search across four stores, track a product, and get a price-drop email.

## Screenshots

<table>
  <tr>
    <td align="center"><b>Home</b><br><img src="docs/initial.png" alt="DealHunt home page with store list, example searches and how it works"></td>
    <td align="center"><b>Search results across four stores</b><br><img src="docs/search.png" alt="Search results for Samsung Galaxy S25 from Amazon, Flipkart, Croma and Reliance Digital with a sort switch"></td>
  </tr>
  <tr>
    <td align="center"><b>Tracked products</b><br><img src="docs/tracked.png" alt="Tracked products with target price and last checked time"></td>
    <td align="center"><b>Price history chart</b><br><img src="docs/chart.png" alt="Price history popup with current, lowest and target price"></td>
  </tr>
</table>

**Price-drop alert email**

<img src="docs/email.png" alt="HTML price-drop alert email with product image, price, target and a link to the deal" width="480">

## Features

- **Compare prices** across four Indian stores in one search. Results show each store's best matches first, with a switch to sort by price.
- **Track products** with a target price. A background job re-checks every tracked product every 30 minutes.
- **Email alerts** (HTML, with product image, price drop and a link to the deal) when the price reaches your target, and again only if it drops further.
- **Manage tracking:** pause/resume, edit the target price, delete.
- **Price history chart** for each tracked product (last 90 checks) and an **alert history** page.
- **Accounts:** signup with email verification, login (JWT, 24 h), forgot/reset password, resend verification. Expired or invalid sessions log the user out cleanly.
- **Hardening:** bcrypt password hashing, Joi input validation, rate limiting on search and auth routes, HTML-escaped emails, CORS restricted to the frontend URL, env validation at startup.

## Architecture

```mermaid
flowchart LR
  U[React app] -->|REST + JWT| API[Express API]
  API --> DB[(MongoDB)]
  API -->|/search| S[Scrapers - Puppeteer + Chromium]
  S --> W[Amazon / Flipkart / Croma / Reliance]
  CRON[node-schedule - every 30 min] --> S
  CRON --> DB
  CRON -->|price drop| M[Email - SMTP or Brevo API]
```

- **One shared Chromium** serves every scraper. Pages are always closed afterwards, at most `SCRAPER_MAX_PAGES` run at once, and every page has a timeout. Chromium never gives memory back by itself, so the whole browser is closed after a minute of inactivity and relaunched on demand.
- **Product-page price reading** tries, in order: the site's known price element, the product data the shop embeds for search engines (JSON-LD), then the largest visible ₹ amount on the page. This keeps it working when a shop renames its CSS classes.
- **The cron job** can't overlap itself, and one failing product never stops the others.

## Tech stack

| Part | Technology |
|---|---|
| Frontend | React 19, React Router 7, Bootstrap / React-Bootstrap, Recharts, React-Toastify |
| Backend | Node.js 22, Express 5, Mongoose 9, Joi, JWT, bcrypt, node-schedule, Nodemailer |
| Scraping | Puppeteer 24 with puppeteer-extra (stealth + adblock plugins) |
| Database | MongoDB (Atlas or local) |
| Packaging | Docker (server image includes Chromium) |

## Run locally

**Prerequisites:** Node.js 20+ (22 recommended) and a MongoDB connection string (a free MongoDB Atlas cluster works). Puppeteer downloads its own Chromium during `npm install`, so you don't need to install a browser.

```bash
# 1. Backend
cd server
cp .env.example .env        # Windows PowerShell: copy .env.example .env
# edit .env: set MONGO_URI, JWT_SECRET and the email settings
npm install
npm run dev                 # http://localhost:8000

# 2. Frontend (new terminal)
cd client
npm install
npm start                   # http://localhost:3000 (requests to the API are proxied to :8000)
```

Gmail SMTP needs an **App Password** (Google Account → Security → 2-Step Verification → App passwords), not your normal password.

## Run the server in Docker

This is the same setup that gets deployed, so it is the best way to test before deploying. Docker Desktop must be running, and `server/.env` must exist.

```bash
docker compose up --build              # builds the image (first time takes a few minutes) and starts the server
docker compose --profile local-db up --build   # same, plus a local MongoDB (set MONGO_URI=mongodb://mongo:27017/genesis)
```

Check it: `curl http://localhost:8000/health` returns `{"status":"ok",...}`. Then run the client with `npm start` as above.

> Stop any `npm run dev` server first, otherwise port 8000 is taken.
> In `server/.env`, wrap values that contain `$` in single quotes (`'pa$$word'`), because Docker Compose treats `$` as a variable.

## Environment variables

### Server (`server/.env`, see `server/.env.example`)

| Variable | Required | Purpose |
|---|---|---|
| `MONGO_URI` | yes | MongoDB connection string |
| `JWT_SECRET` | yes | Secret used to sign login tokens. Changing it logs everyone out |
| `APP_BASE_URL` | yes in production | Frontend URL, no trailing slash. Used in email links and CORS |
| `EMAIL_PROVIDER` | no | `smtp` (default) or `brevo` |
| `EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_USER`, `EMAIL_PASS` | yes for `smtp` | SMTP login (Gmail: `smtp.gmail.com`, `465`, an App Password) |
| `BREVO_API_KEY`, `EMAIL_FROM_ADDRESS` | yes for `brevo` | Brevo HTTPS email API, for hosts that block SMTP ports |
| `EMAIL_FROM_NAME` | no | Sender display name |
| `PORT` | no | Default `8000` |
| `ENABLE_CRON` | no | `false` disables the built-in 30-minute job |
| `CRON_SECRET` | no | Enables `POST /internal/run-check` for an external scheduler (header `x-cron-secret`) |
| `TRUST_PROXY` | no | Number of proxies in front of the server (default `1`) |
| `CORS_ORIGINS` | no | Extra allowed frontend origins, comma separated |
| `CROMA_PINCODE` | no | Croma only shows prices once a pincode is set (default `400001`) |
| `SCRAPER_MAX_PAGES` | no | Browser pages open at once (default `2`; lower it on small servers) |
| `SCRAPER_TIMEOUT_MS` | no | Per-page timeout (default `45000`) |
| `BROWSER_IDLE_MS` | no | Close Chromium after this many ms without scraping, to release its memory (default `60000`; `0` = never) |
| `BROWSER_MAX_PAGES_PER_LAUNCH` | no | Restart Chromium after this many pages (default `40`) |
| `SCRAPER_BLOCK_IMAGES` | no | `true` stops Chromium downloading pictures while scraping; saves memory (default off) |
| `SCRAPER_ADBLOCK` | no | `false` turns the ad blocker off |
| `PUPPETEER_HEADLESS` | no | `false` shows the browser (local debugging only) |
| `PUPPETEER_EXECUTABLE_PATH` | no | Path to a Chromium binary (already set in the Docker image) |

### Client (`client/.env`)

| Variable | Required | Purpose |
|---|---|---|
| `REACT_APP_API_URL` | yes in production | Backend URL, no trailing slash. **Baked in at build time**, so redeploy after changing it. Leave empty locally |

## API

| Method | Route | Auth | Description |
|---|---|---|---|
| POST | `/search` | – | Search all four stores (10/min per IP) |
| POST | `/signup`, `/login` | – | Create account / log in |
| POST | `/verify` | – | Verify email (link token + signup password) |
| POST | `/resend`, `/forgot` | – | Resend verification / start password reset |
| GET, POST | `/reset` | – | Validate reset link / set new password |
| POST | `/track` | yes | Track a product with a target price |
| GET | `/tracked` | yes | List tracked products |
| DELETE | `/tracked/:id` | yes | Stop tracking |
| PATCH | `/tracked/:id/toggle` | yes | Pause / resume |
| PATCH | `/tracked/:id/target` | yes | Change target price |
| GET | `/product/:id/history` | yes | Price history |
| GET | `/price-alerts` | yes | Alert history |
| GET | `/health` | – | `200` when the database is connected |
| POST | `/internal/run-check` | secret | Trigger the price check now (needs `CRON_SECRET`) |

## Tests

```bash
cd server && npm test
cd client && npm test
```

## Deploying

- If your database predates the unique tracking index, run `node scripts/dedupe-tracked.js` in `server/` once, before starting the new server.

- **Frontend:** a static host such as Vercel. Set `REACT_APP_API_URL` to the backend URL. `client/vercel.json` already routes all paths to the single-page app.
- **Database:** MongoDB Atlas.
- **Backend:** needs a host that runs a long-lived container: Chromium needs a few hundred MB of RAM, and the price check runs on a timer. Serverless platforms (including Vercel functions) cannot do this.
  - On hosts that put idle apps to sleep, set `ENABLE_CRON=false`, set `CRON_SECRET`, and have an external scheduler call `POST /internal/run-check` every 30 minutes.
  - If the host blocks SMTP ports, use `EMAIL_PROVIDER=brevo`.
  - Point the host's health check at `/health`.

## Troubleshooting

- **A store returns no results.** Shops change their page markup and some block server (datacenter) IP addresses. The server logs which scraper failed and why. A failed scraper never breaks the search, and the other stores still return results.
- **"No price found" in the cron log.** The shop changed its product page. Run `node scripts/debug-product-prices.js` in `server/` to see what each tracked page contains (add `--headed` to watch the browser).
- **Server exits on startup.** It prints the missing environment variables or the database error. Check `.env`.
- **Verification emails link to localhost.** Set `APP_BASE_URL` to the frontend's real URL.

## Project structure

```
client/                React app
  src/auth.js            token expiry check + automatic logout on 401
  src/pages/             Login, Signup, Home, Searching, Profile, ...
server/
  server.js              routes, rate limits, startup
  config/env.js          loads and validates environment variables
  Controllers/           auth logic
  middleware/            JWT check, Joi validation
  models/                User, Products, Trackedproducts, PriceAlertHistory
  utils/browser.js       the shared Chromium + page limiter
  webscrape.js, scrapings/   one scraper per store (search results)
  jobs/                  30-minute cron: refresh prices, send alerts
  scripts/               debug tools for scrapers
  Dockerfile
docker-compose.yml
```

## Limitations

- Scraping depends on third-party page layouts, so selectors need occasional maintenance.
- Prices are read from public pages and may differ slightly from what a logged-in user sees (offers, pincode).
- This is a personal/educational project; respect each store's terms of use.
