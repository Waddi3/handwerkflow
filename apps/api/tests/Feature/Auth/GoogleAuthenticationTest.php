<?php

use App\Models\User;
use App\Modules\Auth\Actions\ResolveGoogleUserAction;
use App\Modules\Auth\Enums\AuthProvider;
use App\Modules\Auth\Models\AuthIdentity;
use App\Modules\Auth\Support\GoogleLinkConfirmation;
use Illuminate\Auth\Notifications\VerifyEmail;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Notification;
use Illuminate\Validation\ValidationException;
use Laravel\Socialite\Contracts\Provider;
use Laravel\Socialite\Facades\Socialite;
use Laravel\Socialite\Two\InvalidStateException;
use Laravel\Socialite\Two\User as GoogleUser;

uses(RefreshDatabase::class);

beforeEach(function () {
    Notification::fake();
    config([
        'services.google.client_id' => 'test-client-id',
        'services.google.client_secret' => 'test-client-secret',
        'auth.frontend_url' => 'http://127.0.0.1:5173',
    ]);
});

function fakeGoogleUser(
    string $email = 'max@example.com',
    string $id = 'google-user-123',
    bool $verified = true,
    ?string $hostedDomain = null,
): GoogleUser {
    return (new GoogleUser)
        ->setRaw([
            'sub' => $id,
            'email' => $email,
            'email_verified' => $verified,
            'given_name' => 'Max',
            'family_name' => 'Mustermann',
            'hd' => $hostedDomain,
        ])
        ->map([
            'id' => $id,
            'name' => 'Max Mustermann',
            'email' => $email,
        ]);
}

function mockGoogleCallback(GoogleUser $user): void
{
    $provider = Mockery::mock(Provider::class);

    $provider->shouldReceive('user')
        ->once()
        ->andReturn($user);

    Socialite::shouldReceive('driver')
        ->once()
        ->with('google')
        ->andReturn($provider);
}

function googleLoginContext(): array
{
    return [
        'intent' => 'login',
        'expires_at' => now()->addMinutes(10)->timestamp,
    ];
}

it('creates a verified passwordless user through Google', function () {
    $user = app(ResolveGoogleUserAction::class)
        ->execute(fakeGoogleUser('max@gmail.com'));

    expect($user->email)->toBe('max@gmail.com')
        ->and($user->password)->toBeNull()
        ->and($user->hasVerifiedEmail())->toBeTrue()
        ->and($user->isSuperAdmin())->toBeFalse()
        ->and($user->memberships()->count())->toBe(0)
        ->and($user->authIdentities()->count())->toBe(1);

    $this->assertDatabaseHas('auth_identities', [
        'user_id' => $user->getKey(),
        'provider' => 'google',
        'provider_user_id' => 'google-user-123',
    ]);
});

it('recognizes existing users by their Google identity', function () {
    $action = app(ResolveGoogleUserAction::class);

    $first = $action->execute(fakeGoogleUser());

    $second = $action->execute(
        fakeGoogleUser('changed@example.com'),
    );

    expect($second->is($first))->toBeTrue()
        ->and($second->email)->toBe('max@example.com');

    $this->assertDatabaseCount('users', 1);
});

it('rejects unverified Google email addresses', function () {
    expect(fn () => app(ResolveGoogleUserAction::class)
        ->execute(fakeGoogleUser(verified: false)))
        ->toThrow(ValidationException::class);

    $this->assertDatabaseCount('users', 0);
});

it('does not automatically link existing email accounts', function () {
    User::factory()->create([
        'email' => 'max@example.com',
    ]);

    expect(fn () => app(ResolveGoogleUserAction::class)
        ->execute(fakeGoogleUser()))
        ->toThrow(ValidationException::class);

    $this->assertDatabaseCount('auth_identities', 0);
});

it('links Google to an existing verified account', function () {
    $user = User::factory()->create([
        'email' => 'max@example.com',
    ]);

    $resolved = app(ResolveGoogleUserAction::class)
        ->execute(
            fakeGoogleUser(),
            $user,
            GoogleLinkConfirmation::fingerprint($user),
        );

    expect($resolved->is($user))->toBeTrue()
        ->and($user->authIdentities()->count())->toBe(1);

    $this->assertDatabaseCount('users', 1);
});

it('rejects linking when Google email does not match', function () {
    $user = User::factory()->create([
        'email' => 'different@example.com',
    ]);

    expect(fn () => app(ResolveGoogleUserAction::class)
        ->execute(
            fakeGoogleUser(),
            $user,
            GoogleLinkConfirmation::fingerprint($user),
        ))
        ->toThrow(ValidationException::class);
});

