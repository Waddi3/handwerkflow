# Database Infrastructure

## Overview

HandwerkFlow uses PostgreSQL 18 as its relational
database management system.

PostgreSQL runs inside Docker, while Laravel runs
natively on the development machine.

## Docker Configuration

- Image: postgres:18-alpine
- Project: handwerkflow
- Service: postgres
- Host: 127.0.0.1
- Default port: 5432
- Volume: handwerkflow_postgres_data

For a fresh checkout, use the [local bootstrap](local-setup.md). An alternate
Compose project name and loopback port create an independent named volume
without changing the normal development database. The test database name and
role remain fixed.

## Database Environments

| Environment | Database          | Username          |
| ----------- | ----------------- | ----------------- |
| Development | handwerkflow      | handwerkflow      |
| Testing     | handwerkflow_test | handwerkflow_test |

## Database Permissions

The testing database uses a dedicated PostgreSQL role.

The testing role:

- Can connect to the testing database.
- Owns the testing database.
- Cannot connect to the development database.
- Cannot create additional databases.
- Cannot create additional roles.
- Does not have superuser privileges.
- Cannot bypass row-level security.

The development role currently has administrative
privileges for local development.

Production will use restricted database roles.

## Automatic Initialization

The PostgreSQL container executes initialization
scripts from:

    infrastructure/docker/init/

The initialization script creates the testing database,
creates its dedicated role, and configures permissions.

The initialization script is executable so it runs in its own shell.
The Compose health check uses TCP rather than the temporary initialization
server's Unix socket. The bootstrap separately verifies real credentials and
test role permissions before running migrations.

Initialization scripts run only when PostgreSQL
initializes an empty data directory.

Changing environment variables does not automatically
update credentials in an existing database.

## Persistent Storage

Database files are stored in a Docker named volume.

PostgreSQL 18 uses the following volume mount:

    /var/lib/postgresql

Stopping or recreating the container preserves
database data.

## Common Commands

Run these commands from `infrastructure/docker`.

### Start PostgreSQL

    docker compose up -d

### Stop PostgreSQL

    docker compose stop

### Check Container Status

    docker compose ps

### View Logs

    docker compose logs -f postgres

### Restart PostgreSQL

    docker compose restart postgres

### Remove Containers Without Deleting Data

    docker compose down

## Laravel Database Commands

Run these commands from `apps/api`.

### Development Database

    php artisan db:show
    php artisan migrate:status
    php artisan migrate

### Testing Database

    php artisan db:show --env=testing
    php artisan migrate:status --env=testing
    php artisan migrate --env=testing

### Automated Tests

    php artisan test

## Data Safety

Never execute `docker compose down -v` unless
permanent deletion of the database volume is intended.

Never run destructive migrations against the
development or production database unintentionally.

Always verify the active database before performing
destructive database operations.

Backend feature tests include an application-level database
safety guard that verifies the configured and connected
database identity before database testing traits run.

Parallel database testing is not currently supported.

See [Quality Assurance](quality-assurance.md) for additional
testing safety requirements and limitations.

## Production Considerations

- Restricted application database roles
- Secure credential management
- Encrypted connections
- Automated backups
- Database monitoring
- Tenant isolation
- Connection pooling when required
