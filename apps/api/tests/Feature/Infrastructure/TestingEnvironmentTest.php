<?php

declare(strict_types=1);

use Illuminate\Support\Facades\DB;

it('runs in the testing application environment', function () {
    expect(app()->environment())->toBe('testing');
});

it('uses the PostgreSQL database driver', function () {
    expect(DB::connection()->getDriverName())
        ->toBe('pgsql');
});

it('connects to the dedicated testing database', function () {
    $connection = DB::selectOne(
        'SELECT current_database() AS database_name,
                current_user AS database_user'
    );

    expect($connection->database_name)
        ->toBe('handwerkflow_test')
        ->and($connection->database_user)
        ->toBe('handwerkflow_test');
});
