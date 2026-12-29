# Decision 8.1 | Zero-cost portfolio, not production

Proposal for review. No accounts created or services provisioned. Do not enter payment details,
activate paid trials, purchase domains, enable automatic upgrades or accept usage charges.
If the free tier cannot meet these conditions, stop and use the local demo or a recorded tour.

## What to publish first

One free Render Docker web service, one dedicated Neon Free PostgreSQL project. Serve built
React and Laravel behind ONE HTTPS origin using the provided hostname. Use / for the full
sandbox, /demo for Quick Demo. Do not publish the real account system. Our client rejects a
different origin for sandbox credentials. The ordinary landing page is a separate future option:
a static-only build must omit auth checks, sign-up, login and tracking links until backed by a
real API. Do not deploy the unmodified normal build as a static site.

## Required changes before launch

- Build a multi-stage image with locked dependencies, PHP 8.5, PHP-FPM and a proxy listening
  on the assigned PORT. Serve only public assets, not repository files. Preserve /api, /up,
  /sanctum and /auth routing; never rewrite API errors to the SPA. Use request-isolated workers.
- Build with VITE_HWF_SANDBOX=true and VITE_API_BASE_URL=/api/v1. Do not bake secrets into Vite.
  Runtime: HWF_SANDBOX=true, APP_ENV=production, APP_DEBUG=false, MAIL_MAILER=array, unique
  APP_KEY, separate database sessions/cache and QUEUE_CONNECTION=sync. No SMTP, OAuth, storage
  or production secrets. Use a host-only secure cookie, exact stateful domain and trusted proxy
  configuration. Reject unexpected hosts and verify HTTPS forwarding. Do not use artisan serve.
- Require PostgreSQL database handwerkflow_demo in a separate project. Use a direct TLS connection
  with verified hostname and CA (DB_SSLMODE=verify-full); verify database identity before any
  migrations. Review extension requirements against the selected database. Separate migration
  permissions from runtime privileges. No local SQLite or persistent uploads. Do not run LocalDemoSeeder.
- Enforce body and rate limits, redact X-Demo-Visit, cookies, user input and database URLs, deny
  real data collection and warn visitors to enter fictional data only. Review logs/backups, data
  retention and privacy before public exposure. Keep restricted routes and file actions blocked.
- Verify frontend plus backend sandbox flags together. A missing flag must fail deployment, not
  fall back to ordinary auth. Smoke-test roles, cross-visit isolation, mobile views, expiry and exit.

## Sleep and exhaustion

Render Free may sleep after 15 idle minutes. The workspace shares 750 instance hours per month.
Neon Free advertises 100 CU-hours/month per project; compute hours are not wall-clock hours.
Avoid database polling, artificial keep-alives and a per-minute DB scheduler on this tier.
Do not rely on local files or Gmail SMTP (465/587 blocked). Render Free Postgres expires in 30 days.
Measure cold starts: the current client has 10-second defaults and a 30-second start timeout.
Add a visible waking state and safe retry for GET before launch. Never blindly replay a visit POST.

Sandbox access ends at the server expiry (20 minutes) or on successful exit. On each valid new
visit, inside the provisioning lock, remove up to two expired workspaces before checking the
30-slot limit. If provisioning rolls back, cleanup also rolls back. The demo:purge command
remains available to remove up to 30. A sleeping host cannot guarantee prompt physical deletion.
Before public launch choose a verified free independent cleanup schedule with failure monitoring,
or keep the full demo private. Also plan pruning for sessions/cache; demo:purge is not a DB wipe.

## Acceptance and fallback

With billing disabled, verify current service quotas and region availability. Load test a full
sandbox, check cold-start latency, cleanup with no new visits and monthly consumption. If quotas
or cleanup fail, disable ingress, revoke credentials and clean up dedicated demo data. Never
redirect demo traffic to a real tenant. Paid infrastructure is a separate decision.

Sources to recheck at release: https://render.com/docs/free | https://neon.com/pricing
