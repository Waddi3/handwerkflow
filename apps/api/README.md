# HandwerkFlow API

The REST API backend for HandwerkFlow, a multi-tenant
field service management platform designed for German
service businesses.

## Technology Stack

- Laravel 13
- PHP 8.5
- PostgreSQL 18
- Composer 2
- Pest
- Laravel Pint
- Larastan
- PHPStan

## Architecture

The backend follows a Modular Monolith architecture
and exposes a versioned REST API.

The application will support multiple companies,
role-based authorization, and tenant-isolated data.

## Local Development

See the project documentation:

- [Local Development Setup](../../docs/development/local-setup.md)
- [Database Infrastructure](../../docs/development/database.md)
- [Quality Assurance](../../docs/development/quality-assurance.md)

## Start the Application

    composer dev

## Run Tests

    php artisan test

## Code Quality

```bash
composer analyse
./vendor/bin/pint --test
composer validate --strict
composer audit
```

Static analysis uses PHPStan level 6 with Larastan.

Feature tests use a dedicated PostgreSQL testing database.
A database safety guard verifies the database identity before
database testing traits are initialized.

## Application Endpoints

| Endpoint           | Description                      |
| ------------------ | -------------------------------- |
| GET /              | Application information          |
| GET /up            | Application liveness check       |
| GET /api/v1        | Versioned API information        |
| GET /api/v1/health | API and database readiness check |

## Project Status

Under active development.
