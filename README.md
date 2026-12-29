# HandwerkFlow

A modern, multi-tenant Field Service Management (FSM) SaaS
platform designed for German trade and service companies.

## Overview

HandwerkFlow helps companies manage service requests, work orders,
technicians, appointments, and field service operations through
a centralized platform.

## Target Industries

- Plumbing
- Electrical services
- Heating and HVAC
- Property maintenance
- Cleaning services

## Core Features

- Multi-tenant company management
- Role-based access control
- Customer management
- Technician management
- Service request management
- Work order management
- Scheduling and calendar
- Work reports and attachments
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
| Database | PostgreSQL |
| Authentication | Laravel Sanctum |
| API | REST API |
| Mobile (Planned) | React Native, Expo |
| Infrastructure | Docker |
| Version Control | Git, GitHub |

## Architecture

HandwerkFlow follows a Modular Monolith architecture with
a monorepo structure and a centralized REST API.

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
    ├── infrastructure/
    │   └── docker/
    └── .github/
        └── workflows/

## Project Status

Currently in active development.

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
