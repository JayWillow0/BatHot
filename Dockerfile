# One image for every role: setup (migrations and seed), api, worker and web.
# Build arg NPM_REGISTRY switches the npm registry (e.g. https://registry.npmmirror.com in mainland China).
# Build arg APT_MIRROR swaps Debian's deb.debian.org for a nearby mirror (e.g. mirrors.aliyun.com);
# mainland builds otherwise crawl at ~KB/s on the apt step.
FROM node:24-trixie-slim AS base
WORKDIR /app
ARG APT_MIRROR=
# pg_dump for the optional database backups (Debian's client matches the PostgreSQL 17 server in compose).
RUN if [ -n "$APT_MIRROR" ]; then sed -i "s|deb.debian.org|${APT_MIRROR}|g" /etc/apt/sources.list.d/debian.sources; fi \
 && apt-get update \
 && apt-get install -y --no-install-recommends postgresql-client ca-certificates \
 && rm -rf /var/lib/apt/lists/*

FROM base AS build
# SITE selects which industry flavour is baked into the image: ind (BatHot) or acad (BatHot Acad).
ARG NPM_REGISTRY=
ARG SITE=ind
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY apps/worker/package.json apps/worker/
COPY packages/backend/package.json packages/backend/
COPY packages/contracts/package.json packages/contracts/
COPY industry-${SITE}/package.json industry/
RUN npm ci --no-audit --no-fund ${NPM_REGISTRY:+--registry=$NPM_REGISTRY}
COPY industry-${SITE}/ industry/
COPY . .
RUN npm run build -w @aihot/web && npm prune --omit=dev --no-audit --no-fund

FROM base
ENV NODE_ENV=production
COPY --from=build --chown=node:node /app /app
RUN mkdir -p /data && chown node:node /data
USER node
EXPOSE 3000
CMD ["node", "apps/web/server.ts"]
