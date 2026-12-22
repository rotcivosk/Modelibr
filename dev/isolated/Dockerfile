FROM node:20-bookworm-slim AS node-base

FROM node-base AS frontend-build
WORKDIR /app
ENV VITE_API_BASE_URL=/api VITE_STORE_URL=
COPY src/frontend/package*.json ./
RUN --mount=type=secret,id=proxy_ca \
    NODE_EXTRA_CA_CERTS=/run/secrets/proxy_ca npm ci --no-audit --no-fund
COPY src/frontend ./
COPY src/asset-processor/lib /asset-processor/lib
RUN npm run build

FROM nginx:stable-bookworm AS frontend
COPY --from=frontend-build /app/dist /usr/share/nginx/html
COPY src/frontend/nginx.conf /etc/nginx/conf.d/default.conf

FROM nginx:stable-bookworm AS proxy
RUN apt-get update && apt-get install -y --no-install-recommends openssl \
    && rm -rf /var/lib/apt/lists/*
COPY nginx/nginx.conf /etc/nginx/nginx.conf
COPY --chmod=755 nginx/entrypoint.sh /entrypoint.sh
ENTRYPOINT ["/entrypoint.sh"]
CMD ["nginx", "-g", "daemon off;"]

FROM node-base AS worker-deps
WORKDIR /app
COPY src/asset-processor/package*.json ./
RUN --mount=type=secret,id=proxy_ca \
    NODE_EXTRA_CA_CERTS=/run/secrets/proxy_ca PUPPETEER_SKIP_DOWNLOAD=true \
    SKIP_MODEL_DOWNLOAD=true npm ci --omit=dev --no-audit --no-fund

FROM node-base AS worker
RUN if [ "$(dpkg --print-architecture)" != amd64 ]; then dpkg --add-architecture amd64; fi \
    && apt-get update \
    && apt-get install -y --no-install-recommends \
       chromium ffmpeg fonts-liberation libgomp1 xz-utils \
    && if [ "$(dpkg --print-architecture)" != amd64 ]; then \
         apt-get install -y --no-install-recommends libc6:amd64 libx11-6:amd64 \
           libxi6:amd64 libxrender1:amd64 libxfixes3:amd64 libxxf86vm1:amd64 \
           libgl1:amd64 libsm6:amd64 libxkbcommon0:amd64 libepoxy0:amd64; \
       fi \
    && rm -rf /var/lib/apt/lists/* \
    && install -d -o node -g node /home/node/Downloads \
       /var/lib/modelibr/thumbnails /var/lib/modelibr/blender
WORKDIR /app
COPY --chown=node:node --from=worker-deps /app/node_modules ./node_modules
COPY --chown=node:node src/asset-processor ./
ENV NODE_ENV=production PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium
USER node
CMD ["node", "index.js"]

FROM postgres:16-bookworm AS database

FROM debian:bookworm-slim AS api-build
ARG TARGETARCH
ENV DOTNET_ROOT=/opt/dotnet PATH=/opt/dotnet:$PATH DOTNET_CLI_TELEMETRY_OPTOUT=1
RUN apt-get update && apt-get install -y --no-install-recommends \
      ca-certificates curl libicu72 \
    && rm -rf /var/lib/apt/lists/*
RUN --mount=type=secret,id=proxy_ca \
    set -eu; \
    case "$TARGETARCH" in \
      amd64) rid=linux-x64; checksum=612bae8e90be6e69b65b904647b88a28d0d8c4d79ed4b208d9fdfa61ab34be57e6fd018ab46c3897dc08aad203380130e6af3e748f742a09aa11f8f189cab7e8 ;; \
      arm64) rid=linux-arm64; checksum=5b47e5f85c5841d1d189a264e133860d74307f48537232a03ac3bd39d2ba41413a87bf27d7a74579e175d7456932c0841718103d69e1ebcf6539cf463c0f14ef ;; \
      *) exit 1 ;; \
    esac; \
    cp /etc/ssl/certs/ca-certificates.crt /tmp/build-ca.crt; \
    if [ -f /run/secrets/proxy_ca ]; then cat /run/secrets/proxy_ca >> /tmp/build-ca.crt; fi; \
    curl --cacert /tmp/build-ca.crt -fsSL --retry 2 \
      "https://builds.dotnet.microsoft.com/dotnet/Sdk/9.0.321/dotnet-sdk-9.0.321-$rid.tar.gz" \
      -o /tmp/dotnet-sdk.tar.gz; \
    printf '%s  %s\n' "$checksum" /tmp/dotnet-sdk.tar.gz | sha512sum -c -; \
    mkdir -p /opt/dotnet; \
    tar -xzf /tmp/dotnet-sdk.tar.gz -C /opt/dotnet; \
    rm /tmp/dotnet-sdk.tar.gz /tmp/build-ca.crt

WORKDIR /src
COPY src/WebApi src/WebApi
COPY src/Application src/Application
COPY src/Domain src/Domain
COPY src/SharedKernel src/SharedKernel
COPY src/Infrastructure src/Infrastructure
RUN --mount=type=secret,id=proxy_ca --mount=type=cache,target=/root/.nuget/packages \
    set -eu; \
    cp /etc/ssl/certs/ca-certificates.crt /tmp/build-ca.crt; \
    if [ -f /run/secrets/proxy_ca ]; then cat /run/secrets/proxy_ca >> /tmp/build-ca.crt; fi; \
    SSL_CERT_FILE=/tmp/build-ca.crt dotnet restore src/WebApi/WebApi.csproj; \
    rm /tmp/build-ca.crt; \
    dotnet publish src/WebApi/WebApi.csproj -c Release --no-restore -o /publish /p:UseAppHost=false

# Reuse PostgreSQL 16's own client tools for backups and restore.
FROM database AS webapi
RUN rm /etc/apt/sources.list.d/pgdg.list \
    && if [ "$(dpkg --print-architecture)" != amd64 ]; then dpkg --add-architecture amd64; fi \
    && apt-get update \
    && apt-get install -y --no-install-recommends curl libgomp1 libicu72 xz-utils \
    && if [ "$(dpkg --print-architecture)" != amd64 ]; then \
         apt-get install -y --no-install-recommends libc6:amd64 libx11-6:amd64 \
           libxi6:amd64 libxrender1:amd64 libxfixes3:amd64 libxxf86vm1:amd64 \
           libgl1:amd64 libsm6:amd64 libxkbcommon0:amd64 libepoxy0:amd64; \
       fi \
    && rm -rf /var/lib/apt/lists/* \
    && useradd --uid 1000 --user-group --create-home modelibr \
    && install -d -o modelibr -g modelibr \
       /var/lib/modelibr/uploads /var/lib/modelibr/thumbnails \
       /var/lib/modelibr/backups /var/lib/modelibr/restore /var/lib/modelibr/blender
WORKDIR /app
COPY --from=api-build /opt/dotnet/dotnet /opt/dotnet/dotnet
COPY --from=api-build /opt/dotnet/host /opt/dotnet/host
COPY --from=api-build /opt/dotnet/shared /opt/dotnet/shared
COPY --from=api-build --chown=modelibr:modelibr /publish/ ./
ENV DOTNET_ROOT=/opt/dotnet PATH=/opt/dotnet:$PATH DOTNET_CLI_TELEMETRY_OPTOUT=1
USER modelibr
ENTRYPOINT ["dotnet", "WebApi.dll"]
