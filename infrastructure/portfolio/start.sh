#!/bin/bash
set -euo pipefail
cd /srv/api
[[ "$PORT" =~ ^[1-9][0-9]{3,4}$ && "$PORT" -ge 1024 && "$PORT" -le 65535 && "$PORT" != 9000 ]] || exit 64
# Public access requires explicit opt-in and the same isolated demo database.
if [[ "${HWF_PREVIEW:-}" == private || "${HWF_PREVIEW:-}" == public-demo ]]; then
    [[ "$1" == serve && -z "${HWF_LOCAL_SMOKE:-}${DB_URL:-}${DATABASE_URL:-}${MAIL_PASSWORD:-}${GOOGLE_CLIENT_SECRET:-}${SESSION_DOMAIN:-}" ]] || exit 66
    [[ "${RENDER_EXTERNAL_HOSTNAME:-}" =~ ^[a-z0-9][a-z0-9-]{0,61}[a-z0-9]\.onrender\.com$ ]] || exit 66
    [[ "$APP_ENV:$APP_DEBUG:$MAIL_MAILER:$HWF_SANDBOX:$HWF_BATCH_VISIT:$DB_CONNECTION:$DB_DATABASE" == production:false:array:true:true:pgsql:handwerkflow_demo ]] || exit 65
    [[ "$SESSION_SECURE_COOKIE:$SESSION_HTTP_ONLY:$SESSION_ENCRYPT:$SESSION_DRIVER:$QUEUE_CONNECTION:$CACHE_STORE" == true:true:true:database:sync:database ]] || exit 65
    [[ "${APP_KEY:-}" =~ ^base64:[A-Za-z0-9+/]{43}=$ ]] || exit 65
    export APP_URL="https://$RENDER_EXTERNAL_HOSTNAME" FRONTEND_URL="https://$RENDER_EXTERNAL_HOSTNAME"
    export SANCTUM_STATEFUL_DOMAINS="$RENDER_EXTERNAL_HOSTNAME" DB_USERNAME=hwf_runtime DB_PORT=5432
    export DB_SSLMODE=verify-full PGSSLROOTCERT=/etc/ssl/certs/ca-certificates.crt PGCONNECT_TIMEOUT=12 LOG_CHANNEL=null
    if [[ "$HWF_PREVIEW" == private ]]; then
        [[ "${HWF_GATE_PASSWORD:-}" =~ ^[A-Za-z0-9_-]{32,100}$ ]] || exit 66
        (umask 077; printf 'preview:' > /tmp/hwf-users
         printf '%s\n' "$HWF_GATE_PASSWORD" | openssl passwd -6 -stdin >> /tmp/hwf-users)
    fi
    unset HWF_GATE_PASSWORD
    sed -e "s/__HOST__/$RENDER_EXTERNAL_HOSTNAME/g" -e "s/__PORT__/$PORT/g" /etc/hwf-private.conf > /tmp/server.conf
    if [[ "$HWF_PREVIEW" == public-demo ]]; then
        sed -i -e 's/auth_basic "Private demo";/auth_basic off;/' \
            -e '/auth_basic_user_file/d' -e 's/return 200 "private";/return 200 "public-demo";/' /tmp/server.conf
        grep -q 'return 200 "public-demo";' /tmp/server.conf || exit 66
    fi
    nginx -t -c /tmp/server.conf
    HWF_PREVIEW=locked /usr/local/bin/hwf-start db-check