it('rejects linking to an unverified local account', function () {
    $user = User::factory()->unverified()->create([
        'email' => 'max@example.com',
    ]);

    expect(fn () => app(ResolveGoogleUserAction::class)
        ->execute(
            fakeGoogleUser(),
            $user,
            GoogleLinkConfirmation::fingerprint($user),
        ))
        ->toThrow(ValidationException::class);
});

it('rejects Google identities belonging to another user', function () {
    AuthIdentity::factory()->create([
        'provider' => AuthProvider::Google,
        'provider_user_id' => 'google-user-123',
    ]);

    $user = User::factory()->create([
        'email' => 'max@example.com',
    ]);

    expect(fn () => app(ResolveGoogleUserAction::class)
        ->execute(
            fakeGoogleUser(),
            $user,
            GoogleLinkConfirmation::fingerprint($user),
        ))
        ->toThrow(ValidationException::class);
});

it('rejects adding a second Google identity', function () {
    $user = User::factory()->create([
        'email' => 'max@example.com',
    ]);

    AuthIdentity::factory()->create([
        'user_id' => $user->getKey(),
        'provider_user_id' => 'another-google-id',
    ]);

    expect(fn () => app(ResolveGoogleUserAction::class)
        ->execute(
            fakeGoogleUser(),
            $user,
            GoogleLinkConfirmation::fingerprint($user),
        ))
        ->toThrow(ValidationException::class);
});

it('redirects guests to Google authentication', function () {
    $provider = Mockery::mock(Provider::class);

    $provider->shouldReceive('redirect')
        ->once()
        ->andReturn(
            redirect()->away('https://accounts.google.com/test'),
        );

    Socialite::shouldReceive('driver')
        ->once()
        ->with('google')
        ->andReturn($provider);

    $this->get('/auth/google/redirect')
        ->assertRedirect('https://accounts.google.com/test')
        ->assertSessionHas('google_oauth.intent', 'login');
});

it('authenticates users after a successful Google callback', function () {
    mockGoogleCallback(fakeGoogleUser());

    $this->withSession([
        'google_oauth' => googleLoginContext(),
    ])->get('/auth/google/callback')
        ->assertRedirect('http://127.0.0.1:5173/app');

    $this->assertAuthenticated('web');

    $this->assertDatabaseHas('users', [
        'email' => 'max@example.com',
    ]);
});

it('rejects callbacks without OAuth session context', function () {
    $this->get('/auth/google/callback')
        ->assertRedirect(
            'http://127.0.0.1:5173/login?oauth=invalid_session',
        );

    $this->assertGuest('web');
});

it('rejects expired OAuth session context', function () {
    $this->withSession([
        'google_oauth' => [
            'intent' => 'login',
            'expires_at' => now()->subMinute()->timestamp,
        ],
    ])->get('/auth/google/callback')
        ->assertRedirect(
            'http://127.0.0.1:5173/login?oauth=invalid_session',
        );

    $this->assertGuest('web');
});

it('rejects invalid OAuth state', function () {
    $provider = Mockery::mock(Provider::class);

    $provider->shouldReceive('user')
        ->once()
        ->andThrow(new InvalidStateException);

    Socialite::shouldReceive('driver')
        ->once()
        ->with('google')
        ->andReturn($provider);

    $this->withSession([
        'google_oauth' => googleLoginContext(),
    ])->get('/auth/google/callback')
        ->assertRedirect(
            'http://127.0.0.1:5173/login?oauth=invalid_state',
        );

    $this->assertGuest('web');
});

it('requires authentication before linking Google', function () {
    $this->postJson('/auth/google/link', [
        'password' => 'password',
    ])->assertUnauthorized();
});

it('requires the correct password before linking Google', function () {
    $user = User::factory()->create();

    $this->actingAs($user, 'web')
        ->postJson('/auth/google/link', [
            'password' => 'incorrect-password',
        ])->assertUnprocessable();
});

it('starts secure linking after password confirmation', function () {
    $user = User::factory()->create();

    $provider = Mockery::mock(Provider::class);

    $provider->shouldReceive('redirect')
        ->once()
        ->andReturn(
            redirect()->away('https://accounts.google.com/test'),
        );

    Socialite::shouldReceive('driver')
        ->once()
        ->with('google')
        ->andReturn($provider);

    $this->actingAs($user, 'web')
        ->post('/auth/google/link', [
            'password' => 'password',
        ])
        ->assertRedirect('https://accounts.google.com/test')
        ->assertSessionHas('google_oauth.intent', 'link')
        ->assertSessionHas('google_oauth.user_id', $user->public_id);
});

