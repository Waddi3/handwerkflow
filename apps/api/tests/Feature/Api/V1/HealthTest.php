<?php

declare(strict_types=1);

use Illuminate\Database\Connection;
use Illuminate\Support\Facades\DB;

it('returns a healthy response when the database is available', function () {
    $this->getJson('/api/v1/health')
        ->assertOk()
        ->assertExactJson([
            'success' => true,
            'message' => null,
            'data' => [
                'status' => 'healthy',
                'checks' => [
                    'application' => 'up',
                    'database' => 'up',
                ],
            ],
        ]);
});

it('returns service unavailable when the database connection fails', function () {
    DB::shouldReceive('connection')
        ->once()
        ->andThrow(new PDOException(
            'Sensitive database connection details.'
        ));

    $this->getJson('/api/v1/health')
        ->assertServiceUnavailable()
        ->assertExactJson([
            'success' => false,
            'message' => 'The service is temporarily unavailable.',
            'code' => 'SERVICE_UNAVAILABLE',
            'errors' => null,
        ])
        ->assertDontSee('Sensitive database connection details.');
});

it('returns service unavailable when the database query fails', function () {
    $connection = Mockery::mock(Connection::class);

    $connection->shouldReceive('select')
        ->once()
        ->with('SELECT 1')
        ->andThrow(new PDOException(
            'Sensitive database query failure.'
        ));

    DB::shouldReceive('connection')
        ->once()
        ->andReturn($connection);

    $this->getJson('/api/v1/health')
        ->assertServiceUnavailable()
        ->assertJsonPath('success', false)
        ->assertJsonPath('code', 'SERVICE_UNAVAILABLE')
        ->assertDontSee('Sensitive database query failure.');
});
