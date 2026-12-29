# HandwerkFlow — Project State

## Roadmap

1. Product Planning — Complete
2. Architecture & Foundation — Complete
3. Product Design & UX — Complete
4. Backend Development — MVP complete; local quality gates passed
5. Frontend Development — Web MVP complete; local quality gates passed
6. Testing & Security — Local quality gates and CI passed; deployment acceptance pending
7. Development Environment & Documentation — In progress
8. Deployment & Demo — Architecture in review; not deployed
9. Mobile Application — Pending
10. Portfolio & Career Preparation — Pending

## Current Progress

- Authentication and Google OAuth completed.
- Company onboarding and workspaces completed.
- Team Management backend and frontend completed.
- Customer Management backend and frontend completed.
- Service Requests backend and frontend implemented, including resolution and closure.
- Work Orders backend and frontend implemented, including completion via approved final work report.
- Technician Profiles & Availability backend and frontend implemented.
- Appointment Scheduling & Calendar backend and frontend implemented.
- Work Reports backend and frontend implemented.
- Work Reports manual end-to-end validation completed.
- Operational Dashboard backend and frontend implemented.
- Operational Dashboard manual validation completed.
- Notifications backend and frontend implemented.
- Notifications manual end-to-end validation completed.
- Work Report Attachments backend and frontend implemented.
- Work Report Attachments manual end-to-end validation completed.
- Web release readiness batch: route-level code splitting, router loading/recovery states, bilingual landing and 404 pages, compact mobile navigation, and a centralized Coming Soon download entry implemented; local checks passed and merged in PR #20.
- Responsive hardening: localized card layouts for all current management tables and report-entry tables, container-width calendar reflow, detail panels and filters; local checks (249 frontend tests) and user-reported browser validation completed; merged in PR #20.
- Company and Personal Settings backend implemented: active company-admin profile editing with stable public slug, verified personal name editing, account-wide German/English and light/dark/system preferences; migration and local quality checks completed.
- Company and Personal Settings frontend implemented, with account preferences, bilingual responsive pages and Google linking preserved. User-reported manual validation completed; merged in PR #21 (3260673). Baseline: 359 backend and 260 frontend tests passed.
- Phase 6.1 code review batch: shared remote-resource lifecycle, common operational membership checks and company locking, settings type ownership, optional family name and preference synchronization fixes. Regression tests added; local quality checks passed (366 backend, 266 frontend; Pint, PHPStan, ESLint, TypeScript and build).
- Phase 6.2 security review batch: global API response security headers (including exceptions), fragment-based invitation and password reset links with legacy query compatibility, private route authentication and immediate role/membership revocation regression tests. Local application quality checks passed (375 backend, 271 frontend; Pint, PHPStan, ESLint, TypeScript and build). Local Composer audit and npm production audit reported no known vulnerabilities; user-reported local authentication and credential-link checks completed. See `docs/development/security-review.md`.
- Phase 6.3 workflow review: cross-module API integration test and local browser acceptance scenario added; the targeted API integration test passed (1 test, 116 assertions); user-reported browser workflow acceptance completed. See `docs/development/workflow-review.md`.
- Phase 6.4 performance and accessibility review: localized keyboard skip links, dark control border contrast improvement and CI initial asset budgets implemented. Local quality checks and bundle budgets passed. Detailed browser performance and accessibility acceptance remain pending. See `docs/development/performance-accessibility-review.md`.
- Phase 6.5 authentication and onboarding review: local SMTP integration, Google OAuth, account linking, password recovery, company invitations and branded bilingual transactional emails. Local verification succeeded, including a previous same-network cross-device test.
- Final local quality gate: 382 backend tests (3030 assertions), 275 frontend tests (50 test files), Pint (232 files), PHPStan, Prettier, ESLint, TypeScript, production build and bundle budgets passed. Total: 657 automated tests passed.
- Initial JavaScript bundle reduced from 681.38 kB to 430.78 kB (36.8% reduction).
- Deployment acceptance pending: public HTTPS authentication links, verification across different networks, Outlook/Hotmail delivery investigation, transactional email visual review and branded verification success page.
- Phase 6 merged into main (user-reported successful CI and merge; source baseline f08f856).
- Phase 7.1: fresh-checkout local bootstrap, independent Compose project/port support, generated local/test environments, database identity and privilege checks, setup-tool regression tests and updated local development documentation implemented. Isolated setup validated (see Phase 7.1).
- Current milestone: Phase 8.1 — zero-cost portfolio deployment planning.

## Permanent Requirements

