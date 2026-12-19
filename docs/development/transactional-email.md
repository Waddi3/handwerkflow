# Transactional email

Phase 6.5 adds shared HTML and plain-text views for account verification,
password reset and company invitations. The HTML uses the existing brand symbol
(exported to a 120px PNG from `apps/web/src/assets/brand/brand-symbol.svg`),
embedded as a CID attachment, plus a text wordmark that remains readable when
images are blocked. No external image URL or tracking pixel is used.

## Language and security

- German is the default for accounts without a stored preference and for unknown
  invitation recipients. Existing recipients use their own stored `de` or `en`
  preference, not the sender's language. Registration does not yet transmit the
  browser language; selecting English before registering does not change the
  default email language.
- Copy lives in `apps/api/lang/{de,en}/transactional-mail.php`. Shared rendering
  lives in `App\Shared\Mail\TransactionalMail` and `resources/views/mail/`.
- Verification continues to use the existing signed API URL (60 minutes).
  Reset continues to use a fragment-based credential URL and the configured
  broker expiry. Invitation URLs, seven-day expiry, token rotation and
  single-use acceptance remain unchanged.
- HTML escapes dynamic data and URLs; the plain-text part intentionally emits
  the literal URL rather than HTML entities. Do not reuse that view as HTML.
- SMTP settings, notification classes, mail dispatch and failure handling are
  unchanged. No new dependency or database migration is required.
- Local SMTP and cross-device verification were manually validated before this
  batch. Recheck all three email types after installing the new templates.
  Real mail-client rendering (including dark mode) and production HTTPS remain
  deployment acceptance checks; local HTTP is not a production configuration.

## Targeted checks

From `apps/api` with the project environment activated:

```sh
vendor/bin/pint --dirty
php artisan test --compact tests/Feature/Mail/TransactionalMailTest.php tests/Feature/Auth/AccountRecoveryTest.php tests/Feature/Companies/CompanyOnboardingTest.php
```

The mail rendering tests use the in-memory array mailer, not real SMTP. They
check both languages, HTML/plain-text content, embedded branding and preserved
credential URLs. Existing onboarding tests also verify the recipient language
selection. Before merge, run the full backend/frontend quality gates.

For real SMTP acceptance, use disposable test accounts: register and verify,
request a reset and set a new password, and issue and accept an invitation.
Inspect the actual emails on desktop and mobile, including the fallback link.
Repeat with an existing account whose preferred language is English. Do not
share real links, credentials or SMTP configuration in screenshots or logs.


## Local acceptance results

- Gmail SMTP integration and branded verification email delivery succeeded.
- Opening the signed verification URL directly on the development laptop
  successfully verified the account.
- Same-network cross-device verification succeeded in an earlier LAN test.
- Verification from a different network is not supported by the current
  loopback development URLs.
- Outlook and Hotmail verification emails were not received during manual
  testing. Plain-text SMTP messages, including a simple local URL, arrived.
  The default Laravel verification notification also failed to arrive.
  The exact delivery failure cause remains unconfirmed.
- Full desktop/mobile email rendering acceptance remains pending.

## Deployment acceptance

- Configure a public HTTPS application URL.
- Configure a production transactional email provider and authenticated
  sending domain with SPF, DKIM and DMARC.
- Retest delivery to Gmail, Outlook and Hotmail.
- Retest verification, password recovery and invitations across networks.
- Add a branded verification success page instead of the raw JSON response.
- Complete German and English email rendering checks on desktop and mobile,
  including dark mode.
- Preserve signed URL validation, expiration and existing token security.
