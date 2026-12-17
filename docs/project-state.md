# HandwerkFlow — Project State

## Roadmap

1. Product Planning — Complete
2. Architecture & Foundation — Complete
3. Product Design & UX — Complete
4. Backend Development — In progress
5. Frontend Development — In progress
6. Testing & Security — Ongoing
7. Development Environment & Documentation — Partial
8. Deployment & Demo — Pending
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
- Web release readiness batch: route-level code splitting, router loading/recovery states, bilingual landing and 404 pages, compact mobile navigation, and a centralized Coming Soon download entry implemented; local quality checks and manual validation pending.
- Responsive hardening: localized card layouts for all current management tables and report-entry tables, container-width calendar reflow, detail panels and filters; local browser validation pending.
- Next: Validate responsive hardening before merging web release readiness; then complete company and personal settings and remaining release requirements.
- Current branch: feat/web-release-readiness.

## Permanent Requirements

- Commercial-ready multi-tenant SaaS.
- German and English languages.
- Responsive design and light/dark/system themes.
- Responsive release gate: verify at 320, 390, 768, 1024 and desktop widths; desktop browser zoom 125%, 150% and 200%; English/German and light/dark/system themes. Verify all list and detail tables, calendar, filters, forms, navigation, and long real-world text. No letter-by-letter column wrapping, clipped controls, page-level horizontal overflow, or hidden data/actions. Component layout must respond to its available width, not only the viewport.
- Independent mobile application.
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
