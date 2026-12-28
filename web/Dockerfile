# syntax=docker/dockerfile:1.7
FROM node:24-alpine AS builder
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM nginx:1.30-alpine AS runtime
# Apply the latest Alpine security patches to the base image.
ARG APK_UPGRADE=true
ARG APK_UPGRADE_CACHE_BUSTER=""
RUN if [ "$APK_UPGRADE" = "true" ]; then : "$APK_UPGRADE_CACHE_BUSTER" && apk upgrade --no-cache; fi
COPY security-headers.conf /etc/nginx/snippets/security-headers.conf
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/dist /usr/share/nginx/html
EXPOSE 80
HEALTHCHECK --interval=30s --timeout=5s --retries=3 \
  CMD wget -Y off -qO- http://127.0.0.1/healthz || exit 1
