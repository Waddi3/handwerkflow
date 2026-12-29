# Full interactive demo — local acceptance

The normal build still serves Quick Demo on /demo. Only on the ordinary site set
VITE_FULL_DEMO_URL to a trusted separate sandbox origin to expose the extra home link.
Never point the sandbox at real infrastructure. No production sign-in or shared passwords.
Use a fresh export after staging this patch:

    D=$(mktemp -d "$HOME/Projects/handwerkflow-sandbox.XXXXXX")
    git checkout-index --all --prefix="$D/"
    cd "$D" && python3 scripts/bootstrap-sandbox.py

The helper creates an isolated Compose project on PostgreSQL port 55434 and provisions
handwerkflow_demo in it. Use separate terminals in that export:

    cd apps/api && php artisan serve --port=8002
    cd apps/api && php artisan schedule:work
    cd apps/web && npm run dev -- --port 5175

Visit http://127.0.0.1:5175 in an independent browser profile to avoid local XSRF cookie collisions.
Never use a real name, address or contact. Choose a role; switching roles reloads the same workspace.
An admin, dispatcher and the first technician are selectable. Other technicians have sample jobs.
The visit token is stored in sessionStorage; duplicating an existing tab can copy it.
Use two independent browser profiles to verify isolation. No invitation, upload, external
email, membership, credentials, platform or settings operations. Quick Demo uses no visit.
Exit attempts immediate revocation. Closed tabs and failed exits rely on fixed server expiry.
Expiry blocks subsequent access even if the scheduler stops. The scheduler removes expired
workspaces every minute; check php artisan demo:purge manually if needed. Max 30 workspaces;
provisioning is serialized and returns 429 if busy. No file uploads. Do not use migrate:fresh.

Acceptance: create a fictional customer as admin and confirm it is absent in another visit.
Switch to dispatcher, assign a job to Deniz, verify it in the technician dashboard, submit
a report and approve as admin. Check calendar, notifications, DE/EN, small screens and zoom.
Check that actual expired visits disappear and other visits remain. Run ordinary CI tests
in the source repository, not in the demo export with sandbox environment enabled.

Before any public release require a dedicated origin, database and least-privilege DB user,
separate app key, session/cache stores, HTTPS, secure host-only cookies, no SMTP or OAuth
credentials, no outbound mail/network, request and body limits, redaction of X-Demo-Visit,
scheduler monitoring and review of permitted routes and data retention. Only deploy the
sandbox API and matching frontend together. Use request-isolated PHP workers, not Octane.
