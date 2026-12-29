FROM node:24-bookworm-slim AS web
WORKDIR /build
COPY apps/web/package*.json ./
RUN npm ci --no-audit --no-fund
COPY apps/web/ ./
ENV VITE_HWF_SANDBOX=true VITE_API_BASE_URL=/api/v1 VITE_APP_NAME=HandwerkFlow
RUN npm run build && npm run analyze:bundle && rm -rf dist/.vite

FROM php:8.5-fpm-bookworm AS runtime
RUN apt-get update && apt-get install -y --no-install-recommends nginx-light libpq-dev libicu-dev libzip-dev ca-certificates openssl tini \
    && docker-php-ext-install -j2 pdo_pgsql pgsql intl zip bcmath pcntl \
    && cp "$PHP_INI_DIR/php.ini-production" "$PHP_INI_DIR/php.ini" \
    && printf 'expose_php=Off\nmemory_limit=192M\nlog_errors=On\n' > "$PHP_INI_DIR/conf.d/hwf.ini" \
    && printf '[www]\nlisten = 127.0.0.1:9000\nclear_env = no\npm = ondemand\npm.max_children = 3\npm.process_idle_timeout = 15s\naccess.log = /dev/null\n' > /usr/local/etc/php-fpm.d/zzzz-hwf.conf \
    && chown -R www-data:www-data /var/log/nginx /var/lib/nginx && rm -rf /var/lib/apt/lists/*
WORKDIR /srv/api

FROM runtime AS deps
COPY --from=composer:2 /usr/bin/composer /usr/local/bin/composer
COPY apps/api/ ./
RUN mkdir -p bootstrap/cache storage/framework/views storage/framework/sessions storage/framework/cache/data storage/logs \
    && COMPOSER_ALLOW_SUPERUSER=1 composer install --no-dev --no-scripts --no-plugins --prefer-dist --no-interaction --no-progress --optimize-autoloader \
    && composer check-platform-reqs --no-dev

FROM runtime AS portfolio
COPY --from=deps /srv/api/ /srv/api/
COPY --from=web /build/dist/ /srv/web/
COPY infrastructure/portfolio/nginx.conf /etc/hwf.conf
COPY infrastructure/portfolio/private.conf /etc/hwf-private.conf
COPY infrastructure/portfolio/start.sh /usr/local/bin/hwf-start
RUN chown -R www-data:www-data storage bootstrap/cache && chmod 755 /usr/local/bin/hwf-start
RUN php -r 'if (!extension_loaded("pdo_sqlite")) exit(1);'
ENV HWF_BATCH_VISIT=true APP_ENV=production APP_DEBUG=false MAIL_MAILER=array HWF_SANDBOX=true \
    DB_CONNECTION=pgsql DB_DATABASE=handwerkflow_demo LOG_CHANNEL=stderr LOG_LEVEL=warning \
    SESSION_COOKIE=hwf_portfolio SESSION_LIFETIME=20 SESSION_DRIVER=database \
    SESSION_ENCRYPT=true SESSION_SECURE_COOKIE=true SESSION_HTTP_ONLY=true \
    QUEUE_CONNECTION=sync CACHE_STORE=database PORT=8080
USER www-data
EXPOSE 8080
STOPSIGNAL SIGTERM
ENTRYPOINT ["/usr/bin/tini","--","/usr/local/bin/hwf-start"]
CMD ["serve"]
