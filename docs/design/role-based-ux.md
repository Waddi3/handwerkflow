# HandwerkFlow — Role-Based User Experience

## 1. Objectives

HandwerkFlow must provide role-specific user
experiences while maintaining a consistent
visual identity and shared application architecture.

The authorization architecture must support:

- Platform-level administration.
- Company-level administration.
- Operational dispatching.
- Field technician workflows.
- Public customer interactions.
- Multiple company memberships.
- Multiple fixed roles per membership.
- Resource-level authorization.
- Tenant isolation.
- Future permission system extensibility.

User interfaces must prioritize relevant
information and actions for each role.

## 2. Product Actors

| Actor         | German                    | Scope                       |
| ------------- | ------------------------- | --------------------------- |
| Super Admin   | Plattformadministrator    | Platform                    |
| Company Admin | Unternehmensadministrator | Company                     |
| Dispatcher    | Disponent                 | Company operations          |
| Technician    | Techniker                 | Assigned work               |
| Customer      | Kunde                     | Own public service requests |

The customer is a product actor and does not
require an authenticated account in the MVP.

Platform administrators are authorized separately
from company membership roles.

## 3. Super Admin

### Responsibilities

- Create companies.
- Maintain platform-managed company information.
- Assign initial company administrators.
- Activate and suspend companies.
- Monitor platform health.
- Manage platform settings.
- Access platform-level statistics.

### Access Boundaries

Platform administrators must not automatically
receive access to internal company operations.

Restricted resources include:

- Customer records.
- Service request details.
- Work orders.
- Technician reports.
- Operational attachments.
- Internal company notes.

Future support access must be explicitly
authorized, limited and auditable.

### Navigation

- Übersicht
- Unternehmen
- Einstellungen

### Dashboard

The platform dashboard should display:

- Total companies.
- Active companies.
- Suspended companies.
- Active users.
- Company registrations.
- Recently created companies.
- Platform health.

Platform metrics must not expose unnecessary
tenant-specific operational information.

### Default Route

/platform

## 4. Company Admin

### Responsibilities

- Manage company information.
- Manage company settings.
- Manage company memberships.
- Manage company role assignments.
- Manage technician profiles.
- Manage customer records.
- Manage service requests.
- Manage work orders.
- Manage appointments.
- Review work reports.
- Resolve and close service requests.
- Monitor company performance.

### Access Boundaries

Company administrators must not:

- Access unauthorized companies.
- Grant platform administrator privileges.
- Modify memberships belonging to other companies.
- Disable another user's global account.
- Remove the last active company administrator.
- Bypass operational business rules.

Company administrators do not automatically
receive technician execution permissions.

### Navigation

- Übersicht
- Serviceanfragen
- Arbeitsaufträge
- Kalender
- Kunden
- Techniker
- Arbeitsberichte
- Benutzerverwaltung
- Einstellungen
- App herunterladen

### Dashboard

The company dashboard should prioritize:

- Work order overview.
- Open service requests.
- Active technicians.
- Technician workload.
- Pending work report reviews.
- Overdue work orders.
- Records requiring attention.
- Recent operational activity.
- Relevant quick actions.

Financial indicators must not be introduced
without reliable supporting financial data.

### Default Route

/app

## 5. Dispatcher

### Responsibilities

- Review incoming service requests.
- Accept or reject service requests.
- Create and update work orders.
- Assign and reassign technicians.
- Schedule and reschedule appointments.
- Maintain operational customer information.
- Monitor work progress.
- Review work reports.
- Resolve and close service requests.

### Access Boundaries

Dispatchers must not:

- Manage company role assignments.
- Change company administration settings.
- Suspend companies.
- Access unauthorized tenant resources.
- Bypass scheduling constraints.
- Bypass required completion conditions.

### Navigation

- Übersicht
- Serviceanfragen
- Arbeitsaufträge
- Kalender
- Kunden
- Techniker
- Arbeitsberichte

### Dashboard

The dispatcher dashboard should prioritize:

- New service requests.
- Unassigned work orders.
- Today's appointments.
- Scheduling problems.
- Overdue work orders.
- Technician availability.
- Pending report reviews.
- Operational actions requiring attention.

The dispatcher dashboard should emphasize
immediate operational decisions rather than
general business statistics.

### Default Route

/app

## 6. Technician

### Responsibilities

