### BASE IMAGE ###
FROM node:20.19-bullseye-slim AS base

# Set environment variables early for better caching
ENV LANG=en_US.UTF-8 \
    LANGUAGE=en_US:en \
    LC_ALL=en_US.UTF-8 \
    NX_DAEMON=false \
    NX_NO_CLOUD=true

# Install system dependencies in a single layer
RUN --mount=type=cache,target=/var/cache/apt,sharing=locked \
    --mount=type=cache,target=/var/lib/apt,sharing=locked \
    apt-get update && \
    apt-get install -y --no-install-recommends \
        openssh-client python3 g++ build-essential git \
        poppler-utils poppler-data procps locales locales-all \
        unzip curl ca-certificates libcap-dev && \
    yarn config set python /usr/bin/python3

# Install Bun
RUN ARCH=$(uname -m) && \
    if [ "$ARCH" = "x86_64" ]; then \
        curl -fSL https://github.com/oven-sh/bun/releases/download/bun-v1.3.1/bun-linux-x64-baseline.zip -o bun.zip; \
    elif [ "$ARCH" = "aarch64" ]; then \
        curl -fSL https://github.com/oven-sh/bun/releases/download/bun-v1.3.1/bun-linux-aarch64.zip -o bun.zip; \
    fi && \
    unzip bun.zip && \
    mv bun-*/bun /usr/local/bin/bun && \
    chmod +x /usr/local/bin/bun && \
    rm -rf bun.zip bun-*

RUN bun --version

# Install global npm packages
RUN --mount=type=cache,target=/root/.npm \
    npm install -g --no-fund --no-audit \
    node-gyp npm@9.9.3 pm2@6.0.10 typescript@4.9.4

# Install isolated-vm globally
RUN --mount=type=cache,target=/root/.bun/install/cache \
    cd /usr/src && bun install isolated-vm@5.0.1

### BUILD STAGE ###
FROM base AS build

WORKDIR /usr/src/app

# Copy lockfiles first for caching
COPY .npmrc package.json bun.lock ./

# Install all dependencies
RUN --mount=type=cache,target=/root/.bun/install/cache \
    bun install --frozen-lockfile

# Copy all source code
COPY . .

# Build projects
RUN npx nx run-many --target=build --projects=react-ui,server-api --configuration production --parallel=2 --skip-nx-cache

# Install production deps for backend API
RUN --mount=type=cache,target=/root/.bun/install/cache \
    cd dist/packages/server/api && bun install --production --frozen-lockfile

### RUN STAGE ###
FROM base AS run

WORKDIR /usr/src/app

# Install runtime dependencies like Nginx
RUN --mount=type=cache,target=/var/cache/apt,sharing=locked \
    --mount=type=cache,target=/var/lib/apt,sharing=locked \
    apt-get update && apt-get install -y --no-install-recommends nginx gettext

# Copy configuration and scripts
COPY nginx.react.conf /etc/nginx/nginx.conf
COPY docker-entrypoint.sh .
RUN chmod +x docker-entrypoint.sh

# Create necessary directories
RUN mkdir -p \
    /usr/src/app/dist/packages/server \
    /usr/src/app/dist/packages/engine \
    /usr/src/app/dist/packages/shared

# Copy built artifacts from build stage
COPY --from=build /usr/src/app/dist/packages/engine/ ./dist/packages/engine/
COPY --from=build /usr/src/app/dist/packages/server/ ./dist/packages/server/
COPY --from=build /usr/src/app/dist/packages/shared/ ./dist/packages/shared/
COPY --from=build /usr/src/app/packages ./packages

# Copy frontend files
COPY --from=build /usr/src/app/dist/packages/react-ui /usr/share/nginx/html/

# Optional: Add a "workspace" folder for Bun package installation at runtime
RUN mkdir -p /usr/src/app/cache/v7/common

LABEL service=activepieces

ENTRYPOINT ["./docker-entrypoint.sh"]
EXPOSE 80
