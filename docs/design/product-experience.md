# HandwerkFlow — Product Experience Specification

## 1. Purpose

This document consolidates the approved page structures,
authentication experience, theme strategy, localization
requirements and accessibility guidelines.

HandwerkFlow follows a portfolio-first approach with
commercial-ready architecture.

Detailed visual decisions may evolve during implementation
without changing the approved architectural boundaries.

## 2. Authentication and Registration

The MVP supports:

- Email and password authentication.
- Email and password registration.
- Google authentication and registration.
- Email verification.
- Password recovery and reset.
- Secure external identity linking.
- Company invitations.
- Multiple company memberships.
- Multiple fixed roles per membership.

Laravel Socialite is the planned Google integration.
Laravel Sanctum remains responsible for application
authentication and SPA sessions.

Account registration does not automatically grant
company membership or administrative privileges.

Company creation remains restricted to platform administrators.

External identities must be associated with stable provider
identifiers. Matching email addresses alone must not grant
access to existing accounts.

Account linking requires secure identity verification.

This authentication specification supersedes earlier
design decisions that excluded public registration.

## 3. Company Onboarding

The platform administrator creates a company and invites
its initial company administrator.

Company administrators may invite additional users
and assign authorized company roles.

Invitation acceptance requires verification of the
intended email identity.

Invitations must support expiration, revocation,
single-use acceptance and controlled resending.

Existing users may accept additional company memberships.

Registered users without active memberships receive
a dedicated access state instead of workspace access.

Company onboarding must handle pending invitations
and failed email delivery safely.

## 4. Public and Authentication Pages

| Page                 | Route                    | Layout                              |
| -------------------- | ------------------------ | ----------------------------------- |
| Landing              | `/`                      | Asymmetric marketing layout         |
| Login                | `/login`                 | Split-screen authentication         |
| Registration         | `/register`              | Split-screen authentication         |
| Forgot password      | `/forgot-password`       | Focused form                        |
| Reset password       | `/reset-password`        | Focused form                        |
| Public request       | `/request/:companySlug`  | Form and supporting panel           |
| Request confirmation | Submission success state | Focused confirmation                |
| Request tracking     | `/track/:token`          | Timeline and contextual information |
| Privacy              | `/privacy`               | Readable document layout            |
| Legal notice         | `/imprint`               | Readable document layout            |

Login and registration provide both Google and
email-based authentication options.

The landing page includes login and registration actions,
product previews and the mobile application download area.

Product previews must not contain misleading customer
testimonials or unsupported marketing claims.

Invitation acceptance and email verification routes
will be finalized during backend development.

## 5. Public Service Requests

The public request form collects:

- Customer name.
- Email address.
- Optional telephone number.
- Street and house number.
- Postal code and city.
- Request subject.
- Request description.

Public attachment uploads are excluded from the MVP.

The submission process requires server-side validation,
rate limiting, tenant resolution and duplicate submission
protection.

Customers receive a request reference and a secure
tracking link.

A request reference does not grant tracking access.

Tracking exposes only customer-facing information,
public status events and explicitly shared appointments.

Tracking tokens must be securely generated, stored,
validated and protected from unintended disclosure.

Tracking responses must not be cached or indexed.

Token expiration, revocation and recovery behavior
will be finalized during backend development.

## 6. Platform Administration

Platform administration uses an independent application shell.

The main pages include:

- Platform dashboard.
- Companies list.
- Company creation.
- Company details.
- Company editing.
- Platform settings.
- Personal profile.

The dashboard displays company counts, company growth,
recent companies and available system health information.

Company creation includes an initial administrator invitation.

Company slugs remain stable after creation in the MVP.

Company suspension blocks company workspace access
and public request submission while preserving existing data.

Public tracking for suspended companies displays
a safe temporary-unavailability state.

Suspension must not affect unrelated company memberships.

Suspension actions require confirmation and a recorded reason.

Platform administrators do not receive automatic access
to internal company operational records.

Permanent company deletion is excluded from the MVP interface.

Data retention and deletion obligations must be addressed
before commercial operation.

## 7. Company Dashboards

### Management View

The management dashboard prioritizes:

- Work order trends.
- Incoming service requests.
- Overdue work orders.
- Technician workload.
- Reports awaiting review.
- Operational attention items.
- Recent activity.

### Operations View

The operations dashboard prioritizes:

- Today's appointments.
- New service requests.
- Unassigned work orders.
- Technician availability.
- Scheduling issues.
- Overdue work orders.
- Operational quick actions.

Dashboard statistics are calculated by dedicated
backend queries rather than loading complete datasets
into the frontend.

Metric definitions must be consistent with their
corresponding filtered record lists.

Technician workload represents scheduled time relative
to known available working time, not employee productivity.

Unavailable workload information must not be replaced
with misleading percentages.

