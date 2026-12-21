# Local Development Setup

HandwerkFlow uses native PHP and Node.js processes for fast development,
with PostgreSQL 18 managed by Docker Compose. This is a local-only setup,
not the production container or deployment configuration.

## Prerequisites

- Linux (Ubuntu 22.04 LTS or compatible), Bash and Git
- PHP 8.5 and Composer 2
- Node.js 24 and npm
- Python 3.10+ (standard library only)
- Docker Engine with a local Unix-socket context and Docker Compose v2
  supporting `up --wait-timeout`

PHP extensions: BCMath, Ctype, cURL, DOM, Fileinfo, Intl, Mbstring,
OpenSSL, PDO, PDO PostgreSQL, PostgreSQL, Tokenizer, XML and Zip.
Composer checks the full platform requirements after installation.

If PHP 8.5 is already the active CLI version, no activation is required.
On the project's Ubuntu development machine, run the existing activation
script in each new Bash terminal to select the isolated PHP/Composer setup:

```bash
source scripts/activate.sh
```

## Fresh checkout: automated setup

From the repository root, with the prerequisites available:

```bash
python3 scripts/bootstrap-local.py
```

The script checks prerequisites, rejects inherited configuration overrides,
existing environment files and Docker project resources, then:

1. Creates private local environment files for Docker, Laravel, Laravel tests
   and Vite using the committed templates. It generates independent random
   database passwords and application keys. It does not print them.
2. Starts PostgreSQL on loopback and waits for TCP readiness.
3. Verifies both database identities over TCP, including the restricted test
   role's privileges and inability to connect to the development database.
4. Installs the locked Composer dependencies, checks platform requirements,
   and applies pending migrations to both fresh databases.
5. Installs the locked frontend dependencies with `npm ci`.

The default Docker project is `handwerkflow`, database port `5432`.
For a separate fresh checkout on the same machine, use a unique project
name and an unused database port:

```bash
python3 scripts/bootstrap-local.py --project-name handwerkflow-smoke --db-port 55432
```

The chosen Compose project and port are stored in that checkout's Docker
`.env`. The development and test database names and users stay fixed to
`handwerkflow` and `handwerkflow_test`, respectively, to satisfy the test guard.
The script does not seed users, change existing passwords, start application
servers, configure real SMTP or configure Google OAuth. Local mail uses `log`;
tests use `array`. Real SMTP and OAuth are optional local configuration.

## Existing checkout

Do **not** run the fresh-checkout bootstrap against an existing configured
checkout. It deliberately refuses to overwrite environment files or reuse
an existing Docker project. Continue using your existing environment and
volume. From the repository root, start the database:

```bash
(cd infrastructure/docker && docker compose up -d --wait)
```

When updating an existing checkout, install dependencies and apply pending
migrations only when needed. Review the configured database first:

```bash
cd apps/api
composer install
php artisan db:show
php artisan migrate
```

From `apps/web`, use `npm ci` when dependencies need installation. Do not copy
`.env.example` over an existing `.env`. Do not regenerate an existing APP_KEY.

## Start the application

Use two terminals (activate the project's PHP environment if required):

```bash
# Terminal 1, from the repository root
cd apps/api
composer dev
```

```bash
# Terminal 2, from the repository root
cd apps/web
npm run dev
```

- Web development: `http://127.0.0.1:5173`
- API: `http://127.0.0.1:8000`
- API liveness: `http://127.0.0.1:8000/up`
- API/database readiness: `http://127.0.0.1:8000/api/v1/health`
- Same-origin proxy readiness: `http://127.0.0.1:5173/api/v1/health`

The Vite proxy handles `/api`, `/sanctum` and `/auth/google`. Use the default
loopback host consistently for cookie authentication and signed local links.
Only one checkout can use the default application ports at a time.

For production-build preview, run `npm run build` then `npm run preview` in
`apps/web`. Set the local API `FRONTEND_URL` to `http://127.0.0.1:4173` if
exercising password recovery, invitations or OAuth redirects against preview;
clear the API configuration cache and restart the API if needed. Restore the
original value for normal development. Preview is not production hosting.

The database-backed queue is configured for development. If a workflow
requires queued jobs, run `php artisan queue:work` in a separate API terminal.

## Test isolation and quality checks

The generated `.env.testing` uses the dedicated PostgreSQL test account,
independent application key, array cache/session/mail and synchronous queue.
It is generated from the template, never copied from a real SMTP/OAuth setup.
Existing checkouts should retain their working `.env.testing` and test role.

```bash
# From apps/api
php artisan db:show --env=testing
php artisan test --compact
```

Verify the testing database is `handwerkflow_test`. The test guard also checks
configuration and actual connection identity before database testing traits.
Do not use cached configuration or parallel database testing.

From the repository root, run the offline setup-tool regression tests:

```bash
python3 -m unittest discover -s scripts/tests -v
```

See [Quality Assurance](quality-assurance.md) for all application checks.

## Troubleshooting and recovery

If setup stops before creating files, resolve the reported prerequisite,
port, project or configuration conflict and retry. If it stops after creating
files, it intentionally retains the new environment and database resources.
Do not rerun the fresh bootstrap, regenerate passwords or delete volumes.

Inspect `docker compose ps` and `docker compose logs postgres` from
`infrastructure/docker` (do not share secrets or unredacted logs). Confirm
that initialization succeeded and both database identities and test role
permissions match [Database Infrastructure](database.md). Then finish the
remaining steps manually: `composer install`, `composer check-platform-reqs`,
`php artisan db:show`, `php artisan migrate`, `php artisan db:show --env=testing`,
`php artisan migrate --env=testing` (only after confirming the dedicated test
connection), and `npm ci` from their respective application directories.
If initialization failed before the testing role was created, investigate
before attempting repair; initialization scripts do not rerun on an existing
volume. Never delete an existing development volume to fix setup.

To stop a checkout's database without deleting its data:

```bash
cd infrastructure/docker
docker compose stop
```

`docker compose down` removes the containers/network but preserves the volume.
Do not use `down -v` on the normal development project. Never commit `.env`,
application keys, passwords, OAuth credentials or generated dependencies.

## Scope

The Web MVP is implemented. Demo seed data, isolated public demo sessions,
production containerization and public HTTPS/mail acceptance are separate
work items. Local bootstrap does not deploy or expose the application.

## Fresh-checkout validation

Validated on Ubuntu with PHP 8.5.13 and an isolated Docker
project using PostgreSQL port 55432.

- Automated bootstrap: passed.
- Bootstrap regression tests: 14 passed.
- Backend tests: 382 passed (3030 assertions).
- Frontend tests: 275 passed.
- TypeScript and production build: passed.
- Development and testing database migrations: passed.
- Backend liveness, database readiness and frontend proxy:
  HTTP 200.
- Linux SESSION_MANAGER is explicitly permitted without
  weakening Laravel environment override protection.

Authentication on alternate HTTP ports was not manually
validated during this smoke test.
