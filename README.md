# HandwerkFlow

[![Backend CI](https://github.com/Waddi3/handwerkflow/actions/workflows/backend-ci.yml/badge.svg?branch=main)](https://github.com/Waddi3/handwerkflow/actions/workflows/backend-ci.yml)
[![Frontend CI](https://github.com/Waddi3/handwerkflow/actions/workflows/frontend-ci.yml/badge.svg?branch=main)](https://github.com/Waddi3/handwerkflow/actions/workflows/frontend-ci.yml)
[![OpenAPI CI](https://github.com/Waddi3/handwerkflow/actions/workflows/openapi-ci.yml/badge.svg?branch=main)](https://github.com/Waddi3/handwerkflow/actions/workflows/openapi-ci.yml)

HandwerkFlow is a multi-tenant field service management platform for German trade and service companies.
Teams can track a customer request from the first call through scheduling, on-site work and report review.

## [Try the live demo](https://handwerkflow-preview.onrender.com/)

No registration or password required. Start as a **dispatcher** to schedule work,
switch to **technician** to prepare a report, then review it as **company admin**.
Your changes follow you across roles in the same isolated 20-minute workspace.

- Use sample data only. Invitations, uploads and account changes are disabled in the demo.
- The first visit after inactivity can take 20 seconds or longer while the free server wakes up.

## Target Industries

- Plumbing
- Electrical services
- Heating and HVAC
- Property maintenance
- Cleaning services

## Core Features

- Multi-tenant company management
- Role-based access control
- Team invitations, email verification, password resets and account preferences
- Customer management
- Technician profiles and availability
- Service request management
- Work order management
- Scheduling and calendar
- Work report submission, review, image and PDF attachments
- Customer request tracking
- Notifications and dashboards
- German and English localization
- Responsive and accessible user interfaces
- Light, dark, and system themes

## Technology Stack

| Layer | Technology |
| --- | --- |
| Backend | Laravel 13, PHP 8.5 |
| Frontend | React, TypeScript, Vite |
| Database | PostgreSQL (Neon for the demo) |
| Authentication | Laravel Sanctum |
| API | REST API, OpenAPI 3.1 |
| Mobile (Planned) | React Native, Expo |
| Infrastructure | Docker, Nginx, Render |
| Version Control | Git, GitHub |

## Architecture

HandwerkFlow follows a Modular Monolith architecture with
a monorepo structure and a centralized REST API.

Laravel Sanctum handles web sessions. Company membership and role checks restrict
access to company data.

## Testing and Deployment

GitHub Actions runs three CI workflows on pushes and pull requests:

- **Backend:** Composer checks and audit, Pint, static analysis, migrations and automated tests against PostgreSQL.
- **Frontend:** npm audit, formatting, type checks, linting, coverage, production build and asset budgets.
- **OpenAPI:** validation of the API specification.

Render deploys the demo separately from these checks. Nginx serves the React build
and forwards API requests to PHP-FPM. The demo uses a dedicated Neon database with
separate migration and runtime roles.

## Repository Structure

    handwerkflow/
    ├── apps/
    │   ├── api/
    │   ├── web/
    │   └── mobile/
    ├── packages/
    │   ├── api-client/
    │   └── types/
    ├── docs/
    ├── scripts/
    │   └── neon/
    ├── infrastructure/
    │   ├── portfolio/
    │   └── docker/
    └── .github/
        └── workflows/

## Project Status

The web application is under active development and the interactive demo is live. The mobile client is planned.

The project is being developed incrementally, with a focus on
maintainability, security, scalability, and professional
software engineering practices.

## Local Quick Start

With PHP 8.5, Composer 2, Node.js 24, Python 3.10+ and local Docker Compose
installed, run from a fresh checkout:

```bash
python3 scripts/bootstrap-local.py
```

Then start the API (`cd apps/api && composer dev`) and web application
(`cd apps/web && npm run dev`) in separate terminals. Open
`http://127.0.0.1:5173`. Existing checkouts should keep their current environment
and database volume; see [Local Development Setup](docs/development/local-setup.md).

## Documentation

- [Local Development Setup](docs/development/local-setup.md)
- [Database Infrastructure](docs/development/database.md)
- [Backend API](apps/api/README.md)
- [API Documentation](docs/api/README.md)
- [OpenAPI Specification](docs/api/openapi.yaml)
- [Backend Architecture](docs/architecture/backend-architecture.md)
- [Frontend Architecture](docs/architecture/frontend-architecture.md)
- [Quality Assurance](docs/development/quality-assurance.md)
- [Frontend Application](apps/web/README.md)
- [GitHub Workflow and Continuous Integration](docs/development/github-workflow.md)

## License

License information will be added later.