- View assigned work orders.
- View personal appointments.
- Access relevant customer contact information.
- Access assigned job locations.
- Start assigned work.
- Pause work with a reason.
- Resume work.
- Document completed activities.
- Upload relevant photos and attachments.
- Create and submit work reports.
- Complete assigned work orders.

### Access Boundaries

Technicians must not:

- Access unassigned work orders.
- Access unrelated customer records.
- Assign themselves to unauthorized work orders.
- Reassign other technicians.
- Manage company memberships.
- Modify company settings.
- Approve reports using technician permissions.
- Close service requests.

Customer information must be limited to
what is necessary for the assigned work.

### Navigation

Desktop:

- Heute
- Meine Aufträge
- Meine Termine
- Benachrichtigungen
- Mein Profil

Mobile bottom navigation:

| German   | English  | Icon          |
| -------- | -------- | ------------- |
| Heute    | Today    | House         |
| Aufträge | My Jobs  | ClipboardList |
| Termine  | Schedule | CalendarDays  |
| Mehr     | More     | Menu          |

### Dashboard

The technician dashboard should prioritize:

- Today's assigned work.
- The next appointment.
- Completed and remaining daily jobs.
- Current work status.
- Customer contact information.
- Job location.
- Relevant primary actions.
- Pending report revisions.

### Default Route

/app/my-jobs

### Field Work Principles

Field interfaces should:

- Minimize unnecessary navigation.
- Minimize unnecessary typing.
- Provide accessible touch targets.
- Support mobile camera and file uploads.
- Provide clear connection failure feedback.
- Preserve unsent form input where practical.
- Provide external navigation access.

Full offline synchronization is outside
the initial MVP scope.

## 7. Customer

### Responsibilities and Capabilities

Customers should be able to:

- Submit public service requests.
- Receive secure tracking links.
- View customer-facing request information.
- Track request progress.
- View appointments approved for sharing.
- Access relevant company contact information.

### Access Boundaries

Customers must not access:

- Internal operational notes.
- Internal technician reports.
- Internal attachments.
- Other customers' requests.
- Company administration interfaces.
- Internal status management actions.

### Public Routes

| Route                 | Responsibility         |
| --------------------- | ---------------------- |
| /request/:companySlug | Submit service request |
| /track#token=...         | Track service request  |

Public customer operations must use
dedicated endpoints and response resources.

Customer access must not be implemented
as unrestricted access to internal records.

### Customer-Facing Status Mapping

| Internal Status | German Customer Status |
| --------------- | ---------------------- |
| new             | Anfrage erhalten       |
| under_review    | Anfrage wird geprüft   |
| accepted        | Anfrage bestätigt      |
| in_progress     | In Bearbeitung         |
| on_hold         | Vorübergehend pausiert |
| resolved        | Arbeiten abgeschlossen |
| closed          | Abgeschlossen          |
| rejected        | Anfrage abgelehnt      |
| cancelled       | Storniert              |

Appointments are independent resources
and must not be represented as additional
service request statuses.

A customer-facing timeline must reflect
actual recorded events.

Internal reasons and notes must not be
exposed automatically.

## 8. Authorization Architecture

Authorization must distinguish between:

1. Authentication.
2. Tenant isolation.
3. Role and permission authorization.
4. Resource-level authorization.
5. Business rule validation.

All applicable checks must succeed
before an operation is permitted.

Frontend visibility is not an
authorization boundary.

The backend remains authoritative.

### Security Principles

- Least privilege.
- Deny by default.
- Tenant isolation.
- Resource-level authorization.
- Separation of responsibilities.
- Explicit authorization.
- Secure handling of revoked access.

## 9. Permission Naming

Permissions should use stable English identifiers.

Naming convention:

resource.action

Examples:

- service_requests.accept
- work_orders.assign
- work_orders.complete
- appointments.reschedule
- work_reports.approve

Nested resource namespaces may be used
where necessary.

Permission identifiers must remain
independent of interface localization.

## 10. Permission Matrix

### Legend

- A: Allowed within the authorized scope.
- R: Allowed with additional restrictions.
- D: Denied.

Role abbreviations:

- SA: Super Admin.
- CA: Company Admin.
- DP: Dispatcher.
- TE: Technician.
- CU: Customer.

All company permissions require an active,
authorized company membership.

