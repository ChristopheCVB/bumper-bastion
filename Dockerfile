FROM node:26.14.0-bookworm-slim AS base

WORKDIR /app

RUN --mount=type=bind,source=package.json,target=/tmp/bumper-bastion-package.json \
    node -e "require('node:assert/strict').equal(process.versions.node, require('/tmp/bumper-bastion-package.json').engines.node, 'Node image version must match package.json engines.node')"

FROM base AS build

COPY package.json ./
RUN npm install --global "$(node -p "require('./package.json').packageManager")"

COPY pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm fetch

COPY . .
RUN pnpm install --offline --frozen-lockfile
RUN pnpm build

FROM base AS runtime

ENV NODE_ENV=production HOST=0.0.0.0 PORT=3000

COPY --from=build /app/.output ./.output
USER node
EXPOSE 3000

CMD ["node", ".output/server/index.mjs"]
