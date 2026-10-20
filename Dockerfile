FROM node:26.6.0-bookworm-slim@sha256:81502e860176e63695d769d3d1a2d3a403abc1c27c6a02169b765f3e43b60ede AS build

WORKDIR /app
ENV ASTRO_TELEMETRY_DISABLED=1

COPY .node-version package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN test "$(node --version)" = "v$(cat .node-version)" \
    && npm install --global "$(node -p 'require("./package.json").packageManager')" \
    && pnpm install --frozen-lockfile

COPY astro.config.ts tsconfig.json ./
COPY src/ ./src/
COPY public/ ./public/
RUN pnpm build

FROM nginx:1.31.5-alpine@sha256:72ba65eb42c10344912a84ff42408db7d34f2feb642204570ab8fc5ffd29f1d3

RUN rm -rf /usr/share/nginx/html/*
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist/ /usr/share/nginx/html/
