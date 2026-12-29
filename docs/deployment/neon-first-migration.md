# 8.5 — one-time Neon schema bootstrap

Run from the root using the trusted local handwerkflow-portfolio:local-84
image built from the same migrations. Never use a third-party image.
Only use a dedicated empty demo database, direct Neon endpoint and hwf_migrator.
Run python3 scripts/neon/migrate.py check first. It runs PHP lint then a
read-only transaction, checks roles and ownership and compares 21 migration
file digests with local files. It does not check all possible inherited grants.
The CLI reads the password privately and passes it via stdin, not arguments.
No changes to local env files, no host mounts, no credentials in the image.

After reviewing the target, python3 scripts/neon/migrate.py apply asks for
literal confirmation, rechecks the target and runs Laravel migrate inside a
transaction. It expects 31 tables including migration history. No seeds, blanket
grants, resets or public ingress. Runtime grants are a separate step.
If interrupted or commit status is uncertain, inspect the schema first.
Never run migrate:fresh on Neon. Do not share credentials or connection URLs.
