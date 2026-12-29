#!/bin/bash
set -euo pipefail
cd /srv/api
: "${APP_KEY:?}" "${DB_HOST:?}" "${DB_PASSWORD:?}" "${DB_USERNAME:?}" "${APP_URL:?}"
[[ "$PORT" =~ ^[1-9][0-9]{3,4}$ && "$PORT" -ge 1024 && "$PORT" -le 65535 && "$PORT" != 9000 ]] || exit 64
[[ "$APP_ENV:$APP_DEBUG:$MAIL_MAILER:$HWF_SANDBOX:$DB_CONNECTION:$DB_DATABASE" == production:false:array:true:pgsql:handwerkflow_demo ]] || exit 65
[[ -z "${DB_URL:-}" && "${FRONTEND_URL:-}" == "$APP_URL" ]] || exit 65
# This phase deliberately allows only a private, disposable local deployment.
[[ "${HWF_LOCAL_SMOKE:-}" == 1 && "$DB_HOST" == pg && "$APP_URL" == https://127.0.0.1:18082 ]] || exit 66
[[ "$SESSION_SECURE_COOKIE:$SESSION_HTTP_ONLY:$SESSION_ENCRYPT:$SESSION_DRIVER" == true:true:true:database ]] || exit 65
[[ -z "${SESSION_DOMAIN:-}" && "${SANCTUM_STATEFUL_DOMAINS:-}" == 127.0.0.1:18082 ]] || exit 65
[[ "${DB_PORT:-5432}" == 5432 && "$SESSION_COOKIE" == hwf_portfolio ]] || exit 65
[[ "$APP_KEY" =~ ^base64:[A-Za-z0-9+/]{43}=$ ]] || exit 65
[[ "$1" != check ]] || exit 0
if [[ "$1" == migrate ]]; then
    php -r '$db=new PDO("pgsql:host=pg;port=5432;dbname=handwerkflow_demo",getenv("DB_USERNAME"),getenv("DB_PASSWORD")); if ($db->query("select current_database()")->fetchColumn() !== "handwerkflow_demo") exit(1);'
    exec php artisan migrate --force --no-interaction
fi
[[ "$1" == serve ]] || exit 64
# Ephemeral loopback TLS. Only the public certificate leaves the container.
(umask 077
 openssl req -x509 -newkey rsa:2048 -nodes -days 1 -subj /CN=127.0.0.1 \
    -addext subjectAltName=IP:127.0.0.1 -keyout /tmp/portfolio.key -out /tmp/portfolio.crt 2>/dev/null
)
sed "s/__PORT__/$PORT/g" /etc/hwf.conf > /tmp/server.conf
nginx -t -c /tmp/server.conf
php-fpm -t
php-fpm -F &
php_pid=$!
nginx -c /tmp/server.conf -g 'daemon off;' &
web_pid=$!
stop() { kill -QUIT "$php_pid" "$web_pid" 2>/dev/null || true; wait || true; }
trap stop EXIT
trap 'exit 0' TERM INT
wait -n || exit 1
exit 1