Customer capabilities represent public
endpoint access rules rather than
company membership permissions.

### 10.1 Platform Permissions

| Permission                     | SA  | CA  | DP  | TE  | CU  |
| ------------------------------ | --- | --- | --- | --- | --- |
| platform.dashboard.view        | A   | D   | D   | D   | D   |
| companies.view                 | A   | D   | D   | D   | D   |
| companies.create               | A   | D   | D   | D   | D   |
| companies.update               | A   | D   | D   | D   | D   |
| companies.suspend              | A   | D   | D   | D   | D   |
| companies.activate             | A   | D   | D   | D   | D   |
| companies.assign_initial_admin | A   | D   | D   | D   | D   |
| platform.settings.manage       | A   | D   | D   | D   | D   |

### 10.2 Company and Membership Permissions

| Permission               | SA  | CA  | DP  | TE  | CU  |
| ------------------------ | --- | --- | --- | --- | --- |
| company.profile.view     | D   | A   | R   | R   | D   |
| company.profile.update   | D   | A   | D   | D   | D   |
| company.settings.manage  | D   | A   | D   | D   | D   |
| memberships.view         | D   | A   | D   | D   | D   |
| memberships.create       | D   | A   | D   | D   | D   |
| memberships.update_roles | D   | R   | D   | D   | D   |
| memberships.deactivate   | D   | R   | D   | D   | D   |
| memberships.reactivate   | D   | R   | D   | D   | D   |
| profile.view_own         | A   | A   | A   | A   | D   |
| profile.update_own       | A   | A   | A   | A   | D   |

Membership changes must not affect
unrelated company memberships.

The last active company administrator
must remain protected against removal.

### 10.3 Customer Permissions

| Permission        | SA  | CA  | DP  | TE  | CU  |
| ----------------- | --- | --- | --- | --- | --- |
| customers.list    | D   | A   | A   | D   | D   |
| customers.view    | D   | A   | A   | R   | D   |
| customers.create  | D   | A   | A   | D   | D   |
| customers.update  | D   | A   | A   | D   | D   |
| customers.archive | D   | A   | D   | D   | D   |
| customers.restore | D   | A   | D   | D   | D   |

Technician access must be restricted
to relevant assigned work.

### 10.4 Technician Permissions

| Permission                    | SA  | CA  | DP  | TE  | CU  |
| ----------------------------- | --- | --- | --- | --- | --- |
| technicians.list              | D   | A   | A   | D   | D   |
| technicians.view              | D   | A   | R   | R   | D   |
| technicians.create            | D   | A   | D   | D   | D   |
| technicians.update            | D   | A   | D   | D   | D   |
| technicians.deactivate        | D   | R   | D   | D   | D   |
| technicians.view_availability | D   | A   | A   | R   | D   |

Technician deactivation must account
for existing assignments and appointments.

### 10.5 Service Request Permissions

| Permission               | SA  | CA  | DP  | TE  | CU  |
| ------------------------ | --- | --- | --- | --- | --- |
| service_requests.list    | D   | A   | A   | D   | D   |
| service_requests.view    | D   | A   | A   | R   | R   |
| service_requests.create  | D   | A   | A   | D   | R   |
| service_requests.update  | D   | R   | R   | D   | D   |
| service_requests.review  | D   | R   | R   | D   | D   |
| service_requests.accept  | D   | R   | R   | D   | D   |
| service_requests.reject  | D   | R   | R   | D   | D   |
| service_requests.hold    | D   | R   | R   | D   | D   |
| service_requests.resume  | D   | R   | R   | D   | D   |
| service_requests.resolve | D   | R   | R   | D   | D   |
| service_requests.close   | D   | R   | R   | D   | D   |
| service_requests.cancel  | D   | R   | R   | D   | D   |

Customer access must use public endpoints.

Technician access must expose only
information required for assigned work.

### 10.6 Work Order Permissions

| Permission           | SA  | CA  | DP  | TE  | CU  |
| -------------------- | --- | --- | --- | --- | --- |
| work_orders.list     | D   | A   | A   | R   | D   |
| work_orders.view     | D   | A   | A   | R   | D   |
| work_orders.create   | D   | R   | R   | D   | D   |
| work_orders.update   | D   | R   | R   | D   | D   |
| work_orders.assign   | D   | R   | R   | D   | D   |
| work_orders.reassign | D   | R   | R   | D   | D   |
| work_orders.start    | D   | D   | D   | R   | D   |
| work_orders.hold     | D   | R   | R   | R   | D   |
| work_orders.resume   | D   | R   | R   | R   | D   |
| work_orders.complete | D   | D   | D   | R   | D   |
| work_orders.cancel   | D   | R   | R   | D   | D   |

