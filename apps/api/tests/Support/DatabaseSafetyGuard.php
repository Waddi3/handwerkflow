<?php

declare(strict_types=1);

namespace Tests\Support;

use Illuminate\Foundation\Application;
use RuntimeException;
use Throwable;

final class DatabaseSafetyGuard
{
    private const DATABASE = 'handwerkflow_test';

    private const USERNAME = 'handwerkflow_test';

    public static function ensureSafe(Application $app): void
    {
        if (! $app->environment('testing')) {
            throw new RuntimeException(
                'Unsafe testing environment: APP_ENV must be testing.'
            );
        }

        if ($app->configurationIsCached()) {
            throw new RuntimeException(
                'Unsafe testing environment: cached configuration is not allowed.'
            );
        }

        $config = $app->make('config');

        if ($config->get('database.default') !== 'pgsql') {
            throw new RuntimeException(
                'Unsafe testing database: PostgreSQL is required.'
            );
        }

        if ($config->get('database.connections.pgsql.driver') !== 'pgsql') {
            throw new RuntimeException(
                'Unsafe testing database: invalid PostgreSQL driver.'
            );
        }

        if ($config->get('database.connections.pgsql.database') !== self::DATABASE) {
            throw new RuntimeException(
                'Unsafe testing database: invalid database name.'
            );
        }

        if ($config->get('database.connections.pgsql.username') !== self::USERNAME) {
            throw new RuntimeException(
                'Unsafe testing database: invalid database username.'
            );
        }

        if (! empty($config->get('database.connections.pgsql.url'))) {
            throw new RuntimeException(
                'Unsafe testing database: database URLs are not allowed.'
            );
        }

        try {
            $connection = $app->make('db')->connection();

            $identity = $connection->selectOne(
                'SELECT current_database() AS database_name,
                        current_user AS database_user,
                        session_user AS session_username',
                [],
                false,
            );
        } catch (Throwable) {
            throw new RuntimeException(
                'Unable to verify the testing database connection.'
            );
        }

        if (
            $identity === null
            || $identity->database_name !== self::DATABASE
            || $identity->database_user !== self::USERNAME
            || $identity->session_username !== self::USERNAME
        ) {
            throw new RuntimeException(
                'Unsafe testing database: connected database identity does not match.'
            );
        }
    }
}
