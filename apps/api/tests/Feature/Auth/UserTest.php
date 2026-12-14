<?php

use App\Models\User;
use Illuminate\Contracts\Auth\MustVerifyEmail;
use Illuminate\Database\QueryException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

uses(RefreshDatabase::class);

it('creates a regular user by default', function () {
    $user = User::factory()->create();

    expect($user->exists)->toBeTrue()
        ->and($user->is_super_admin)->toBeFalse()
        ->and($user->isSuperAdmin())->toBeFalse();
});

it('generates a public ULID automatically', function () {
    $user = User::factory()->create();

    expect(Str::isUlid($user->public_id))->toBeTrue()
        ->and($user->getKey())->toBeInt()
        ->and($user->getIncrementing())->toBeTrue()
        ->and($user->getRouteKeyName())->toBe('public_id');
});

it('generates unique user public identifiers', function () {
    $first = User::factory()->create();
    $second = User::factory()->create();

    expect($first->public_id)->not->toBe($second->public_id);
});

it('combines first and last names', function () {
    $user = User::factory()->create([
        'first_name' => 'Max',
        'last_name' => 'Mustermann',
    ]);

    expect($user->fullName())->toBe('Max Mustermann');
});

it('supports platform administrators', function () {
    $user = User::factory()->superAdmin()->create();

    expect($user->is_super_admin)->toBeTrue()
        ->and($user->isSuperAdmin())->toBeTrue();
});

it('supports accounts without passwords', function () {
    $user = User::factory()->withoutPassword()->create();

    expect($user->fresh()->password)->toBeNull();
});

it('automatically hashes user passwords', function () {
    $password = 'SecureTestPassword123!';

    $user = User::factory()->create([
        'password' => $password,
    ]);

    expect($user->password)->not->toBe($password)
        ->and(Hash::check($password, $user->password))->toBeTrue();
});

it('hides sensitive authentication attributes', function () {
    $user = User::factory()->create();

    $attributes = $user->toArray();

    expect($attributes)->not->toHaveKey('password')
        ->and($attributes)->not->toHaveKey('remember_token');
});

it('protects privileged fields from mass assignment', function () {
    $user = new User;

    expect($user->isFillable('is_super_admin'))->toBeFalse()
        ->and($user->isFillable('email_verified_at'))->toBeFalse()
        ->and($user->isFillable('public_id'))->toBeFalse()
        ->and($user->isFillable('remember_token'))->toBeFalse();
});

it('supports email verification', function () {
    $user = User::factory()->unverified()->create();

    expect($user)->toBeInstanceOf(MustVerifyEmail::class)
        ->and($user->hasVerifiedEmail())->toBeFalse();

    $user->markEmailAsVerified();

    expect($user->fresh()->hasVerifiedEmail())->toBeTrue();
});

it('rejects duplicate user email addresses', function () {
    $user = User::factory()->create();

    expect(fn () => User::factory()->create([
        'email' => $user->email,
    ]))->toThrow(QueryException::class);
});

it('rejects duplicate user public identifiers', function () {
    $user = User::factory()->create();

    expect(fn () => User::factory()->create([
        'public_id' => $user->public_id,
    ]))->toThrow(QueryException::class);
});

it('seeds the default user successfully', function () {
    $this->seed();

    $user = User::query()
        ->where('email', 'test@example.com')
        ->firstOrFail();

    expect($user->first_name)->toBe('Test')
        ->and($user->last_name)->toBe('User')
        ->and($user->fullName())->toBe('Test User')
        ->and($user->isSuperAdmin())->toBeFalse();
});

it('normalizes email addresses before storing them', function () {
    $user = User::factory()->create([
        'email' => '  Max@Example.COM  ',
    ]);

    expect($user->fresh()->email)
        ->toBe('max@example.com');
});

it('normalizes email addresses when updating users', function () {
    $user = User::factory()->create();

    $user->update([
        'email' => '  Updated@Example.COM  ',
    ]);

    expect($user->fresh()->email)
        ->toBe('updated@example.com');
});

it('provides reusable email normalization', function () {
    expect(User::normalizeEmail('  Max@Example.COM  '))
        ->toBe('max@example.com');
});

it('rejects duplicate emails with different letter casing', function () {
    User::factory()->create([
        'email' => 'max@example.com',
    ]);

    expect(fn () => User::factory()->create([
        'email' => 'MAX@EXAMPLE.COM',
    ]))->toThrow(QueryException::class);
});

it('rejects duplicate emails with surrounding whitespace', function () {
    User::factory()->create([
        'email' => 'max@example.com',
    ]);

    expect(fn () => User::factory()->create([
        'email' => '  max@example.com  ',
    ]))->toThrow(QueryException::class);
});

it('rejects uppercase emails at database level', function () {
    $user = User::factory()->create();

    expect(fn () => DB::table('users')
        ->where('id', $user->id)
        ->update([
            'email' => 'MAX@EXAMPLE.COM',
        ]))->toThrow(QueryException::class);
});

it('rejects emails with surrounding spaces at database level', function () {
    $user = User::factory()->create();

    expect(fn () => DB::table('users')
        ->where('id', $user->id)
        ->update([
            'email' => ' max@example.com ',
        ]))->toThrow(QueryException::class);
});