Starting and completing field work
requires technician execution permissions
and an authorized assignment.

Administrative permissions must not
automatically bypass execution requirements.

### 10.7 Appointment Permissions

| Permission              | SA  | CA  | DP  | TE  | CU  |
| ----------------------- | --- | --- | --- | --- | --- |
| appointments.list       | D   | A   | A   | R   | D   |
| appointments.view       | D   | A   | A   | R   | R   |
| appointments.create     | D   | R   | R   | D   | D   |
| appointments.reschedule | D   | R   | R   | D   | D   |
| appointments.cancel     | D   | R   | R   | D   | D   |

Scheduling operations must enforce
appointment conflict constraints.

### 10.8 Work Report Permissions

| Permission                    | SA  | CA  | DP  | TE  | CU  |
| ----------------------------- | --- | --- | --- | --- | --- |
| work_reports.list             | D   | A   | A   | R   | D   |
| work_reports.view             | D   | A   | A   | R   | D   |
| work_reports.create           | D   | D   | D   | R   | D   |
| work_reports.update           | D   | D   | D   | R   | D   |
| work_reports.submit           | D   | D   | D   | R   | D   |
| work_reports.review           | D   | R   | R   | D   | D   |
| work_reports.approve          | D   | R   | R   | D   | D   |
| work_reports.request_revision | D   | R   | R   | D   | D   |

Administrative review must not permit
direct modification of technician reports.

### 10.9 Attachment Permissions

| Permission           | SA  | CA  | DP  | TE  | CU  |
| -------------------- | --- | --- | --- | --- | --- |
| attachments.view     | D   | R   | R   | R   | D   |
| attachments.upload   | D   | R   | R   | R   | D   |
| attachments.download | D   | R   | R   | R   | D   |
| attachments.delete   | D   | R   | R   | R   | D   |

Attachment authorization must consider:

- Tenant ownership.
- Parent resource authorization.
- Attachment ownership where relevant.
- Current workflow state.
- Record retention requirements.

Operational attachments must use
private storage.

### 10.10 Dashboard and Notification Permissions

| Permission                       | SA  | CA  | DP  | TE  | CU  |
| -------------------------------- | --- | --- | --- | --- | --- |
| dashboard.company.view           | D   | A   | D   | D   | D   |
| dashboard.operations.view        | D   | A   | A   | D   | D   |
| dashboard.personal.view          | D   | D   | D   | A   | D   |
| notifications.list_own           | A   | A   | A   | A   | D   |
| notifications.mark_as_read       | R   | R   | R   | R   | D   |
| notifications.manage_preferences | A   | A   | A   | A   | D   |

Platform dashboard access is defined
in the platform permission group.

## 11. Multi-Role Membership Architecture

### 11.1 Decision

The MVP supports multiple fixed company
roles within a single company membership.

This replaces the previous single-role
membership proposal.

The supported company roles remain:

- company_admin
- dispatcher
- technician

Platform administrator privileges remain
separate from company membership roles.

Dynamic custom roles are outside
the initial MVP scope.

### 11.2 Business Motivation

Small trade businesses may have employees
who perform multiple responsibilities.

A company owner may manage the company
and also perform field work.

A dispatcher may also work as a technician.

The authorization architecture must support
these workflows without granting unrestricted
administrative execution privileges.

### 11.3 Proposed Data Model

users
    |
    v
company_memberships
    |
    v
company_membership_roles

Proposed company_memberships attributes:

- id
- company_id
- user_id
- status
- created_at
- updated_at

Proposed company_membership_roles attributes:

- company_membership_id
- role

Required constraints:

- Unique company and user membership.
- Unique role within each membership.
- Valid membership references.
- Supported company role values only.
- At least one role for active memberships.

Role changes and membership changes
must be performed consistently.

Concurrent role changes must not allow
removal of the last active company administrator.

Final database constraints and transaction
strategies will be defined during backend design.

### 11.4 Example

