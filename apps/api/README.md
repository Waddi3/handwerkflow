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

Laravel Sanctum handles session authentication for the web client.
Company membership and role checks restrict access to company data.
The API covers customers, service requests, scheduling, work orders,
report attachments, notifications and dashboards.

See the [API guide](../../docs/api/README.md) and [OpenAPI contract](../../docs/api/openapi.yaml).

## Local Development

Complete local setup first. Run the commands below from `apps/api/`:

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

## Local System Endpoints

| Endpoint           | Description                      |
| ------------------ | -------------------------------- |
| GET /              | Application information          |
| GET /up            | Application liveness check       |
| GET /api/v1        | Versioned API information        |
| GET /api/v1/health | API and database readiness check |

## Demo lifecycle

The interactive demo creates an isolated company with sample data for each visit.
Switching roles keeps the same workspace. Explicit exit triggers cleanup;
starting a visit can also remove a limited number of expired visits.
Expiry does not imply immediate deletion of every record.

The deployment proxy exposes `/readyz` separately from Laravel's `/up`
and the database readiness endpoint. Do not use the hosted demo database for tests.
