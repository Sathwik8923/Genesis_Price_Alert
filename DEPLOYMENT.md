# Deploying DealHunt

The whole project now ships as **one Docker image**: it serves the website and the API from the
same address (`/api`), so there is no CORS or "which URL" setup to get wrong.

## What can and can't be deployed

| Part | Verdict | Notes |
|---|---|---|
| React website | Yes | Built into the image and served by the server |
| Express API | Yes | Runs in the same container |
| MongoDB | Yes | MongoDB Atlas free tier (M0) |
| Email | Yes, **via Brevo** | `EMAIL_PROVIDER=brevo` (HTTPS). Render's free plan blocks SMTP ports 25, 465 and 587, so Gmail SMTP does not work there |
| Puppeteer + Chromium | Yes, **needs RAM** | Free hosts that give 512 MB and 0.1 CPU (Render, Koyeb) are too small to run it reliably. Use a 2 GB+ machine |
| 30-minute price check | Yes | Runs inside the server on an always-on VM. On hosts that sleep, use the GitHub Actions trigger (see Plan B) |
| **Amazon / Flipkart scrapers** | **Maybe** | These shops often block datacenter IP addresses. This cannot be tested from outside, so check it right after deploying. If a shop is blocked the site still works: the other stores return results and a notice names the store that failed. See "If a store is blocked" |

## Services you need (all have a free plan)

1. **MongoDB Atlas** (database): create an M0 cluster, add a database user, and under *Network Access* allow `0.0.0.0/0`. Copy the connection string into `MONGO_URI`.
2. **Brevo** (email): free plan sends up to 300 emails a day with no card. Create an API key (*SMTP & API*), and verify one sender address (your own Gmail works) under *Senders*. Use it as `EMAIL_FROM_ADDRESS`.
3. **A host** (below).

## Plan A (recommended): one VM with Docker, automatic HTTPS

Azure for Students gives $100 of credit with no credit card, using your college email. Look for a VM size with **at least 2 vCPU and 4 GB RAM** (Azure lists free-hours burstable sizes for new accounts; check the size screen, and if none shows 4 GB pick `B2s`). Any other 2 GB+ VM works the same way.

1. Create an **Ubuntu 24.04** VM. In its network settings open ports **22, 80 and 443**.
2. On the VM:
   ```bash
   curl -fsSL https://get.docker.com | sudo sh && sudo usermod -aG docker $USER   # then log out and back in
   git clone https://github.com/<you>/Genesis_Price_Alert.git && cd Genesis_Price_Alert
   cp server/.env.example server/.env && nano server/.env
   cp deploy/.env.example deploy/.env && nano deploy/.env
   ```
3. In `deploy/.env` set `DOMAIN=<VM public IP>.sslip.io` (for example `20.1.2.3.sslip.io`). That name points at your IP and gets a real HTTPS certificate, so you do not need to buy a domain.
4. In `server/.env` set at least:
   ```
   MONGO_URI=...            JWT_SECRET=<long random text>
   EMAIL_PROVIDER=brevo     BREVO_API_KEY=...     EMAIL_FROM_ADDRESS=you@gmail.com
   CRON_SECRET=<random text>
   SCRAPER_MAX_PAGES=2
   ```
   (`APP_BASE_URL` is set for you from `DOMAIN`.)
5. Start it:
   ```bash
   docker compose -f docker-compose.prod.yml --env-file deploy/.env up -d --build
   docker compose -f docker-compose.prod.yml logs -f app      # wait for "Listening on port 8000"
   ```
6. Open `https://<DOMAIN>`. Update later with `git pull` then the same `up -d --build` command.
7. If the database already holds tracked products, run once: `docker compose -f docker-compose.prod.yml exec app node scripts/dedupe-tracked.js`

## Plan B: a host that sleeps when idle (Cloud Run, Render, Koyeb)

Build from the `Dockerfile` in the repo root (not `server/Dockerfile`). Set the same variables as above, plus:

- `ENABLE_CRON=false` and `CRON_SECRET=...` (the built-in timer cannot run while the host sleeps).
- `APP_BASE_URL=https://<the address the host gives you>`.
- In GitHub, add repository secrets `APP_URL` (that address) and `CRON_SECRET`. The workflow `.github/workflows/price-check.yml` then wakes the server and runs the price check every 30 minutes.
- Cloud Run: give the service **2 GiB memory and 1 CPU**, **request timeout 900 s**, and **concurrency 1**. It needs a billing account (card), and the free monthly allowance is limited, so keep an eye on usage.
- Render and Koyeb free plans (512 MB, 0.1 CPU) will struggle with Chromium: expect slow or failed searches.

## If a store is blocked (Amazon / Flipkart)

Check the logs: `docker compose -f docker-compose.prod.yml logs app | grep scraper`.

1. **Use a proxy.** Set `SCRAPER_PROXY=http://host:port` (and `SCRAPER_PROXY_USER`, `SCRAPER_PROXY_PASS` if it needs a login). A residential proxy works best; most are paid.
2. **Run it from your own computer.** Home internet is rarely blocked. Run the server on your laptop and give it a public address for the demo with a free Cloudflare quick tunnel (`cloudflared tunnel --url http://localhost:8000`). Set `APP_BASE_URL` to the address it prints, because email links use it, and restart the server when the address changes.
3. **Accept it.** Croma and Reliance Digital may still work, and the site says which stores failed.

## Check it works (5 minutes)

1. `https://<DOMAIN>/health` shows `"status":"ok"`.
2. Search for `iphone 16`: results appear, or a notice names the stores that couldn't be reached.
3. Sign up with a real email, open the verification email, verify with your password, log in.
4. Track a product, then run the price check by hand:
   `curl -X POST -H "x-cron-secret: <CRON_SECRET>" "https://<DOMAIN>/api/internal/run-check?wait=true"`
5. Refresh `/tracked` and `/price-alerts` directly in the browser: they must load, not show an error.

## Troubleshooting

- **Verification emails never arrive**: check the Brevo sender is verified and look in spam. The server log line `[sendEmail]` shows the error.
- **Emails link to the wrong address**: fix `APP_BASE_URL` (Plan A sets it from `DOMAIN`).
- **Search always times out or the container restarts**: not enough memory. Use a 4 GB machine or set `SCRAPER_MAX_PAGES=1`.
- **Everyone is logged out after a deploy**: `JWT_SECRET` changed. Keep it fixed.
