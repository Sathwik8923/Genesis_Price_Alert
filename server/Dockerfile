# Genesis server: Node + Express + Puppeteer (real Chromium) + cron
# Build:  docker build -t genesis-server ./server
FROM node:22-bookworm-slim

# Use the system Chromium instead of letting Puppeteer download its own:
#  - works on both x64 and ARM hosts (Chrome-for-Testing has no Linux ARM build)
#  - keeps `npm ci` fast and the image reproducible
ENV NODE_ENV=production \
    PUPPETEER_SKIP_DOWNLOAD=true \
    PUPPETEER_NO_SANDBOX=true \
    PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium

# chromium      : the browser the scrapers drive
# fonts-liberation : basic fonts so pages lay out normally
# tini          : tiny init process; Chromium spawns many children and PID 1 must reap them
RUN apt-get update \
 && apt-get install -y --no-install-recommends chromium fonts-liberation tini ca-certificates \
 && rm -rf /var/lib/apt/lists/* \
 && chromium --version

WORKDIR /app

# Dependencies first (this layer is cached until package*.json changes)
COPY package.json package-lock.json ./
RUN npm ci --omit=dev \
 && node -e "require('bcrypt'); console.log('bcrypt native module OK')" \
 && npm cache clean --force

COPY . .

# Never run as root
USER node

EXPOSE 8000

# /health returns 200 only when the database connection is up
HEALTHCHECK --interval=30s --timeout=5s --start-period=40s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||8000)+'/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

ENTRYPOINT ["/usr/bin/tini", "--"]
CMD ["node", "server.js"]
