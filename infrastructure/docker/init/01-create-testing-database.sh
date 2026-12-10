#!/usr/bin/env bash

set -euo pipefail

: "${POSTGRES_TEST_DB:?Testing database name is required}"
: "${POSTGRES_TEST_USER:?Testing database user is required}"
: "${POSTGRES_TEST_PASSWORD:?Testing database password is required}"

psql \
    --username "$POSTGRES_USER" \
    --dbname postgres \
    --set=ON_ERROR_STOP=1 \
    --set=dev_db="$POSTGRES_DB" \
    --set=test_db="$POSTGRES_TEST_DB" \
    --set=test_user="$POSTGRES_TEST_USER" \
    --set=test_password="$POSTGRES_TEST_PASSWORD" <<'SQL'

CREATE ROLE :"test_user"
WITH LOGIN
PASSWORD :'test_password'
NOSUPERUSER
NOCREATEDB
NOCREATEROLE
NOREPLICATION
NOBYPASSRLS;

CREATE DATABASE :"test_db"
OWNER :"test_user";

REVOKE ALL ON DATABASE :"dev_db" FROM PUBLIC;

REVOKE ALL ON DATABASE :"test_db" FROM PUBLIC;

GRANT CONNECT ON DATABASE :"test_db" TO :"test_user";

SQL

echo "Testing database initialized successfully."
