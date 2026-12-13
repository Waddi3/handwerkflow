# HandwerkFlow — Application Layout and Navigation

## 1. Objectives

The application layout must provide a consistent,
accessible and maintainable workspace while
supporting different user roles and workflows.

The architecture must support:

- Reusable application layouts.
- Role-based navigation.
- Multi-tenant workspaces.
- Responsive page structures.
- Internationalization.
- Light and dark themes.
- Accessible navigation.
- Future commercial extensibility.
- Future mobile application integration.

Shared components should provide consistency
without forcing identical page layouts.

## 2. Application Layouts

| Layout          | Responsibility                       |
| --------------- | ------------------------------------ |
| PlatformLayout  | Platform administration              |
| WorkspaceLayout | Company operations                   |
| AuthLayout      | Authentication workflows             |
| PublicLayout    | Public website and customer requests |

A dedicated CustomerPortalLayout may be
introduced during future customer portal development.

Platform administration must remain separate
from company-specific operational workflows.

## 3. Application Shell

The authenticated workspace should include:

- Brand identity.
- Sidebar navigation.
- Active company context.
- Application header.
- Breadcrumb navigation.
- Main content area.
- Notification access.
- User account menu.
- Language selection.
- Theme selection.

The application shell must remain consistent
across authenticated workspace pages.

Individual pages must control their own
content hierarchy and internal layout.

## 4. Sidebar Navigation

### 4.1 Navigation Groups

| German             | English         | Modules                                 |
| ------------------ | --------------- | --------------------------------------- |
| Übersicht          | Overview        | Dashboard                               |
| Auftragsmanagement | Work Management | Service Requests, Work Orders, Calendar |
| Stammdaten         | Master Data     | Customers, Technicians                  |
| Dokumentation      | Documentation   | Work Reports                            |
| Verwaltung         | Administration  | User Management, Settings               |

Navigation groups and items must be
filtered according to user permissions.

Empty navigation groups should not be displayed.

### 4.2 Sidebar Dimensions

| State     | Reference Width |
| --------- | --------------- |
| Expanded  | 256px           |
| Collapsed | 72px            |

Sidebar dimensions must remain configurable.

### 4.3 Sidebar Behavior

- Expanded or collapsed on desktop.
- Adaptive presentation on tablets.
- Navigation drawer on mobile.
- Clear active navigation indicators.
- Accessible keyboard interactions.
- Locally persisted desktop preferences.
- Independently scrollable navigation when necessary.

Collapsed navigation must preserve
accessible names for all navigation items.

Mobile navigation must close appropriately
after navigation and restore focus when dismissed.

### 4.4 Mobile Application Download

The sidebar footer should provide access
to the future mobile application.

German:

- App herunterladen
- Bald verfügbar

English:

- Download App
- Coming soon

Download availability must be controlled
through centralized configuration.

The application must not display invalid
or unavailable download destinations.

## 5. Application Header

The application header should include:

| Element           | Responsibility              |
| ----------------- | --------------------------- |
| Sidebar toggle    | Navigation visibility       |
| Breadcrumbs       | Current page context        |
| Language switcher | Language preference         |
| Theme switcher    | Appearance preference       |
| Notifications     | Notification access         |
| User menu         | Profile and session actions |

The reference header height is 64px.

Header content must adapt to available space
and accommodate text expansion.

On smaller screens, secondary controls
may move into accessible menus.

## 6. Company Switcher

The company switcher should appear
near the top of the workspace sidebar.

Users with multiple active memberships
must be able to switch between companies.

Users with one active membership may
see the company name without a switch action.

The company switcher must not expose
companies outside the user's memberships.

Changing the active company is a security-sensitive
context change, not merely a visual preference.

## 7. Routing Strategy

Application routes use stable English paths.

Visible navigation labels, page titles and
breadcrumbs must use localization resources.

Changing the interface language must not
invalidate existing application URLs.

### 7.1 Public Routes

| Route                 | Page                    |
| --------------------- | ----------------------- |
| /                     | Landing page            |
| /login                | Login                   |
| /forgot-password      | Forgot password         |
| /reset-password       | Reset password          |
| /request/:companySlug | Public service request  |
| /track/:token         | Secure request tracking |
| /privacy              | Privacy policy          |
| /imprint              | Legal notice            |

Public service requests must be associated
with a valid company.

Tracking links must use secure,
non-guessable tokens.

Sensitive tracking tokens must not be
included in analytics or application logs.

Appropriate referrer and caching policies
must be defined during implementation.

### 7.2 Platform Routes

| Route                               | Page                  |
| ----------------------------------- | --------------------- |
| /platform                           | Platform dashboard    |
| /platform/companies                 | Companies             |
| /platform/companies/new             | Create company        |
| /platform/companies/:companyId      | Company details       |
| /platform/companies/:companyId/edit | Edit company          |
| /platform/settings                  | Platform settings     |
| /platform/profile                   | Administrator profile |

Platform routes are restricted to
authorized platform administrators.

### 7.3 Workspace Routes

