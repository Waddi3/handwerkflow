<?php

declare(strict_types=1);

use Illuminate\Database\Connection;
use Illuminate\Support\Facades\DB;
use Tests\Support\DatabaseSafetyGuard;

it('accepts the dedicated testing database', function () {
    DatabaseSafetyGuard::ensureSafe($this->app);

    expect(true)->toBeTrue();
});

it('rejects unsafe database configuration', function (
    string $key,
    string $value,
    string $message,
) {
    config([$key => $value]);

    expect(fn () => DatabaseSafetyGuard::ensureSafe($this->app))
        ->toThrow(RuntimeException::class, $message);
})->with([
    'wrong connection' => [
        'database.default',
        'sqlite',
        'PostgreSQL is required.',
    ],
    'wrong driver' => [
        'database.connections.pgsql.driver',
        'mysql',
        'invalid PostgreSQL driver.',
    ],
    'development database' => [
        'database.connections.pgsql.database',
        'handwerkflow',
        'invalid database name.',
    ],
    'development username' => [
        'database.connections.pgsql.username',
        'handwerkflow',
        'invalid database username.',
    ],
    'database URL' => [
        'database.connections.pgsql.url',
        'postgresql://localhost/handwerkflow',
        'database URLs are not allowed.',
    ],
]);

it('rejects a non-testing application environment', function () {
    $this->app->instance('env', 'local');

    expect(fn () => DatabaseSafetyGuard::ensureSafe($this->app))
        ->toThrow(
            RuntimeException::class,
            'APP_ENV must be testing.',
        );
});

it('rejects an unexpected connected database identity', function () {
    $connection = Mockery::mock(
        Connection::class
    );

    $connection->shouldReceive('selectOne')
        ->once()
        ->andReturn((object) [
            'database_name' => 'handwerkflow',
            'database_user' => 'handwerkflow_test',
            'session_username' => 'handwerkflow_test',
        ]);

    DB::shouldReceive('connection')
        ->once()
        ->andReturn($connection);

    expect(fn () => DatabaseSafetyGuard::ensureSafe($this->app))
        ->toThrow(
            RuntimeException::class,
            'connected database identity does not match.',
        );
});

it('rejects an unverifiable database connection', function () {
    DB::shouldReceive('connection')
        ->once()
        ->andThrow(new RuntimeException('Connection failed.'));

    expect(fn () => DatabaseSafetyGuard::ensureSafe($this->app))
        ->toThrow(
            RuntimeException::class,
            'Unable to verify the testing database connection.',
        );
});
