<?php

use App\Models\User;
use Illuminate\Auth\Notifications\ResetPassword;
use Illuminate\Auth\Notifications\VerifyEmail;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Facades\URL;

uses(RefreshDatabase::class);

beforeEach(function () {
    Notification::fake();

    config([
        'sanctum.stateful' => ['127.0.0.1:5173'],
    ]);

    $this->withHeaders([
        'Origin' => 'http://127.0.0.1:5173',
        'Accept' => 'application/json',
    ]);
});

function verificationUrl(User $user, int $minutes = 60): string
{
    return URL::temporarySignedRoute(
        'api.v1.auth.verification.verify',
        now()->addMinutes($minutes),
        [
            'id' => $user->public_id,
            'hash' => sha1($user->getEmailForVerification()),
        ],
    );
}

function resetPasswordPayload(User $user, string $token): array
{
    return [
        'email' => $user->email,
        'token' => $token,
        'password' => 'NewSecurePassword123!',
        'password_confirmation' => 'NewSecurePassword123!',
    ];
}

// Email Verification

it('sends an email verification notification after registration', function () {
    $this->postJson('/api/v1/auth/register', [
        'first_name' => 'Max',
        'last_name' => 'Mustermann',
        'email' => 'max@example.com',
        'password' => 'SecurePassword123!',
        'password_confirmation' => 'SecurePassword123!',
    ])->assertCreated();

    $user = User::query()
        ->where('email', 'max@example.com')
        ->firstOrFail();

    Notification::assertSentTo($user, VerifyEmail::class);
});

it('verifies an email using a valid signed URL', function () {
    $user = User::factory()->unverified()->create();

    $this->getJson(verificationUrl($user))
        ->assertOk();

    expect($user->fresh()->hasVerifiedEmail())->toBeTrue();

    $this->assertGuest('web');
});

it('rejects expired verification URLs', function () {
    $user = User::factory()->unverified()->create();

    $this->getJson(verificationUrl($user, -1))
        ->assertForbidden();

    expect($user->fresh()->hasVerifiedEmail())->toBeFalse();
});

it('rejects unsigned verification URLs', function () {
    $user = User::factory()->unverified()->create();

    $url = route('api.v1.auth.verification.verify', [
        'id' => $user->public_id,
        'hash' => sha1($user->email),
    ]);

    $this->getJson($url)->assertForbidden();

    expect($user->fresh()->hasVerifiedEmail())->toBeFalse();
});

it('rejects verification links after an email address changes', function () {
    $user = User::factory()->unverified()->create();

    $url = verificationUrl($user);

    $user->update([
        'email' => 'changed@example.com',
    ]);

    $this->getJson($url)->assertForbidden();

    expect($user->fresh()->hasVerifiedEmail())->toBeFalse();
});

it('handles repeated email verification safely', function () {
    $user = User::factory()->create();

    $verifiedAt = $user->email_verified_at;

    $this->getJson(verificationUrl($user))
        ->assertOk();

    expect($user->fresh()->email_verified_at->equalTo($verifiedAt))
        ->toBeTrue();
});

it('resends verification notifications to unverified users', function () {
    $user = User::factory()->unverified()->create();

    $this->actingAs($user, 'web')
        ->postJson('/api/v1/auth/email/verification-notification')
        ->assertOk();

    Notification::assertSentTo($user, VerifyEmail::class);
});

it('does not resend verification notifications to verified users', function () {
    $user = User::factory()->create();

    $this->actingAs($user, 'web')
        ->postJson('/api/v1/auth/email/verification-notification')
        ->assertOk();

    Notification::assertNothingSent();
});

it('rejects unauthenticated verification resend requests', function () {
    $this->postJson('/api/v1/auth/email/verification-notification')
        ->assertUnauthorized();
});

// Forgot Password

it('sends password reset notifications to eligible users', function () {
    $user = User::factory()->create([
        'email' => 'max@example.com',
    ]);

    $this->postJson('/api/v1/auth/forgot-password', [
        'email' => ' MAX@EXAMPLE.COM ',
    ])->assertOk();

    Notification::assertSentTo($user, ResetPassword::class);
});

