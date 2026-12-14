<?php

use App\Models\User;
use App\Modules\Auth\Enums\AuthProvider;
use App\Modules\Auth\Models\AuthIdentity;
use Illuminate\Database\QueryException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;

uses(RefreshDatabase::class);

it('creates a google authentication identity', function () {
    $identity = AuthIdentity::factory()->create();

    expect($identity->exists)->toBeTrue()
        ->and($identity->provider)->toBe(AuthProvider::Google)
        ->and($identity->provider_user_id)->not->toBeEmpty();
});

it('belongs to the correct user', function () {
    $user = User::factory()->create();

    $identity = AuthIdentity::factory()->create([
        'user_id' => $user->id,
    ]);

    expect($identity->user->is($user))->toBeTrue();
});

it('retrieves authentication identities belonging to a user', function () {
    $user = User::factory()->create();

    $identity = AuthIdentity::factory()->create([
        'user_id' => $user->id,
    ]);

    AuthIdentity::factory()->create();

    expect($user->authIdentities)->toHaveCount(1)
        ->and($user->authIdentities->first()->is($identity))
        ->toBeTrue();
});

it('supports users without external authentication identities', function () {
    $user = User::factory()->create();

    expect($user->authIdentities)->toBeEmpty();
});

it('supports external identities for passwordless users', function () {
    $user = User::factory()->withoutPassword()->create();

    $identity = AuthIdentity::factory()->create([
        'user_id' => $user->id,
    ]);

    expect($identity->user->password)->toBeNull()
        ->and($identity->provider)->toBe(AuthProvider::Google);
});

it('rejects linking the same provider identity to multiple users', function () {
    $identity = AuthIdentity::factory()->create();

    expect(fn () => AuthIdentity::factory()->create([
        'provider' => $identity->provider,
        'provider_user_id' => $identity->provider_user_id,
    ]))->toThrow(QueryException::class);
});

it('rejects multiple identities from the same provider for one user', function () {
    $identity = AuthIdentity::factory()->create();

    expect(fn () => AuthIdentity::factory()->create([
        'user_id' => $identity->user_id,
        'provider' => AuthProvider::Google,
    ]))->toThrow(QueryException::class);
});

it('rejects unsupported authentication providers at database level', function () {
    $identity = AuthIdentity::factory()->create();

    expect(fn () => DB::table('auth_identities')
        ->where('id', $identity->id)
        ->update([
            'provider' => 'unsupported',
        ]))->toThrow(QueryException::class);
});

it('protects authentication identity fields from mass assignment', function () {
    $identity = new AuthIdentity;

    expect($identity->isFillable('user_id'))->toBeFalse()
        ->and($identity->isFillable('provider'))->toBeFalse()
        ->and($identity->isFillable('provider_user_id'))->toBeFalse();
});

it('deletes authentication identities when their user is deleted', function () {
    $identity = AuthIdentity::factory()->create();

    $identity->user->delete();

    expect(AuthIdentity::query()->find($identity->id))->toBeNull();
});

it('rejects authentication identities without an existing user', function () {
    expect(fn () => AuthIdentity::factory()->create([
        'user_id' => 999999999,
    ]))->toThrow(QueryException::class);
});