| User   | Company   | Roles                     |
| ------ | --------- | ------------------------- |
| Max    | Company A | Company Admin, Technician |
| Thomas | Company A | Technician                |
| Sarah  | Company A | Dispatcher                |
| Max    | Company B | Dispatcher                |

Roles must always be resolved within
the relevant company membership.

Roles from different companies must
never be combined.

### 11.5 Effective Permissions

Effective company permissions are
the union of permissions granted
by the membership's assigned roles.

The permission matrix defines grants
for individual roles.

A denied entry means that the individual
role does not grant the permission.

It does not override a permission
granted by another assigned role.

Explicit security restrictions and
business rules remain mandatory.

Permission resolution must not bypass:

- Tenant isolation.
- Resource ownership.
- Technician assignment requirements.
- Membership status.
- Company status.
- Valid workflow transitions.
- Report completion requirements.

## 12. Workspace Views

### 12.1 Available Views

| View       | German      | Required Capability    |
| ---------- | ----------- | ---------------------- |
| Management | Verwaltung  | Company administration |
| Operations | Disposition | Operational management |
| Field Work | Außendienst | Technician execution   |

Workspace views adapt:

- Dashboard content.
- Navigation structure.
- Primary actions.
- Page presentation.
- Default landing pages.

### 12.2 Security Boundary

A workspace view is a presentation preference.

Changing the active view must not
grant or revoke backend permissions.

Only authorized workspace views
may be presented to the user.

### 12.3 View Persistence

The last authorized workspace view
may be persisted locally.

Preferences must be scoped to the
relevant user and company.

Persisted preferences must be validated
against current permissions before use.

If a saved view becomes unauthorized,
the application must select an available
authorized fallback view.

### 12.4 Multiple Role Example

A company owner with company_admin
and technician roles may switch between:

- Verwaltung
- Disposition
- Außendienst

The management and operations views
are available through administrative
and operational permissions.

The field work view requires
technician execution permissions.

## 13. Operational Workflows

### 13.1 Company Onboarding

1. Platform administrator creates a company.
2. Initial company administrator is assigned.
3. Company access is activated.
4. Company administrator configures the company.
5. Company memberships are created.
6. Relevant company roles are assigned.
7. Technician profiles are configured.
8. Company operations become available.

### 13.2 Service Request Workflow

1. Customer or authorized employee creates a request.
2. Dispatcher or administrator reviews the request.
3. Request is accepted or rejected.
4. Required work orders are created.
5. Technicians are assigned.
6. Appointments are scheduled.
7. Technicians execute assigned work.
8. Required work reports are submitted.
9. Reports are reviewed.
10. Request resolution requirements are validated.
11. Request is resolved.
12. Request is closed.

A service request may contain
multiple work orders.

Closing a request must consider
all relevant work orders and reports.

### 13.3 Technician Workflow

1. Open assigned work order.
2. Review job information.
3. Access customer contact and location.
4. Start work.
5. Perform work.
6. Record notes and attachments.
7. Create work report.
8. Submit work report.
9. Complete work order when permitted.
10. Respond to requested report revisions.

### 13.4 Hold and Resume

Hold operations must record:

- Reason.
- Actor.
- Timestamp.
- Optional expected resume date.

Resume operations must validate
the appropriate previous workflow state.

Hold and resume actions must not
bypass status transition rules.

## 14. Work Report Lifecycle

### 14.1 Planned Statuses

- draft
- submitted
- revision_requested
- approved

### 14.2 Planned Transitions

| From               | To                 | Responsible Actor     |
| ------------------ | ------------------ | --------------------- |
| draft              | submitted          | Authorized technician |
| submitted          | revision_requested | Authorized reviewer   |
| revision_requested | draft              | Authorized technician |
| submitted          | approved           | Authorized reviewer   |

Approved reports must not be
directly editable.

Future correction workflows must
preserve appropriate report history.

### 14.3 Completion and Closure

A work order may be completed
after its required report has been
submitted and other completion
conditions have been satisfied.

A submitted report is not necessarily
an approved report.

Administrative report review remains
a separate operation.

Service request closure requires
all applicable work and report
approval conditions to be satisfied.

A requested report revision must
remain visible as outstanding work.

Final state transition rules will
be specified during backend design.

## 15. Explicit Self-Approval

### 15.1 Small Business Support

Small trade businesses may have
a company owner who also performs
field work.

