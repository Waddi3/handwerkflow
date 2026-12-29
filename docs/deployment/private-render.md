# Phase 8.6 — password-gated Render rehearsal only

Keep the blueprint in infrastructure/portfolio/render.yaml locked by default.
Run portfolio-smoke.py, preview-check.py and private-check.py in scripts first.
The latter uses dummy local credentials and no upstream; not a hosted test.
Do not deploy without explicit approval. Use an isolated Free workspace with no
payment method, no paid resources, no trials, no add-ons and no auto-deploy.
If a card is required or Free is unavailable, stop. Check the region and quotas.
Use the repo root and the portfolio Dockerfile. Health path: /readyz (nginx only).
Review the exact commit before any deploy. Do not mix real tenants or real data.

After locked acceptance, only when authorized, set the following together
in the Render environment (never Git, Docker build args, chat or screenshots):
HWF_PREVIEW=private; HWF_GATE_PASSWORD (independent random 48 hex chars);
APP_KEY (base64: plus 32 random bytes base64 encoded); DB_HOST (direct Neon);
DB_PASSWORD (hwf_runtime only). No owner or migrator credentials. Do not
reuse any existing key or password. Rotate secrets if exposed. Keep the
repository private and restrict builder access. PORT and RENDER_EXTERNAL_HOSTNAME
are supplied by Render. Startup checks the Neon role and TLS. No migrations.
Only use Render's HTTPS endpoint. The proxy expects exact Host and HTTPS
forwarding, not a trusted client IP. Verify live; do not loosen on failure.
Basic username: preview. Use an incognito window and close all its tabs after
testing; Exit demo ends the visit, not browser Basic authentication.

Check /readyz, anonymous 401 for / and /api/v1/health, authorized SPA, all
roles, dashboard, isolation, exit and Neon row counts. Time cold and warm
visits separately. Do not automate keepalives or retry POST. Explicit exit
targets one workspace; abandoned visits expire but physical removal still
depends on later visits or demo:purge. Sessions/cache require separate pruning.
No anonymous release until external cleanup, monitoring, privacy, throttling,
resource limits and latency pass. To stop: suspend service, remove secrets,
revert to locked mode and confirm 503 on / before resuming locked testing.
