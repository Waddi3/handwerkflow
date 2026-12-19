# Web MVP security review (Phase 6.2)

## Scope and evidence

Static review of the merged Settings baseline plus the Phase 6.1 patch, and the reported local quality checks (366 backend tests, 266 frontend tests). This is an application-level review, not an external penetration test or a certification.

Existing controls reviewed include authenticated private route groups, verified active memberships, company-scoped resource lookup, role checks and locked mutation paths, tenant foreign keys, hashed invitation/tracking credentials, explicit public tracking projections, OAuth state and password confirmation, private attachment storage and download authorization. Existing tests cover many cross-tenant, suspension, role, upload and public access cases. No blanket claim of complete security is made.

## Changes

- Apply `Cache-Control: no-store, private`, `Referrer-Policy: no-referrer`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, and `X-Robots-Tag: noindex, nofollow` to Laravel responses, including rendered exceptions. Preserve status, body, cookies, redirect location, retry headers and download disposition. Existing route-specific middleware remains compatible.
- Newly issued invitation and password reset links carry credentials in URL fragments, not HTTP queries. The SPA accepts old query links and new fragment links without combining credentials. Invitation capture still uses bounded session storage and removes the link credential from the address bar; reset credentials remain in the fragment until successful reset or navigation. Fragments are not transmitted in HTTP requests but are still accessible to browser scripts, history and recipients. Treat all links as secrets.
- Preserve the SPA document’s `strict-origin` referrer policy: Sanctum identifies first-party requests from Origin or Referer, and same-origin GET requests may not include Origin. Setting the SPA to `no-referrer` can break session authentication. The API itself uses `no-referrer`. Production proxy headers must cover the separately served SPA without breaking Sanctum.
- Regression checks cover security headers on success/error responses, private route registration, role/membership revocation without re-login, reset email link generation and old/new frontend credential links.

## Remaining release gates

- Run the new tests and local dependency audits (`composer audit --locked`, `npm audit --omit=dev`); investigate findings before release. Dependency advisories change over time.
- Browser-test a newly issued invitation and password reset, including email addresses with `+`; test legacy links with disposable local accounts. Check actual response headers in browser developer tools.
- Production: enforce HTTPS, secure session cookies, explicit trusted hosts/proxies, `APP_DEBUG=false`, secret rotation procedures, restrictive CORS and correct Sanctum origins. Apply a tested SPA CSP, frame protection, HSTS after HTTPS validation, and no-store for sensitive HTML routes. Do not blindly trust forwarded headers.
- Configure access/error logging and monitoring to exclude credentials, cookies, authorization headers, request bodies and sensitive query strings (including legacy links, verification signatures and OAuth callback codes). Avoid debug mailers and debug tooling in production.
- Verify upload/body size limits, private storage permissions, backups/restore, retention and orphan cleanup; consider malware scanning for a commercial launch. Do not serve private attachments from the public web root.
- Run a real browser CSRF/session test and a complete multi-role workflow against a disposable environment. Laravel feature tests do not alone prove browser CSRF enforcement or production proxy configuration.
- Public tracking tokens are long-lived bearer credentials in the current MVP; a rotation/revocation and retention policy is a future commercial-readiness requirement. No public token lifetime change is introduced in this batch.
- Mobile token issuance, device revocation, secure storage and token expiry must be designed and reviewed before mobile release.
