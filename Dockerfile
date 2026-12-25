# One image: the API, which also serves the built web pages.
FROM node:24-alpine AS build
WORKDIR /app
RUN npm install --global pnpm@10.33.0
# Only the package files first, so a code change does not download everything again.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY packages/shared/package.json packages/shared/
RUN pnpm install --frozen-lockfile
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
RUN pnpm build && pnpm --filter @braid/api deploy --prod --legacy /out/apps/api \
  && mkdir -p /out/apps/web && cp -r apps/web/out /out/apps/web/out

FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build --chown=node:node /out ./
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=3s --start-period=20s \
  CMD wget -qO- "http://127.0.0.1:${PORT:-3000}/api/health" || exit 1
CMD ["node", "apps/api/dist/main.js"]
