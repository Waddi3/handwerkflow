# Web MVP workflow review (Phase 6.3)

## Automated API integration

`apps/api/tests/Feature/Workflows/ServiceLifecycleTest.php` follows one real chain of API responses rather than constructing operational records directly. It creates a company through the platform API, accepts the three role invitations, configures technician availability, submits a guest request, links customer/address records, assigns and schedules work, starts the job, uploads a PNG to a final report, submits and approves it, resolves and closes the request, and checks public tracking, notifications, dashboard counters and selected denial paths. The test clock advances past the appointment before final approval. Only user identities and an unrelated company are fixtures; mail and private storage are faked, and `actingAs` represents the authenticated actors.

Run against the existing guarded PostgreSQL test database:

```bash
cd apps/api
php artisan test --filter=ServiceLifecycleTest
```

This is an API integration test, not a browser E2E test. It does not exercise actual login cookies, live email delivery, frontend navigation, production storage or the deployed reverse proxy. Those checks must not be inferred from its result.

## Browser acceptance scenario (local development)

Use a disposable local company and synthetic records. Do not reset the development database or use real customer data. Use separate browser profiles or sign out between actors; multiple tabs in one profile share a session. Use the existing local email delivery/log setup, and do not share actual credential links or tokens in bug reports. Record pass/fail and a short description of any issue.

| Step | Actor | Action and expected result | Result |
| --- | --- | --- | --- |
| 1 | Platform admin | Create a new company and invite its first company admin. No workspace access is granted to the platform admin automatically. | Pending |
| 2 | Company admin | Open the new invitation in the browser, register/sign in as the intended verified identity and accept it. Invite a dispatcher and a technician; accept as each intended identity. Verify role-specific navigation. | Pending |
| 3 | Company admin | Configure the technician profile, Europe/Berlin timezone and working hours for a future appointment. | Pending |
| 4 | Guest | Open `/request/:companySlug`, submit a synthetic heating repair request and retain the private tracking link locally. Open it in a guest profile: initial status is new. | Pending |
| 5 | Dispatcher | Open the request from the notification or request list, review it, create/link the customer and service address, and accept it. Verify acceptance is unavailable before linking. | Pending |
| 6 | Dispatcher | Create a work order, assign the technician and schedule a future appointment within working hours. Enable customer sharing. Verify the calendar and the guest tracking appointment. | Pending |
| 7 | Technician | Sign in, open the assigned order/appointment, start work and create a final report with actual time, materials and a harmless test image. Submit the report. Verify the request has advanced to in progress. | Pending |
| 8 | Company admin | Open the submitted report from the dashboard or notification and download the image. A future/current appointment must block final approval. Cancel the future appointment with a reason if work was performed early (or wait until it has elapsed); then approve the report. The order becomes completed. | Pending |
| 9 | Dispatcher | Resolve and close the request. Verify the dashboard and request detail reflect the final state. | Pending |
| 10 | Guest | Reopen the original tracking link in a guest profile. Verify closed status and timeline; no private notes, technician identity or report attachments appear. | Pending |
| 11 | Unauthorized actor | Try a direct private resource URL while signed out, then as a different company member without access. Verify no private record or attachment is returned. | Pending |
| 12 | Local test account | Request a password reset; open the newly generated fragment link, reset the password, then sign in with the new password. Verify a used link cannot reset again. Check invitation and reset flows with an email containing `+` if available. | Pending |

For step 8, do not change the system clock or database to bypass scheduling rules. Cancelling an appointment that is no longer needed is a supported workflow. The automated test instead advances its isolated test clock. For browser security, inspect a private API response for `Cache-Control: no-store, private` and `X-Content-Type-Options: nosniff`; confirm login and authenticated requests work after a refresh. This is not a substitute for production security testing.

## Release gate

- API integration test passes locally and in CI.
- Browser scenario passes on the local application; any failure is recorded and fixed or explicitly deferred before release.
- Dependency audit results reviewed separately; no unreviewed security findings.
- Production mail, storage, proxy and HTTPS verification remain deployment tasks.
