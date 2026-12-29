# 8.4 — locked Render preview

Run python3 scripts/portfolio-smoke.py then python3 scripts/preview-check.py.
Do not sync the optional infrastructure/portfolio/render.yaml yet. Review the
free plan, billing controls and region before any creation. Do not enter a card.
The template uses the repository root as Docker context. No DB, paid resources,
persistent disk, custom domain, secret or automatic redeploy is configured.

HWF_PREVIEW=locked uses PORT and RENDER_EXTERNAL_HOSTNAME. Only GET/HEAD
/readyz is available; it checks nginx only, never DB health or PHP. All other
paths are unavailable. TLS termination is external in this profile. Local 8.3
TLS smoke remains separate. No migration or PHP-FPM in the locked server.
Do not set APP_KEY or DB credentials on this preview service.

Future database check: use the same image with db-check instead of serve
as a separate one-shot process with locked preview settings, DB_HOST (direct
Neon endpoint), DB_USERNAME=hwf_runtime, DB_PASSWORD via private environment,
DB_SSLMODE=verify-full. Only checks connection, database, user and four role
flags; not ownership, grants or tenant isolation. Never share credentials.
No cloud test performed. Real ingress, verified proxy configuration, runtime
permissions, cleanup monitoring and quota checks are still release blockers.