else
# Render preflight only. Never serve the SPA, PHP or migrations in this mode.
if [[ -n "${HWF_PREVIEW:-}" ]]; then
    [[ "$HWF_PREVIEW" == locked && -z "${HWF_LOCAL_SMOKE:-}" ]] || exit 66
    [[ "${RENDER_EXTERNAL_HOSTNAME:-}" =~ ^[a-z0-9][a-z0-9-]{0,61}[a-z0-9]\.onrender\.com$ ]] || exit 66
    [[ -z "${DB_URL:-}${DATABASE_URL:-}${MAIL_PASSWORD:-}${GOOGLE_CLIENT_SECRET:-}" ]] || exit 65
    if [[ "$1" == db-check ]]; then
        [[ "${DB_HOST:-}" =~ ^ep-[a-z0-9-]+(\.[a-z0-9-]+)+\.neon\.tech$ && "$DB_HOST" != *-pooler.* ]] || exit 65
        [[ "${DB_USERNAME:-}" == hwf_runtime && -n "${DB_PASSWORD:-}" && "${DB_PORT:-5432}" == 5432 ]] || exit 65
        [[ "${DB_SSLMODE:-}" == verify-full && "$DB_DATABASE" == handwerkflow_demo ]] || exit 65
        exec php -d display_errors=0 -r '
        try {
            $dsn = "pgsql:host=".getenv("DB_HOST").";port=5432;dbname=handwerkflow_demo;sslmode=verify-full;sslrootcert=/etc/ssl/certs/ca-certificates.crt;connect_timeout=10";
            $db = new PDO($dsn, getenv("DB_USERNAME"), getenv("DB_PASSWORD"));
            $row = $db->query("SELECT current_database(), current_user, rolsuper::int, rolcreatedb::int, rolcreaterole::int, rolbypassrls::int FROM pg_roles WHERE rolname=current_user")->fetch(PDO::FETCH_NUM);
            if (array_map("strval",$row) !== ["handwerkflow_demo","hwf_runtime","0","0","0","0"]) exit(67);
            echo "PASS: TLS database identity and basic role flags.\n";
        } catch (Throwable $e) { fwrite(STDERR,"Database preflight failed.\n"); exit(68); }'
    fi
    [[ "$1" == serve && -z "${DB_PASSWORD:-}${APP_KEY:-}" ]] || exit 66
    cat >/tmp/locked.conf <<NGINX
worker_processes 1;
pid /tmp/hwf.pid;
error_log /dev/stderr crit;
events { worker_connections 128; }
http {
    access_log off;
    server_tokens off;
    client_body_temp_path /tmp/hwf-body;
    fastcgi_temp_path /tmp/hwf-fcgi;
    proxy_temp_path /tmp/hwf-proxy;
    uwsgi_temp_path /tmp/hwf-uwsgi;
    scgi_temp_path /tmp/hwf-scgi;
    server {
        listen $PORT;
        server_name $RENDER_EXTERNAL_HOSTNAME;
        add_header Cache-Control no-store always;
        add_header X-Robots-Tag noindex always;
        location = /readyz {
            if (\$request_method !~ ^(GET|HEAD)$) { return 405; }
            return 200 "locked";
        }
        location / { return 503; }
    }
}
NGINX
    nginx -t -c /tmp/locked.conf
    exec nginx -c /tmp/locked.conf -g 'daemon off;'
fi
: "${APP_KEY:?}" "${DB_HOST:?}" "${DB_PASSWORD:?}" "${DB_USERNAME:?}" "${APP_URL:?}"
[[ "$APP_ENV:$APP_DEBUG:$MAIL_MAILER:$HWF_SANDBOX:$DB_CONNECTION:$DB_DATABASE" == production:false:array:true:pgsql:handwerkflow_demo ]] || exit 65
[[ -z "${DB_URL:-}" && "${FRONTEND_URL:-}" == "$APP_URL" ]] || exit 65
[[ "${HWF_LOCAL_SMOKE:-}" == 1 && "$APP_URL" == https://127.0.0.1:18082 ]] || exit 66
if [[ "$1" == neon-smoke ]]; then
    [[ "$DB_USERNAME" == hwf_runtime && "${DB_SSLMODE:-}" == verify-full ]] || exit 66
    export PGSSLROOTCERT=/etc/ssl/certs/ca-certificates.crt PGCONNECT_TIMEOUT=12
    HWF_LOCAL_SMOKE='' HWF_PREVIEW=locked RENDER_EXTERNAL_HOSTNAME=handwerkflow-preview.onrender.com \
        /usr/local/bin/hwf-start db-check
    set -- serve
else
    [[ "$DB_HOST" == pg ]] || exit 66
fi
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
fi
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
