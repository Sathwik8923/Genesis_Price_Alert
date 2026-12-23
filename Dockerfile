# ONE image for the whole project: builds the React site, then serves it together with the API.
#   docker build -t dealhunt .
#   docker run -p 8000:8000 --env-file server/.env -e APP_BASE_URL=http://localhost:8000 --shm-size=1g dealhunt
# Works on x64 and ARM hosts (uses the system Chromium).

# ---- 1. build the website -------------------------------------------------
FROM node:22-bookworm-slim AS site
WORKDIR /client
COPY client/package.json client/package-lock.json ./
RUN npm ci
COPY client/ ./
# Leave empty for same-origin hosting (the site calls /api on its own address).
ARG REACT_APP_API_URL=
ENV REACT_APP_API_URL=$REACT_APP_API_URL CI=false
RUN npm run build

# ---- 2. the server --------------------------------------------------------
FROM node:22-bookworm-slim
ENV NODE_ENV=production \
    PUPPETEER_SKIP_DOWNLOAD=true \
    PUPPETEER_NO_SANDBOX=true \
    PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium

# chromium: the browser the scrapers drive; fonts: pages lay out normally;
# tini: Chromium spawns many children and PID 1 must reap them
RUN apt-get update \
 && apt-get install -y --no-install-recommends chromium fonts-liberation tini ca-certificates \
 && rm -rf /var/lib/apt/lists/* \
 && chromium --version

WORKDIR /app
COPY server/package.json server/package-lock.json ./
RUN npm ci --omit=dev \
 && node -e "require('bcrypt'); console.log('bcrypt native module OK')" \
 && npm cache clean --force

COPY server/ ./
COPY --from=site /client/build ./public

USER node
# Hosts such as Cloud Run and Render set PORT themselves; the server reads it.
EXPOSE 8000
HEALTHCHECK --interval=30s --timeout=5s --start-period=40s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||8000)+'/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

ENTRYPOINT ["/usr/bin/tini", "--"]
CMD ["node", "server.js"]
