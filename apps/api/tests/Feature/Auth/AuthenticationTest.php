<?php

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;

uses(RefreshDatabase::class);

beforeEach(function () {
    config([
        'sanctum.stateful' => ['127.0.0.1:5173'],
    ]);

    $this->withHeaders([
        'Origin' => 'http://127.0.0.1:5173',
        'Accept' => 'application/json',
    ]);
});

function registrationPayload(array $overrides = []): array
{
    return array_replace([
        'first_name' => 'Max',
        'last_name' => 'Mustermann',
        'email' => 'max@example.com',
        'password' => 'SecurePassword123!',
        'password_confirmation' => 'SecurePassword123!',
    ], $overrides);
}

// Registration

it('registers a user and authenticates the session', function () {
    $response = $this->postJson(
        '/api/v1/auth/register',
        registrationPayload(),
    );

    $response
        ->assertCreated()
        ->assertJsonPath('success', true)
        ->assertJsonPath('data.email', 'max@example.com')
        ->assertJsonPath('data.full_name', 'Max Mustermann')
        ->assertJsonPath('data.email_verified', false)
        ->assertJsonPath('data.is_super_admin', false)
        ->assertJsonMissingPath('data.password')
        ->assertJsonMissingPath('data.remember_token');

    $user = User::query()
        ->where('email', 'max@example.com')
        ->firstOrFail();

    expect($user->memberships()->count())->toBe(0)
        ->and(Hash::check('SecurePassword123!', $user->password))
        ->toBeTrue();

    $response->assertJsonPath('data.id', $user->public_id);

    $this->assertAuthenticatedAs($user, 'web');
});

it('normalizes email addresses during registration', function () {
    $this->postJson(
        '/api/v1/auth/register',
        registrationPayload([
            'email' => '  Max@Example.COM  ',
        ]),
    )
        ->assertCreated()
        ->assertJsonPath('data.email', 'max@example.com');
});

it('rejects duplicate email addresses', function () {
    User::factory()->create([
        'email' => 'max@example.com',
    ]);

    $this->postJson(
        '/api/v1/auth/register',
        registrationPayload([
            'email' => 'MAX@EXAMPLE.COM',
        ]),
    )
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['email']);
});

it('validates required registration fields', function () {
    $this->postJson('/api/v1/auth/register', [])
        ->assertUnprocessable();
});

it('rejects weak passwords', function () {
    $this->postJson(
        '/api/v1/auth/register',
        registrationPayload([
            'password' => 'short',
            'password_confirmation' => 'short',
        ]),
    )->assertUnprocessable();

    $this->assertDatabaseCount('users', 0);
});

it('rejects mismatched password confirmation', function () {
    $this->postJson(
        '/api/v1/auth/register',
        registrationPayload([
            'password_confirmation' => 'different-password',
        ]),
    )->assertUnprocessable();

    $this->assertDatabaseCount('users', 0);
});

it('rejects passwords exceeding the bcrypt byte limit', function () {
    $password = str_repeat('ä', 40);

    $this->postJson(
        '/api/v1/auth/register',
        registrationPayload([
            'password' => $password,
            'password_confirmation' => $password,
        ]),
    )->assertUnprocessable();

    $this->assertDatabaseCount('users', 0);
});

it('prevents privilege escalation during registration', function () {
    $this->postJson(
        '/api/v1/auth/register',
        registrationPayload([
            'is_super_admin' => true,
            'email_verified_at' => now()->toDateTimeString(),
            'company_id' => 1,
            'role' => 'company_admin',
        ]),
    )
        ->assertCreated()
        ->assertJsonPath('data.is_super_admin', false)
        ->assertJsonPath('data.email_verified', false);

    $user = User::query()->firstOrFail();

    expect($user->isSuperAdmin())->toBeFalse()
        ->and($user->hasVerifiedEmail())->toBeFalse()
        ->and($user->memberships()->count())->toBe(0);
});

it('rejects registration without a stateful session', function () {
    $this->withHeaders([
        'Origin' => 'https://untrusted.example',
    ])->postJson(
        '/api/v1/auth/register',
        registrationPayload(),
    )->assertForbidden();

    $this->assertDatabaseCount('users', 0);
});

it('rejects registration by authenticated users', function () {
    $user = User::factory()->create();

    $this->actingAs($user, 'web')
        ->postJson(
            '/api/v1/auth/register',
            registrationPayload(),
        )->assertForbidden();
});

// Login

it('authenticates users with valid credentials', function () {
    $user = User::factory()->create([
        'email' => 'max@example.com',
        'password' => 'SecurePassword123!',
    ]);

    $this->postJson('/api/v1/auth/login', [
        'email' => '  MAX@EXAMPLE.COM  ',
        'password' => 'SecurePassword123!',
    ])
        ->assertOk()
        ->assertJsonPath('data.id', $user->public_id)
        ->assertJsonMissingPath('data.password');

    $this->assertAuthenticatedAs($user, 'web');
});

it('rejects invalid credentials', function () {
    User::factory()->create([
        'email' => 'max@example.com',
    ]);

    $this->postJson('/api/v1/auth/login', [
        'email' => 'max@example.com',
        'password' => 'incorrect-password',
    ])->assertUnprocessable();

    $this->assertGuest('web');
});

it('rejects unknown email addresses', function () {
    $this->postJson('/api/v1/auth/login', [
        'email' => 'unknown@example.com',
        'password' => 'SecurePassword123!',
    ])->assertUnprocessable();

    $this->assertGuest('web');
});

it('rejects password login for passwordless accounts', function () {
    $user = User::factory()->withoutPassword()->create();

    $this->postJson('/api/v1/auth/login', [
        'email' => $user->email,
        'password' => 'SecurePassword123!',
    ])->assertUnprocessable();

    $this->assertGuest('web');
});

it('rejects login without a stateful session', function () {
    $user = User::factory()->create();

    $this->withHeaders([
        'Origin' => 'https://untrusted.example',
    ])->postJson('/api/v1/auth/login', [
        'email' => $user->email,
        'password' => 'password',
    ])->assertForbidden();

    $this->assertGuest('web');
});

it('rejects login by already authenticated users', function () {
    $user = User::factory()->create();

    $this->actingAs($user, 'web')
        ->postJson('/api/v1/auth/login', [
            'email' => $user->email,
            'password' => 'password',
        ])->assertForbidden();
});

// Current User

it('returns the authenticated user profile', function () {
    $user = User::factory()->create();

    $this->actingAs($user, 'web')
        ->getJson('/api/v1/auth/me')
        ->assertOk()
        ->assertJsonPath('data.id', $user->public_id)
        ->assertJsonPath('data.email', $user->email)
        ->assertJsonMissingPath('data.password')
        ->assertJsonMissingPath('data.remember_token');
});

it('rejects unauthenticated profile requests', function () {
    $this->getJson('/api/v1/auth/me')
        ->assertUnauthorized();
});

// Logout

it('logs out authenticated users', function () {
    $user = User::factory()->create();

    $this->actingAs($user, 'web')
        ->postJson('/api/v1/auth/logout')
        ->assertNoContent();

    $this->assertGuest('web');
});

it('rejects unauthenticated logout requests', function () {
    $this->postJson('/api/v1/auth/logout')
        ->assertUnauthorized();
});
