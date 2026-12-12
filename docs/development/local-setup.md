# Local Development Setup

## Prerequisites

- Ubuntu 22.04 LTS or compatible Linux distribution
- Bash
- PHP 8.5
- Composer 2
- Node.js 24 LTS
- npm
- Docker Engine
- Docker Compose v2
- Git

## Required PHP Extensions

- BCMath
- Ctype
- cURL
- DOM
- Fileinfo
- Intl
- Mbstring
- OpenSSL
- PDO
- PDO PostgreSQL
- PostgreSQL
- Tokenizer
- XML
- Zip

## Activate the Development Environment

From the repository root:

    source scripts/activate.sh

This script prioritizes PHP 8.5 without changing
the system-wide PHP version.

It must be sourced in each new Bash session.

## Configure PostgreSQL

    cd infrastructure/docker
    cp .env.example .env

Replace the placeholder passwords with local development
passwords before starting the container.

    docker compose up -d
    docker compose ps

## Configure the Backend

From the repository root:

    cd apps/api
    composer setup

Update the database credentials in `.env` to match
the Docker environment configuration.

    php artisan migrate

## Configure the Testing Environment

    cp .env .env.testing

Update the following variables in `.env.testing`:

    APP_ENV=testing
    DB_CONNECTION=pgsql
    DB_HOST=127.0.0.1
    DB_PORT=5432
    DB_DATABASE=handwerkflow_test
    DB_USERNAME=handwerkflow_test
    DB_PASSWORD=your_testing_password
    CACHE_STORE=array
    SESSION_DRIVER=array
    QUEUE_CONNECTION=sync
    MAIL_MAILER=array

Use the testing password configured in the Docker
environment file.

Verify the testing database connection:

    php artisan db:show --env=testing

Confirm that the database is `handwerkflow_test`
before running migrations.

    php artisan migrate --env=testing

## Start the Backend

    composer dev

The API is available at:

    http://127.0.0.1:8000

Health check:

    http://127.0.0.1:8000/up

## Run Tests

    php artisan test

## Code Quality

    vendor/bin/pint --test
    composer validate
    composer audit
    Additional backend and frontend quality commands are documented
    in [Quality Assurance](quality-assurance.md).

## Security

Never commit environment files, passwords, application
keys, or other credentials.

The Composer setup script preserves an existing
application key.

## Current Development Status

The Laravel backend and PostgreSQL infrastructure
are available.

The React frontend and mobile application will be
introduced in later development phases.