- Commercial-ready multi-tenant SaaS.
- German and English languages.
- Responsive design and light/dark/system themes.
- Responsive release gate: verify at 320, 390, 768, 1024 and desktop widths; desktop browser zoom 125%, 150% and 200%; English/German and light/dark/system themes. Verify all list and detail tables, calendar, filters, forms, navigation, and long real-world text. No letter-by-letter column wrapping, clipped controls, page-level horizontal overflow, or hidden data/actions. Component layout must respond to its available width, not only the viewport.
- Independent React Native + Expo + TypeScript application for iOS and Android. Support company administrators, dispatchers and technicians using the same Laravel API and server-side role checks as web. No direct database access. Platform administration remains web-only for the first release.
- Zero-euro portfolio hosting, development and testing target. No paid plans, metered overages or paid app-store distribution without an explicit budget decision.
- Download App button on the public website.
- Secure role-based access and tenant isolation.
- Customer release scope: account-free public request submission and private tracking; an authenticated Customer Portal is deferred.

## Development Workflow

- Implement features in larger batches.
- Prefer ready-to-install ZIP packages.
- Group quality checks at the end of each batch.
- Provide exact file paths and modification instructions.
- Avoid unnecessary documentation and approval stages.
- Use feature branches, pull requests and CI.

## Phase 7.1 — Development Environment

- Automated fresh-checkout bootstrap implemented.
- Isolated Docker and database setup validated.
- 14 bootstrap, 382 backend and 275 frontend tests passed.
- Production build and HTTP health checks passed.
- Next: Phase 7.2 — Realistic Demo Data & Seeders.

## Phase 7.2 — Private local demo

- Opt-in LocalDemoSeeder and integration tests added. See docs/development/local-demo.md.
- Local quality checks passed: 384 backend tests, 3070 assertions, Pint, PHPStan and Composer audit.
- Isolated demo database and manual role-based browser validation completed.
- Next: Phase 7.3 — Public Demo Experience.

## Phase 7.3 — Public interactive preview

- Guest route /demo: browser-only workflow simulation with three roles, fictional jobs and a 20-minute lifetime. No backend impersonation or shared demo credentials.
- No production writes or email actions in the demo. This is not a full workspace sandbox. TypeScript, ESLint, 279 frontend tests, production build and asset budgets passed. Manual cross-tab isolation verified.

## Phase 7.4 — Isolated full workspace demo

- Opt-in standalone deployment, private 20-minute company visits and role switching. Quick Demo remains separate.
- Full interactive demo implemented and manually validated locally.
- Role switching and visitor data isolation manually verified.
- Expired demo cleanup verified against the isolated database.
- Restricted team and invitation dashboard section hidden in sandbox mode.
- Quality checks passed: 386 backend tests, 281 frontend tests, Pint, PHPStan, TypeScript, ESLint, production build and Composer audit.
- Public deployment remains pending production security review.
- Merged in PR #26 (e9f39fa).

## Phase 8.1 — Zero-cost portfolio architecture

- Proposed deployment and release gates: docs/deployment/zero-cost.md.
- Bounded expiry cleanup verified locally: 5 demo tests, 77 assertions; Pint and PHPStan passed.
- Phase 8.2: Docker image build and isolated container smoke tests passed locally, including SPA, database, CSRF, demo provisioning, dashboard access, platform denial and session exit. See docs/deployment/portfolio-container.md.

## Phase 8.3 — local HTTPS rehearsal

Startup guards and local HTTPS Docker smoke tests passed, including six unsafe configuration rejections, certificate verification, host validation, CSP, secure cookies and demo workflow. Public deployment pending.

## Phase 8.4 — cloud configuration preflight

Locked preview template and isolated checks prepared. Local Docker validation passed, including locked preview, readiness, route isolation and five configuration guards. Public deployment pending. See docs/deployment/cloud-preflight.md.

## Phase 8.5 — Neon demo database

Runtime TLS check and role configuration confirmed by operator. Initial schema migration completed: 21 migrations and 31 tables. Runtime table permissions configured and selected privileges verified.
- PostgreSQL runtime and migration roles separated.
- Batched demo provisioning implemented with ephemeral in-memory staging and transactional PostgreSQL writes.
- Local Docker smoke passed: demo provisioning 0.56 seconds.
- Neon integration passed over VPN: demo provisioning 25.82 seconds, all three role dashboards, platform access denial and session exit verified.
- Quality checks passed: 388 backend tests, 281 frontend tests and 14 environment tests.
- Public deployment, cleanup monitoring and hosted performance acceptance remain pending. See docs/deployment/neon-first-migration.md.

## Phase 8.6 — private Render rehearsal

- Phase 8.5 local checks passed: 388 backend, 281 web, 14 bootstrap tests.
- Batched visit measured 0.56s locally and 25.82s over VPN to Neon; three role dashboards passed.
- Locked default preserved. Private profile, explicit exit cleanup and startup feedback prepared.
- Local targeted backend tests passed (5 tests, 59 assertions), frontend tests passed (281 tests), PHPStan, ESLint, TypeScript, production build and bundle analysis passed.
- Docker portfolio smoke, locked preview and private proxy checks passed locally.
- Local demo provisioning measured at 0.54 seconds.
- Hosted Render acceptance, performance validation and independent expiry cleanup pending. No public release.