Operations dashboard polling may initially use a
60-second interval while the page is visible.

WebSockets and customizable dashboard layouts
remain future extensions.

## 8. Operational Pages

| Area             | Primary experience                                |
| ---------------- | ------------------------------------------------- |
| Service requests | Filtered lists, forms, details and status history |
| Work orders      | Assignment, scheduling, execution and reporting   |
| Calendar         | Day, week, month and mobile agenda views          |
| Customers        | Contact details, addresses and related records    |
| Technicians      | Availability, working hours and assigned work     |
| Work reports     | Editing, submission, review and approval          |
| Attachments      | Authorized upload, viewing and downloading        |
| Notifications    | Relevant user-specific updates                    |
| User management  | Memberships, roles and invitations                |
| Settings         | Company and personal configuration                |

Management lists use server-side pagination,
filtering and sorting where appropriate.

Record detail pages prioritize primary information
with contextual supporting panels.

All workflow actions remain subject to backend
authorization and domain-level business rules.

Calendar drag-and-drop interactions require an
accessible form-based alternative.

## 9. Technician Field Experience

The technician experience follows a mobile-first approach.

Primary navigation:

- Heute.
- Aufträge.
- Termine.
- Mehr.

The interface prioritizes:

- Upcoming assigned work.
- Customer contact information.
- Navigation to the service location.
- Work status transitions.
- Photo and attachment uploads.
- Work report submission.
- Requested report revisions.

Controls must remain usable on small touchscreens.

Network failures should preserve unsaved input where
possible without exposing sensitive data.

Full offline synchronization remains outside the MVP.

Employee GPS tracking and productivity scoring
are excluded from the MVP.

## 10. Shared Interface States

All relevant pages must support:

- Loading.
- Empty results.
- No search results.
- Validation errors.
- Network errors.
- Access denied.
- Record not found.
- Session expiration.
- Service unavailable.
- Successful operations.
- Unsaved changes.

Loading and error states must not expose stale
information from another company.

## 11. Theme Strategy

Supported theme preferences:

- Light.
- Dark.
- System.

System is the default preference.

The web application stores the preference locally.

The theme is applied before the initial application
render to minimize incorrect-theme flashes.

System preference changes are detected automatically
when System mode is selected.

Semantic design tokens provide shared colors
across components, layouts and charts.

Mobile implementation will use React Native
appearance capabilities.

Account-level theme synchronization remains a
future extension.

## 12. Internationalization and Localization

| Requirement                | Decision      |
| -------------------------- | ------------- |
| Default language           | German        |
| Secondary language         | English       |
| German locale              | de-DE         |
| English locale             | en-GB         |
| Default business timezone  | Europe/Berlin |
| Database timestamp storage | UTC           |
| Currency                   | EUR           |

The web application will use i18next and react-i18next.

Translation resources are organized by language
and functional namespace.

The selected language is stored locally.

Application labels, validation messages, notifications
and email templates support both languages.

User-generated content is not automatically translated.

Dates, numbers and currency values use locale-aware
formatting.

Layouts should accommodate German text expansion
and future right-to-left language support.

## 13. Accessibility

The implementation targets WCAG 2.2 Level AA.

Requirements include:

- Semantic HTML.
- Keyboard navigation.
- Visible focus indicators.
- Accessible form labels and errors.
- Appropriate color contrast.
- Status indicators that do not rely on color alone.
- Accessible dialogs and focus management.
- Reduced-motion preferences.
- Text alternatives for charts.
- Non-drag alternatives for drag-and-drop actions.
- Responsive layouts and browser zoom support.
- Reflow at narrow equivalent viewport widths.
- Primary mobile touch targets of at least 48 CSS pixels.

Accessibility must be verified during implementation.

Design documentation alone does not establish
WCAG conformance.

## 14. Implementation Strategy

Phase 3 defines low-fidelity page structures
and product experience requirements.

Phase 4 implements and verifies backend behavior.

Phase 5 implements the visual interface using
the approved brand and design foundations.

High-fidelity visual refinement occurs during
frontend implementation.

New dependencies are introduced only when
required by implemented functionality.

Future commercial features must not introduce
unnecessary MVP complexity.

## 15. Related Documentation

- [Product Design Principles](product-design-principles.md)
- [Brand Guidelines](brand-guidelines.md)
- [Brand Assets](brand-assets.md)
- [Color System](color-system.md)
- [Color Accessibility](color-accessibility.md)
- [Design Foundations](design-foundations.md)
- [Responsive Design](responsive-design.md)
- [Application Layout](application-layout.md)
- [Role-Based UX](role-based-ux.md)
- [Commercial Extensibility](../architecture/commercial-extensibility.md)

## 16. Implementation Status

The product experience requirements are approved.

Application functionality, security controls,
accessibility and responsive behavior remain
subject to implementation and testing.