it('keeps new password reset credentials out of the HTTP URL query', function () {
    $user = User::factory()->create(['email' => 'max+security@example.com']);

    $this->postJson('/api/v1/auth/forgot-password', [
        'email' => $user->email,
    ])->assertOk();

    Notification::assertSentTo($user, ResetPassword::class, function (ResetPassword $notification) use ($user): bool {
        $url = $notification->toMail($user)->actionUrl;
        expect($url)->toBeString();
        expect(parse_url($url, PHP_URL_QUERY))->toBeNull();
        expect(parse_url($url, PHP_URL_PATH))->toBe('/reset-password');
        $fragment = parse_url($url, PHP_URL_FRAGMENT);
        expect($fragment)->toBeString();
        parse_str($fragment, $fields);
        expect($fields['email'])->toBe($user->email);
        expect($fields['token'])->toBe($notification->token);

        return true;
    });
});

it('does not reveal whether an email address exists', function () {
    $user = User::factory()->create();

    $existing = $this->postJson('/api/v1/auth/forgot-password', [
        'email' => $user->email,
    ])->assertOk();

    $unknown = $this->postJson('/api/v1/auth/forgot-password', [
        'email' => 'unknown@example.com',
    ])->assertOk();

    expect($unknown->json())->toBe($existing->json());
});

it('does not send password reset links to passwordless users', function () {
    $user = User::factory()->withoutPassword()->create();

    $this->postJson('/api/v1/auth/forgot-password', [
        'email' => $user->email,
    ])->assertOk();

    Notification::assertNothingSent();
});

it('rejects forgot password requests without a stateful session', function () {
    $this->withHeaders([
        'Origin' => 'https://untrusted.example',
    ])->postJson('/api/v1/auth/forgot-password', [
        'email' => 'max@example.com',
    ])->assertForbidden();
});

// Reset Password

it('resets passwords using valid tokens', function () {
    $user = User::factory()->create();

    $token = Password::createToken($user);

    $this->postJson(
        '/api/v1/auth/reset-password',
        resetPasswordPayload($user, $token),
    )->assertOk();

    expect(
        Hash::check(
            'NewSecurePassword123!',
            $user->fresh()->password,
        ),
    )->toBeTrue();

    $this->assertGuest('web');
});

it('rejects invalid password reset tokens', function () {
    $user = User::factory()->create();

    $this->postJson(
        '/api/v1/auth/reset-password',
        resetPasswordPayload($user, 'invalid-token'),
    )->assertUnprocessable();
});

it('rejects expired password reset tokens', function () {
    $user = User::factory()->create();

    $token = Password::createToken($user);

    DB::table('password_reset_tokens')
        ->where('email', $user->email)
        ->update([
            'created_at' => now()->subHours(2),
        ]);

    $this->postJson(
        '/api/v1/auth/reset-password',
        resetPasswordPayload($user, $token),
    )->assertUnprocessable();
});

it('prevents password reset token reuse', function () {
    $user = User::factory()->create();

    $token = Password::createToken($user);

    $payload = resetPasswordPayload($user, $token);

    $this->postJson('/api/v1/auth/reset-password', $payload)
        ->assertOk();

    $this->postJson('/api/v1/auth/reset-password', $payload)
        ->assertUnprocessable();
});

it('rejects password resets for passwordless accounts', function () {
    $user = User::factory()->withoutPassword()->create();

    $token = Password::createToken($user);

    $this->postJson(
        '/api/v1/auth/reset-password',
        resetPasswordPayload($user, $token),
    )->assertUnprocessable();

    expect($user->fresh()->password)->toBeNull();
});

it('revokes existing access tokens and sessions after password reset', function () {
    $user = User::factory()->create();

    $user->createToken('test-device');

    DB::table('sessions')->insert([
        'id' => 'old-test-session',
        'user_id' => $user->getKey(),
        'payload' => '',
        'last_activity' => now()->timestamp,
    ]);

    $token = Password::createToken($user);

    $this->postJson(
        '/api/v1/auth/reset-password',
        resetPasswordPayload($user, $token),
    )->assertOk();

    expect($user->tokens()->count())->toBe(0);

    $this->assertDatabaseMissing('sessions', [
        'id' => 'old-test-session',
    ]);
});

it('rejects weak passwords during password reset', function () {
    $user = User::factory()->create();

    $token = Password::createToken($user);

    $payload = array_replace(
        resetPasswordPayload($user, $token),
        [
            'password' => 'short',
            'password_confirmation' => 'short',
        ],
    );

    $this->postJson('/api/v1/auth/reset-password', $payload)
        ->assertUnprocessable();
});