The MVP permits explicit self-approval
for users holding both company_admin
and technician roles in the same company.

### 15.2 Requirements

Self-approval requires:

- Active company membership.
- Company administrator role.
- Technician role.
- Authorized report ownership.
- Required report approval permission.
- Valid submitted report status.
- Explicit approval action.

Self-approval must not occur automatically
when a work order is completed.

The review record must identify:

- Reviewing user.
- Review timestamp.
- Self-approval status.

A technician without the company
administrator role must not approve
their own report.

A dispatcher who also holds the
technician role must not approve
their own report unless the membership
also grants the company administrator role.

### 15.3 Future Extension

Future commercial versions may support
company-level review policies requiring
independent approval.

Such policies are not implemented
as speculative configuration in the MVP.

## 16. Backend Authorization Strategy

The MVP uses:

- Fixed company roles.
- Centralized permission definitions.
- Role-to-permission mappings.
- Laravel Policies.
- Tenant-aware resource authorization.
- Domain-level business rule validation.

PHP enums may represent supported
roles and permission identifiers.

Permission resolution should remain
centralized.

Scattered hardcoded role checks
should be avoided.

Dynamic database-driven custom roles
and third-party permission packages
are not required for the initial MVP.

The final implementation structure
will be determined during backend development.

## 17. Frontend Authorization Strategy

The backend provides the authenticated
user's effective company permissions.

The frontend uses these permissions
for navigation and action visibility.

The session representation should support:

- Authenticated user information.
- Active company information.
- Assigned company roles.
- Effective company permissions.
- Available workspace views.

The roles field must support
multiple assigned roles.

Resource-specific available actions
may be provided by the API where useful.

The frontend must not independently
duplicate the complete role-to-permission matrix.

All protected operations must remain
authorized by the backend.

## 18. Authorization Testing Strategy

Required authorization scenarios include:

- Company administrator accesses own company.
- Company administrator accesses unauthorized company.
- Dispatcher attempts to change membership roles.
- Technician accesses assigned work order.
- Technician accesses unassigned work order.
- Technician accesses unrelated customer information.
- Technician completes work without required report.
- Customer attempts unauthorized request tracking.
- Super Admin accesses internal operational records.
- Revoked membership attempts company access.
- Suspended company attempts operational access.
- Unauthorized attachment access.
- Removal of the last active company administrator.
- Concurrent administrator role removal attempts.
- Invalid status transitions.
- Duplicate company memberships.
- Duplicate membership role assignments.
- Multiple roles within one membership.
- Role isolation between different companies.
- Administrative user attempts unassigned field work.
- Authorized administrator and technician self-approval.
- Unauthorized technician self-approval.
- Unauthorized dispatcher and technician self-approval.
- Access after removal of a required role.
- Restoration of an unauthorized saved workspace view.
- Service request closure with outstanding report revisions.

Tests must cover both allowed
and denied operations.

Database constraints, authorization policies
and domain rules must be verified independently.

## 19. Commercial Extensibility

The authorization architecture should
allow future introduction of:

- Custom roles.
- Configurable permissions.
- Independent report approval policies.
- Temporary support access.
- Extended customer accounts.
- Customer portal permissions.
- Commercial audit logs.
- Subscription entitlements.

Subscription entitlements and user
authorization are separate concerns.

Future functionality must not require
bypassing tenant isolation or existing
resource authorization rules.

No speculative modules or dependencies
should be introduced for these features.

## 20. Implementation Status

Approved:

- Product actors.
- Role responsibilities.
- Access boundaries.
- Permission matrix.
- Role-specific dashboards.
- Technician navigation.
- Public customer experience.
- Multi-role company memberships.
- Workspace views.
- Explicit self-approval.
- Work report lifecycle proposal.
- Centralized authorization strategy.

Pending:

- Final database schema.
- Database migrations.
- Permission enums.
- Permission resolution implementation.
- Laravel Policies.
- Authorization middleware.
- API resources.
- Frontend route guards.
- Workspace view implementation.
- Dashboard implementation.
- Workflow transition implementation.
- Automated authorization tests.
- Manual user experience testing.

This document defines approved design
requirements and proposed implementation
strategies.

It does not represent implemented
or verified application functionality.

## 21. Guiding Principle

The right information.
The right actions.
For the right user.
Within the right company.