| Route                            | Page                   |
| -------------------------------- | ---------------------- |
| /app                             | Dashboard              |
| /app/service-requests            | Service requests       |
| /app/service-requests/new        | Create service request |
| /app/service-requests/:requestId | Request details        |
| /app/work-orders                 | Work orders            |
| /app/work-orders/new             | Create work order      |
| /app/work-orders/:orderId        | Work order details     |
| /app/work-orders/:orderId/edit   | Edit work order        |
| /app/calendar                    | Scheduling calendar    |
| /app/customers                   | Customers              |
| /app/customers/new               | Create customer        |
| /app/customers/:customerId       | Customer details       |
| /app/customers/:customerId/edit  | Edit customer          |
| /app/technicians                 | Technicians            |
| /app/technicians/:technicianId   | Technician details     |
| /app/work-reports                | Work reports           |
| /app/work-reports/:reportId      | Work report details    |
| /app/notifications               | Notifications          |
| /app/users                       | User management        |
| /app/settings                    | Company settings       |
| /app/profile                     | User profile           |

Workspace routes require an authenticated user,
a valid active company context and
appropriate permissions.

### 7.4 Technician Routes

| Route                            | Page                 |
| -------------------------------- | -------------------- |
| /app/my-jobs                     | Assigned work orders |
| /app/my-schedule                 | Personal schedule    |
| /app/work-orders/:orderId/report | Create work report   |

Technician-specific interfaces must reuse
existing domain functionality.

Business rules must not be duplicated
for different user interfaces.

The route inventory represents planned
navigation, not implemented functionality.

## 8. Route Protection

Planned route guards include:

| Guard           | Responsibility                  |
| --------------- | ------------------------------- |
| GuestGuard      | Guest-only authentication pages |
| AuthGuard       | Authentication verification     |
| PlatformGuard   | Platform administration access  |
| WorkspaceGuard  | Active company membership       |
| PermissionGuard | Required page permissions       |

Public customer pages must remain accessible
regardless of authentication state where appropriate.

Authentication and authorization state
must be resolved before protected content
is rendered.

Frontend route guards improve navigation
and user experience.

They are not security boundaries.

Backend authorization, tenant isolation
and resource-level policies remain mandatory.

## 9. Multi-Tenant Navigation

Workspace routes use the active company context
instead of including a company identifier
in every application URL.

Example:

/app/work-orders

The active company must be validated
by the backend.

Company switching must:

1. Validate the requested company membership.
2. Prevent new requests under the previous context.
3. Cancel or invalidate previous tenant requests.
4. Update the active company context.
5. Remove previous tenant data from relevant caches.
6. Reset tenant-specific interface state.
7. Navigate to the appropriate workspace dashboard.
8. Load data for the newly selected company.

Late responses from previous company requests
must not populate the new workspace.

Tenant-specific query keys must include
the relevant company identifier.

Example:

['companies', companyId, 'work-orders']

Saved links opened under a different company
must not expose unauthorized resources.

Cross-tab company switching behavior must
be explicitly handled during implementation.

## 10. URL State Management

Suitable URL query parameters include:

- Status filters.
- Sorting.
- Pagination.
- Non-sensitive filter values.
- Calendar view preferences.

Example:

/app/work-orders?status=in_progress&page=2

Sensitive personal information must not
be placed in URL query parameters.

Search values containing personal information
should use an appropriate alternative.

URL state should support browser refresh,
back navigation and forward navigation.

## 11. Page Layout Patterns

### 11.1 Dashboard Layout

The dashboard should provide:

- Operational summaries.
- Important business metrics.
- Relevant daily appointments.
- Work order summaries.
- Recent activity.
- Actionable information.

Use purposeful asymmetric layouts.

Important information should receive
greater visual emphasis and space.

Avoid decorative metrics without
clear operational value.

### 11.2 Data Management Layout

Applicable to:

- Service requests.
- Work orders.
- Customers.
- Technicians.
- Companies.
- Other record collections.

Recommended structure:

- Page header and primary action.
- Optional status summaries.
- Search and filtering controls.
- Data table or adaptive presentation.
- Contextual record actions.
- Pagination.

Large data collections should use
server-side filtering, sorting and pagination.

Bulk actions should only be introduced
when supported by actual workflows.

### 11.3 Record Detail Layout

Record detail pages should provide:

- Record identification.
- Current status.
- Available primary actions.
- Main record information.
- Related records.
- Supporting information.
- Relevant status history.

Larger screens may use supporting panels.

Smaller screens must preserve
a meaningful content sequence.

Status history must not be presented
as a complete commercial audit log.

### 11.4 Form Layout

| Form Type | Usage                               |
| --------- | ----------------------------------- |
| Full page | Complex record creation and editing |
| Dialog    | Short and focused operations        |
| Drawer    | Contextual editing                  |

Forms must support:

- Logical field grouping.
- Accessible labels.
- Field-level validation errors.
- Server-side validation feedback.
- Clear primary and secondary actions.
- Duplicate submission prevention.
- Unsaved change protection.
- Preservation of entered values after errors.

Frontend validation must not replace
backend validation.

### 11.5 Scheduling Workspace Layout

The scheduling workspace should support:

