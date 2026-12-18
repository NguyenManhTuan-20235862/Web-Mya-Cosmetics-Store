FROM node:24.16.0-bookworm-slim AS tools
WORKDIR /app
RUN npm install --global pnpm@11.25.0
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml .npmrc ./
COPY apps/server/package.json apps/server/package.json
COPY apps/web/package.json apps/web/package.json
COPY packages/api-client/package.json packages/api-client/package.json

FROM tools AS build
RUN pnpm install --frozen-lockfile
COPY tsconfig.base.json ./
COPY apps/server/ apps/server/
RUN pnpm --filter @mya/server build

FROM tools AS runtime-files
RUN pnpm install --frozen-lockfile --prod --filter @mya/server...
COPY --from=build /app/apps/server/dist /app/apps/server/dist

# The API decodes logos offline; the worker renders PDFs. Both use the matching Chromium runtime.
FROM mcr.microsoft.com/playwright:v1.65.2-noble AS runtime
ENV NODE_ENV=production PLAYWRIGHT_BROWSERS_PATH=/ms-playwright
WORKDIR /app
COPY --from=tools /usr/local/bin/node /usr/local/bin/node
COPY --from=runtime-files /app/ /app/
RUN test "$(node --version)" = "v24.16.0" \
  && node -e "if (require('./apps/server/node_modules/playwright/package.json').version !== '1.65.2') process.exit(1)"
USER pwuser

FROM runtime AS api
ENV API_HOST=0.0.0.0
EXPOSE 3000
CMD ["node", "apps/server/dist/src/bootstrap/api.js"]

FROM runtime AS worker
CMD ["node", "apps/server/dist/src/bootstrap/worker.js"]
