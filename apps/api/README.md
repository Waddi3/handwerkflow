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

## Architecture

The backend follows a Modular Monolith architecture
and exposes a versioned REST API.

The application will support multiple companies,
role-based authorization, and tenant-isolated data.

## Local Development

See the project documentation:

- [Local Development Setup](../../docs/development/local-setup.md)
- [Database Infrastructure](../../docs/development/database.md)

## Start the Application

    composer dev

## Run Tests

    php artisan test

## Code Quality

    vendor/bin/pint --test
    composer validate
    composer audit

## Application Endpoints

| Endpoint | Description              |
| -------- | ------------------------ |
| GET /    | Application information  |
| GET /up  | Application health check |

## Project Status

Under active development.
