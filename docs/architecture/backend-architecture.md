# HandwerkFlow Backend Architecture

## 1. Architecture Overview

HandwerkFlow uses a Modular Monolith architecture built with
Laravel and PostgreSQL.

The backend is deployed as a single application while its
business capabilities are organized into dedicated modules.

The REST API serves both the web application and the planned
mobile application.

## 2. Architecture Goals

- Maintainability
- Separation of concerns
- Clear module boundaries
- Secure multi-tenancy
- Testability
- Scalability
- Developer productivity
- Consistent API contracts

## 3. Technology Stack

| Technology    | Responsibility                |
| ------------- | ----------------------------- |
| PHP 8.5       | Backend programming language  |
| Laravel 13    | Application framework         |
| PostgreSQL 18 | Relational database           |
| Eloquent      | Object-relational mapping     |
| Composer      | Dependency management         |
| Pest          | Automated testing             |
| Laravel Pint  | Code formatting               |
| OpenAPI 3.1   | API documentation             |
| Docker        | Local database infrastructure |

## 4. Application Structure

```text
apps/api/
├── app/
│   ├── Http/
│   ├── Models/
│   ├── Modules/
│   ├── Providers/
│   └── Shared/
├── bootstrap/
├── config/
├── database/
├── routes/
├── storage/
└── tests/
    ├── Architecture/
    ├── Feature/
    └── Unit/
```

## 5. Business Modules

| Module          | Responsibility                                  |
| --------------- | ----------------------------------------------- |
| Auth            | Authentication and account recovery             |
| Companies       | Companies, memberships and settings             |
| Users           | User accounts and profiles                      |
| Customers       | Customers and service addresses                 |
| Technicians     | Technician profiles and availability            |
| ServiceRequests | Customer requests and request lifecycle         |
| WorkOrders      | Work orders, assignments and status transitions |
| Scheduling      | Appointments and calendar management            |
| WorkReports     | Work reports and attachments                    |
| Notifications   | Application notifications                       |
| Dashboard       | Operational statistics and summaries            |

Each module owns its business responsibilities.

Modules are implemented incrementally according to
the development roadmap.

## 6. Module Structure

A typical module may contain:

```text
Customers/
├── Actions/
├── Contracts/
├── Enums/
├── Events/
├── Models/
├── Policies/
├── Providers/
├── Http/
│   ├── Controllers/
│   ├── Requests/
│   └── Resources/
└── routes/
    └── api.php
```

Directories are created only when required.

Modules are not required to contain every component.

## 7. Component Responsibilities

### Controllers

Handle HTTP requests, delegate business operations,
and return API responses.

### Form Requests

Validate incoming data and perform request-level
authorization where appropriate.

### Actions

Execute business use cases and coordinate operations.

### Models

Represent persistent data, relationships, casts,
and relevant model behavior.

### Policies

Define resource-level authorization rules.

### Resources

Transform application data into API representations.

### Enums

Represent controlled values, statuses, and categories.

### Events and Listeners

Support communication and secondary operations
when appropriate.

### Service Providers

Register module dependencies and application services.

## 8. Shared Components

The Shared namespace contains reusable technical
components that are not owned by a business module.

Current components include:

```text
Shared/
├── Http/
│   ├── Controllers/
│   ├── Enums/
│   ├── Exceptions/
│   └── Responses/
└── Routing/
```

Shared components must not depend on business modules.

## 9. Module Registration

Business module service providers are registered explicitly through:

```text
app/Providers/ModulesServiceProvider.php
```

The central provider is registered in:

```text
bootstrap/providers.php
```

Module service providers will be registered directly within the
register method using the Laravel application container.

The central provider is an explicit extension point and currently
has no module registrations. The authentication provider is registered
in `bootstrap/providers.php`. Business routes are registered separately.

Automatic module discovery is intentionally avoided to keep
application dependencies explicit and predictable.

## 10. API Route Registration

The versioned API uses the following registration flow:

```text
routes/api.php
    └── routes/api/v1.php
        └── ModuleRouteRegistry
            └── Module route files
```

Module route files are registered explicitly through:

```text
app/Shared/Routing/ModuleRouteRegistry.php
```

The registry loads Users, Companies, Customers, ServiceRequests,
WorkOrders, Technicians, Scheduling, WorkReports (including attachments),
Dashboard and Notifications route files. Authentication routes are
registered in `routes/api/v1.php`; Google OAuth uses `routes/web.php`.

Registered module routes inherit the API middleware group,
version prefix, and route name prefix.

Authentication and authorization middleware must be applied
separately where required.

## 11. Dependency Rules

- Shared components must not depend on business modules.
- Controllers should delegate complex business operations.
- Actions must not depend on HTTP-specific components.
- Models must not depend on controllers.
- Cross-module communication should use explicit interfaces.
- Circular module dependencies should be avoided.
- Repository abstractions are introduced only when justified.
- Database migrations remain in database/migrations.
- External dependencies should be introduced only when needed.

