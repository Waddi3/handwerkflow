<?php

declare(strict_types=1);

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

it('limits repeated login attempts for the same normalized email and IP', function () {
    $this->withHeader(
        'Origin',
        'http://127.0.0.1:5173',
    );

    for ($attempt = 0; $attempt < 5; $attempt++) {
        $this->postJson('/api/v1/auth/login', [
            'email' => $attempt % 2 === 0
                ? 'security@example.com'
                : 'SECURITY@EXAMPLE.COM',
            'password' => 'invalid-password',
        ])->assertUnprocessable();
    }

    $this->postJson('/api/v1/auth/login', [
        'email' => 'security@example.com',
        'password' => 'invalid-password',
    ])
        ->assertStatus(429)
        ->assertJsonPath('code', 'TOO_MANY_REQUESTS')
        ->assertHeader('Retry-After');

    $this->postJson('/api/v1/auth/login', [
        'email' => 'another@example.com',
        'password' => 'invalid-password',
    ])->assertUnprocessable();
});

it('limits login attempts across different email addresses from the same IP', function () {
    $this->withHeader(
        'Origin',
        'http://127.0.0.1:5173',
    );

    for ($attempt = 0; $attempt < 20; $attempt++) {
        $this->postJson('/api/v1/auth/login', [
            'email' => "user{$attempt}@example.com",
        ])->assertUnprocessable();
    }

    $this->postJson('/api/v1/auth/login', [
        'email' => 'different@example.com',
    ])->assertStatus(429);
});

it('keeps registration and login rate limits independent', function () {
    $this->withHeader(
        'Origin',
        'http://127.0.0.1:5173',
    );

    for ($attempt = 0; $attempt < 5; $attempt++) {
        $this->postJson('/api/v1/auth/register', [])
            ->assertUnprocessable();
    }

    $this->postJson('/api/v1/auth/register', [])
        ->assertStatus(429);

    $this->postJson('/api/v1/auth/login', [])
        ->assertUnprocessable();
});

it('prevents caching authenticated user responses', function () {
    $user = User::factory()->create();

    $response = $this->actingAs($user, 'web')
        ->getJson('/api/v1/auth/me')
        ->assertOk()
        ->assertHeader('Referrer-Policy', 'no-referrer');

    expect(
        $response->baseResponse->headers
            ->hasCacheControlDirective('no-store'),
    )->toBeTrue();
});
