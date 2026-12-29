# Phase 8.2 — local Docker rehearsal only

From the repository root run python3 scripts/portfolio-smoke.py. Requires a local Docker
Unix socket with BuildKit, Python 3, internet for public builds, and a free loopback port 18082.
No cloud account. The build exports tracked application inputs from the worktree plus
four explicitly named container files. A Dockerfile-specific allowlist limits the build context.
The compiled SPA and Laravel use one origin. No dev server, public database port, host
volume mount, external email, scheduler or production credentials are used.

The runner creates a random private project network and temporary Postgres 18 container,
migrates only that new database, then checks API and web responses. On normal exit
or a test failure it removes the two temporary containers and their anonymous volumes
and the generated network. Images and build cache remain. Do not share secrets or raw
headers. A hard interruption may require manual inspection of docker ps -a and docker network ls.
Never run a global prune. Rerun after port or image download failures.

The startup guard intentionally rejects non-local deployments. This is not a public image.
Before public use: pin reviewed base digests, verify resource budgets, use restricted DB
credentials, separate migration privileges, enforce TLS and trusted hosts/proxies, review
token handling, validate off-host expiry cleanup and meet the zero-cost release gates.