## 12. Multi-Tenancy Strategy

The MVP uses a shared PostgreSQL database and shared schema.
Tenant-owned records are associated with a company. Company-scoped
routes resolve the company by public identifier, then verify the actor's
active membership and role. Domain access helpers scope resource queries
by company and, for field work, by the assigned membership where required.
Database constraints and feature tests reinforce tenant boundaries.

`CompanyAccess` owns common membership checks, operational role
classification and the company-row lock helper. Domain-specific access
helpers retain resource authorization and business constraints. Mutating
workflows that use the company lock must acquire it inside a transaction
and recheck authorization before changing data.

Frontend restrictions are not a security boundary. The final security
and tenant-isolation review remains a separate release gate.

## 13. API Standards

The API uses:

- REST conventions
- URL-based API versioning
- Standardized JSON responses
- Stable application error codes
- Appropriate HTTP status codes
- Centralized exception handling
- OpenAPI documentation

See [API Documentation](../api/README.md).

## 14. Testing Strategy

### Unit Tests

Verify isolated application behavior.

### Feature Tests

Verify HTTP endpoints, database interactions,
authorization, and business workflows.

### Architecture Tests

Verify structural and dependency conventions.

Architecture tests are located in:

```text
tests/Architecture/
```

Run all tests:

```bash
php artisan test
```

Run architecture tests:

```bash
php artisan test --testsuite=Architecture
```

Check code formatting:

```bash
vendor/bin/pint --test
```
### Static Analysis and Database Safety

Larastan and PHPStan provide level 6 static analysis.

Backend feature tests use a dedicated PostgreSQL testing
database with a restricted database role.

The database safety guard verifies the testing environment
and connected database identity during application creation.

See [Quality Assurance](../development/quality-assurance.md)
for commands, standards, and testing limitations.

## 15. Database Strategy

PostgreSQL is used for development and testing.

Development and testing use separate databases
and database credentials.

Database schema changes are managed through
Laravel migrations.

See [Database Documentation](../development/database.md).

## 16. Security Principles

- Deny unauthorized access by default.
- Validate all external input.
- Enforce authorization on the backend.
- Prevent cross-tenant data access.
- Protect sensitive application information.
- Never commit credentials or application secrets.
- Keep dependencies updated.
- Verify security-sensitive behavior through tests.

These principles guide future implementation and do not
represent a completed security implementation.

## 17. Architecture Evolution

The Modular Monolith is the initial architecture.

Microservices, distributed messaging, additional
infrastructure, and advanced abstractions may be
considered when justified by actual requirements.

Architecture decisions must prioritize simplicity,
maintainability, security, and measurable business needs.

## 18. Implementation Status

### Implemented

- Laravel application foundation
- PostgreSQL development and testing infrastructure
- Versioned REST API foundation
- Standardized API responses
- Centralized API exception handling
- Application and database health endpoints
- Business module directory structure
- Central module provider registration
- Central module route registration
- Initial automated architecture tests
- Laravel-aware static analysis with Larastan
- PHPStan level 6 configuration
- Database testing safety guard
- Dedicated testing database identity verification
- Hardened API exception rendering
- Authentication, verified accounts, Google linking and invitations
- Company memberships, fixed roles and tenant-scoped access
- Operational modules, workflow history, private attachments and dashboards
- Public service requests and private tracking
- Company and personal settings

### Remaining release work

- Final architecture, security and workflow verification
- Production infrastructure, operational documentation and deployment
- Additional automated tests where review identifies gaps

## Company Membership and Authorization

HandwerkFlow supports multiple fixed company roles
within a single company membership.

The implemented MVP authorization model includes:

- Unique company memberships.
- Multiple fixed role assignments per membership.
- Common role checks in `CompanyAccess` and domain-specific access helpers.
- Tenant-aware resource authorization and available workflow actions.
- Independent platform administrator privileges.
- Domain-level business rule validation.

The permission matrix remains a design reference; a separate dynamic
permission registry is not implemented.

Dynamic custom roles remain outside the MVP scope.

The detailed authorization requirements, permission
matrix and multi-role membership design are defined in
[Role-Based User Experience](../design/role-based-ux.md).

## Authentication and Account Onboarding

The MVP supports email and password registration,
Google authentication, email verification, password
recovery and secure external identity linking.

Laravel Socialite provides the Google integration.
Laravel Sanctum remains responsible for SPA authentication.

Account registration is independent of company membership.

Company access requires an authorized membership.
Company onboarding supports secure, expiring,
single-use invitations.

The approved authentication and onboarding requirements
are defined in the
[Product Experience Specification](../design/product-experience.md).

These requirements supersede earlier conflicting
authentication and onboarding design decisions.