- Calendar navigation.
- Date range selection.
- Day, week and month views where appropriate.
- Technician filtering.
- Appointment details.
- Clear scheduling conflict feedback.
- Mobile agenda presentation.

Drag-and-drop interactions may be introduced
when justified by the workflow.

Accessible alternatives must remain available.

The backend must enforce scheduling constraints
and prevent conflicting appointments.

### 11.6 Field Technician Layout

Technician interfaces should prioritize:

- Assigned work orders.
- Today's appointments.
- The next relevant task.
- Customer contact information.
- Job location.
- External navigation access.
- Work status updates.
- Photo and attachment uploads.
- Work report creation.

Field interfaces should minimize
unnecessary typing and navigation.

A dedicated mobile bottom navigation
may be introduced for technician workflows.

Network failures must provide clear feedback
and preserve unsent input where practical.

Full offline synchronization remains
outside the initial MVP scope.

### 11.7 Settings Layout

Settings must distinguish between:

- Platform settings.
- Company settings.
- Personal account settings.
- Appearance preferences.
- Language preferences.
- Notification preferences.

Settings must respect their ownership,
scope and required permissions.

## 12. Shared Page States

| State                | Expected Behavior                    |
| -------------------- | ------------------------------------ |
| Loading              | Context-appropriate loading feedback |
| Empty                | Explanation and relevant action      |
| Error                | Understandable message and recovery  |
| No results           | Filter reset or search adjustment    |
| Forbidden            | Clear access restriction             |
| Saving               | Progress feedback                    |
| Success              | Appropriate confirmation             |
| Partial failure      | Preserve available functionality     |
| Network disconnected | Connection and recovery feedback     |

Loading indicators must respect
reduced motion preferences.

Errors must not expose internal exceptions
or sensitive implementation details.

## 13. Error and Access States

The application should handle:

- Authentication required.
- Session expired.
- Forbidden access.
- Resource not found.
- Rate limiting.
- Server errors.
- Service unavailability.
- Network failures.
- Missing active company.
- Revoked company membership.
- Suspended company access.

Error handling should distinguish
recoverable and non-recoverable conditions.

Resource visibility must follow
backend security policies.

## 14. Planned Component Structure

Application layouts:

- PlatformLayout.tsx
- WorkspaceLayout.tsx
- AuthLayout.tsx
- PublicLayout.tsx

Shared layout components:

- AppShell.tsx
- Sidebar.tsx
- SidebarItem.tsx
- SidebarGroup.tsx
- Header.tsx
- Breadcrumbs.tsx
- MobileNavigation.tsx
- PageHeader.tsx
- PageContainer.tsx
- SectionHeader.tsx

Navigation components:

- CompanySwitcher.tsx
- LanguageSwitcher.tsx
- ThemeSwitcher.tsx
- NotificationMenu.tsx
- UserMenu.tsx

Data display components:

- DataTable.tsx
- StatusBadge.tsx
- MetricCard.tsx
- Timeline.tsx
- Pagination.tsx

Feedback components:

- EmptyState.tsx
- ErrorState.tsx
- LoadingState.tsx
- NetworkStatus.tsx

Form components:

- FormSection.tsx
- FormActions.tsx
- UnsavedChangesDialog.tsx

These components represent planned responsibilities.

They should only be created when required
by actual implementation.

Avoid unnecessary abstractions and
premature component generalization.

## 15. Centralized Navigation Configuration

Planned configuration locations:

- src/shared/config/navigation.ts
- src/app/router/paths.ts

Navigation definitions should include
the relevant route references,
translation keys, icons and access requirements.

Route paths should be centrally maintained
to avoid duplicated route strings.

Navigation visibility must not be treated
as authorization enforcement.

## 16. Performance Strategy

The frontend should support:

- Route-based code splitting.
- Lazy loading of appropriate modules.
- Efficient server-side pagination.
- Tenant-aware query caching.
- Appropriate request cancellation.
- Context-specific loading states.

Performance optimizations should be
guided by actual implementation needs
and measurable results.

## 17. Accessibility Requirements

Application layouts must support:

- Semantic landmarks.
- Skip-to-content navigation.
- Logical keyboard focus order.
- Accessible navigation drawers.
- Visible focus indicators.
- Accessible menu controls.
- Meaningful page titles.
- Responsive reflow.
- Text resizing.
- Reduced motion preferences.

The application targets WCAG 2.2 Level AA.

Compliance must be evaluated through
automated and manual testing.

## 18. Implementation Status

Approved:

- Application layout architecture.
- Sidebar and header structure.
- Navigation grouping.
- Company switcher placement.
- Routing strategy.
- Tenant-aware navigation principles.
- Page layout patterns.
- Shared page states.
- Component responsibilities.

Pending:

- Final role-based permission matrix.
- Detailed page wireframes.
- Application shell implementation.
- Route guard implementation.
- Company switching implementation.
- Navigation configuration.
- Shared component implementation.
- Responsive visual testing.
- Security and accessibility testing.
- Legal content preparation.

This document defines the application
layout and navigation strategy.

It does not represent completed
or verified frontend functionality.

## 19. Guiding Principle

Consistent components.
Purposeful layouts.
Role-specific experiences.