it('completes secure Google account linking', function () {
    $user = User::factory()->create([
        'email' => 'max@example.com',
    ]);

    mockGoogleCallback(fakeGoogleUser());

    $this->actingAs($user, 'web')
        ->withSession([
            'google_oauth' => [
                'intent' => 'link',
                'user_id' => $user->public_id,
                'password_fingerprint' => GoogleLinkConfirmation::fingerprint($user),
                'expires_at' => now()->addMinutes(10)->timestamp,
            ],
        ])
        ->get('/auth/google/callback')
        ->assertRedirect(
            'http://127.0.0.1:5173/app/profile?oauth=linked',
        );

    expect($user->authIdentities()->count())->toBe(1);

    $this->assertAuthenticatedAs($user, 'web');
});

it('rejects linking callbacks when the authenticated user changes', function () {
    $firstUser = User::factory()->create();
    $secondUser = User::factory()->create();

    $this->actingAs($secondUser, 'web')
        ->withSession([
            'google_oauth' => [
                'intent' => 'link',
                'user_id' => $firstUser->public_id,
                'expires_at' => now()->addMinutes(10)->timestamp,
            ],
        ])
        ->get('/auth/google/callback')
        ->assertRedirect(
            'http://127.0.0.1:5173/login?oauth=invalid_session',
        );

    $this->assertDatabaseCount('auth_identities', 0);
});

it('requires local verification for external Google email addresses', function () {
    $user = app(ResolveGoogleUserAction::class)
        ->execute(fakeGoogleUser());

    expect($user->hasVerifiedEmail())->toBeFalse()
        ->and($user->password)->toBeNull();

    Notification::assertSentTo(
        $user,
        VerifyEmail::class,
    );
});

it('trusts verified Google Workspace email addresses', function () {
    $user = app(ResolveGoogleUserAction::class)
        ->execute(fakeGoogleUser(
            email: 'max@company.example',
            hostedDomain: 'company.example',
        ));

    expect($user->hasVerifiedEmail())->toBeTrue();
});

it('rejects linking without password confirmation', function () {
    $user = User::factory()->create([
        'email' => 'max@example.com',
    ]);

    expect(fn () => app(ResolveGoogleUserAction::class)
        ->execute(fakeGoogleUser(), $user))
        ->toThrow(ValidationException::class);

    $this->assertDatabaseCount('auth_identities', 0);
});

it('rejects linking when the confirmed password has changed', function () {
    $user = User::factory()->create([
        'email' => 'max@example.com',
    ]);

    $fingerprint = GoogleLinkConfirmation::fingerprint($user);

    $user->forceFill([
        'password' => 'new-secure-password-123',
    ])->save();

    expect(fn () => app(ResolveGoogleUserAction::class)
        ->execute(fakeGoogleUser(), $user, $fingerprint))
        ->toThrow(ValidationException::class);

    $this->assertDatabaseCount('auth_identities', 0);
});

it('rejects stale Google linking callbacks', function () {
    $user = User::factory()->create();

    $fingerprint = GoogleLinkConfirmation::fingerprint($user);

    $user->forceFill([
        'password' => 'new-secure-password-123',
    ])->save();

    $this->actingAs($user, 'web')
        ->withSession([
            'google_oauth' => [
                'intent' => 'link',
                'user_id' => $user->public_id,
                'password_fingerprint' => $fingerprint,
                'expires_at' => now()->addMinutes(10)->timestamp,
            ],
        ])
        ->get('/auth/google/callback')
        ->assertRedirect(
            'http://127.0.0.1:5173/login?oauth=invalid_session',
        );

    $this->assertDatabaseCount('auth_identities', 0);
});

it('returns a Google authorization URL for SPA requests', function () {
    $user = User::factory()->create();

    $provider = Mockery::mock(Provider::class);

    $provider->shouldReceive('redirect')
        ->once()
        ->andReturn(
            redirect()->away('https://accounts.google.com/test'),
        );

    Socialite::shouldReceive('driver')
        ->once()
        ->with('google')
        ->andReturn($provider);

    $this->actingAs($user, 'web')
        ->postJson('/auth/google/link', [
            'password' => 'password',
        ])
        ->assertOk()
        ->assertJsonPath('success', true)
        ->assertJsonPath(
            'data.redirect_url',
            'https://accounts.google.com/test',
        )
        ->assertSessionHas(
            'google_oauth.password_fingerprint',
        );
});

it('handles denied Google authorization safely', function () {
    Socialite::shouldReceive('driver')->never();

    $this->withSession([
        'google_oauth' => googleLoginContext(),
    ])->get('/auth/google/callback?error=access_denied')
        ->assertRedirect(
            'http://127.0.0.1:5173/login?oauth=provider_error',
        );

    $this->assertGuest('web');
    $this->assertDatabaseCount('auth_identities', 0);
});
