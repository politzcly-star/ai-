ARG NODE_IMAGE=docker.io/library/node:24-alpine
ARG RUNTIME_IMAGE=docker.io/library/node:24-alpine

FROM ${NODE_IMAGE} AS build

ARG HTTP_PROXY
ARG HTTPS_PROXY
ARG http_proxy
ARG https_proxy
ARG no_proxy
ARG NO_PROXY

ENV HTTP_PROXY=${HTTP_PROXY}
ENV HTTPS_PROXY=${HTTPS_PROXY}
ENV http_proxy=${http_proxy}
ENV https_proxy=${https_proxy}
ENV no_proxy=${no_proxy}
ENV NO_PROXY=${NO_PROXY}
ENV CI=true

RUN sed -i 's/dl-cdn.alpinelinux.org/mirrors.aliyun.com/g' /etc/apk/repositories && \
    apk add --no-cache python3 make g++ gcompat

WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY scripts/postinstall.mjs ./scripts/postinstall.mjs
COPY packages ./packages
COPY tools ./tools
COPY apps/daemon/package.json ./apps/daemon/package.json
COPY apps/web/package.json ./apps/web/package.json
# Only install the packages needed for the production image (no e2e, no desktop, no packaged)
RUN corepack enable && \
    corepack prepare pnpm@10.33.2 --activate && \
    pnpm install --filter @taolong/daemon --filter @taolong/web --filter @taolong/sidecar-proto --filter @taolong/sidecar --filter @taolong/platform --filter @taolong/contracts --filter @taolong/tools-dev

COPY apps ./apps
# Build with SSR standalone mode
ENV OD_WEB_OUTPUT_MODE=standalone
RUN pnpm --filter @taolong/contracts build && \
    pnpm --filter @taolong/daemon build && \
    pnpm --filter @taolong/web build && \
    pnpm --filter @taolong/daemon deploy --legacy --prod /app/deploy/daemon && \
    pnpm store prune && \
    rm -rf \
      /root/.cache \
      /root/.local/share/pnpm/store \
      /app/deploy/daemon/node_modules/.cache \
      /app/deploy/daemon/node_modules/@types \
      /app/deploy/daemon/node_modules/.pnpm/@types+* \
      /app/deploy/daemon/node_modules/.pnpm/better-sqlite3@*/node_modules/better-sqlite3/deps \
      /app/deploy/daemon/node_modules/.pnpm/better-sqlite3@*/node_modules/better-sqlite3/src && \
    find /app/deploy/daemon/node_modules -type d \( \
      -name test -o \
      -name tests -o \
      -name "__tests__" -o \
      -name docs -o \
      -name doc -o \
      -name example -o \
      -name examples -o \
      -name ".github" \
    \) -prune -exec rm -rf '{}' + && \
    find /app/deploy/daemon/node_modules -type f \( \
      -name "*.md" -o \
      -name "*.markdown" -o \
      -name "*.d.ts" -o \
      -name "*.d.cts" -o \
      -name "*.d.mts" -o \
      -name "*.map" -o \
      -name "*.tsbuildinfo" -o \
      -name "binding.gyp" \
    \) -delete

FROM ${RUNTIME_IMAGE}

RUN sed -i 's/dl-cdn.alpinelinux.org/mirrors.aliyun.com/g' /etc/apk/repositories && \
    apk add --no-cache tini curl chromium nss freetype harfbuzz ca-certificates ttf-freefont && \
    addgroup -S -g 1001 taolong && \
    adduser -S -D -H -u 1001 -G taolong taolong

WORKDIR /app
COPY --from=build --chown=taolong:taolong /app/deploy/daemon ./apps/daemon
# SSR mode: copy standalone output
COPY --from=build --chown=taolong:taolong /app/apps/web/.next/standalone ./apps/web/.next/standalone
COPY --from=build --chown=taolong:taolong /app/apps/web/public ./apps/web/public
COPY --from=build --chown=taolong:taolong /app/apps/web/.next/static ./apps/web/.next/static
COPY --from=build --chown=taolong:taolong /app/apps/web/public ./apps/web/.next/standalone/apps/web/public
COPY --from=build --chown=taolong:taolong /app/apps/web/.next/static ./apps/web/.next/standalone/apps/web/.next/static
COPY --chown=taolong:taolong skills ./skills
COPY --chown=taolong:taolong design-systems ./design-systems
COPY --chown=taolong:taolong craft ./craft
COPY --chown=taolong:taolong prompt-templates ./prompt-templates
COPY --chown=taolong:taolong templates/project-starters ./templates/project-starters
COPY --chown=taolong:taolong assets/prompt-templates ./assets/prompt-templates
COPY --chown=taolong:taolong assets/template-media/audio ./assets/template-media/audio
COPY --chown=taolong:taolong assets/frames ./assets/frames
COPY --chown=taolong:taolong assets/community-pets ./assets/community-pets

RUN mkdir -p /tmp/nodemailer_install && \
    cd /tmp/nodemailer_install && \
    HOME=/tmp npm pack nodemailer@8.0.7 && \
    tar xzf nodemailer-8.0.7.tgz && \
    mkdir -p /app/apps/daemon/node_modules/nodemailer && \
    cp -r package/lib /app/apps/daemon/node_modules/nodemailer/ && \
    cp package/package.json /app/apps/daemon/node_modules/nodemailer/ && \
    rm -rf /tmp/nodemailer_install && \
    apk del curl

RUN mkdir -p /app/.od && \
    chown -R taolong:taolong /app

ENV NODE_ENV=production
ENV NODE_OPTIONS=--max-old-space-size=192
ENV PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium-browser
ENV OD_BIND_HOST=0.0.0.0
ENV OD_PORT=7456
ENV OD_WEB_OUTPUT_MODE=standalone
ENV PORT=3000

EXPOSE 7456

USER taolong
ENTRYPOINT ["/sbin/tini", "--"]
# Start Next.js SSR server on port 3000, then daemon
CMD ["sh", "-c", "cd /app/apps/web/.next/standalone/apps/web && HOSTNAME=0.0.0.0 node server.js & sleep 3 && cd /app/apps/daemon && node dist/cli.js --no-open"]
