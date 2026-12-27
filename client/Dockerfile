FROM nginx:1.30-alpine
# Apply the latest Alpine security patches to the base image.
ARG APK_UPGRADE=true
ARG APK_UPGRADE_CACHE_BUSTER=""
RUN if [ "$APK_UPGRADE" = "true" ]; then : "$APK_UPGRADE_CACHE_BUSTER" && apk upgrade --no-cache; fi
COPY security-headers.conf /etc/nginx/snippets/security-headers.conf
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY public /usr/share/nginx/html
EXPOSE 80
HEALTHCHECK --interval=30s --timeout=5s --retries=3 \
  CMD wget -Y off -qO- http://127.0.0.1/healthz || exit 1
