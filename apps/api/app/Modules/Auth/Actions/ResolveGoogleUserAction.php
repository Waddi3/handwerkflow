<?php

declare(strict_types=1);

namespace App\Modules\Auth\Actions;

use App\Models\User;
use App\Modules\Auth\Enums\AuthProvider;
use App\Modules\Auth\Models\AuthIdentity;
use App\Modules\Auth\Support\GoogleLinkConfirmation;
use Illuminate\Auth\Events\Registered;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Laravel\Socialite\Two\User as GoogleUser;
use Symfony\Component\Mailer\Exception\TransportExceptionInterface;

class ResolveGoogleUserAction
{
    public function execute(
        GoogleUser $googleUser,
        ?User $authenticatedUser = null,
        ?string $passwordFingerprint = null,
    ): User {
        $raw = $googleUser->getRaw();

        $providerId = (string) $googleUser->getId();

        $email = User::normalizeEmail(
            (string) $googleUser->getEmail(),
        );

        if (
            $providerId === ''
            || strlen($providerId) > 255
            || strlen($email) > 255
            || ! filter_var($email, FILTER_VALIDATE_EMAIL)
            || ($raw['email_verified'] ?? false) !== true
        ) {
            throw ValidationException::withMessages([
                'google' => 'A verified Google email is required.',
            ]);
        }

        $hostedDomain = $raw['hd'] ?? null;

        $authoritativeEmail = str_ends_with($email, '@gmail.com')
            || (
                is_string($hostedDomain)
                && trim($hostedDomain) !== ''
            );

        try {
            $user = DB::transaction(function () use (
                $googleUser,
                $authenticatedUser,
                $passwordFingerprint,
                $providerId,
                $email,
                $raw,
                $authoritativeEmail,
            ): User {
                $linkedUser = null;

                if ($authenticatedUser !== null) {
                    $linkedUser = User::query()
                        ->lockForUpdate()
                        ->findOrFail($authenticatedUser->getKey());

                    if (
                        ! $linkedUser->hasVerifiedEmail()
                        || $linkedUser->email !== $email
                        || ! GoogleLinkConfirmation::matches(
                            $linkedUser,
                            $passwordFingerprint,
                        )
                    ) {
                        throw ValidationException::withMessages([
                            'google' => 'This Google account cannot be linked.',
                        ]);
                    }
                }

                $identity = AuthIdentity::query()
                    ->where('provider', AuthProvider::Google->value)
                    ->where('provider_user_id', $providerId)
                    ->first();

                if ($identity !== null) {
                    $user = $identity->user()->firstOrFail();

                    if (
                        $linkedUser !== null
                        && ! $user->is($linkedUser)
                    ) {
                        throw ValidationException::withMessages([
                            'google' => 'This Google account is already linked.',
                        ]);
                    }

                    return $user;
                }

                if ($linkedUser !== null) {
                    $user = $linkedUser;

                    if ($user->authIdentities()
                        ->where('provider', AuthProvider::Google->value)
                        ->exists()
                    ) {
                        throw ValidationException::withMessages([
                            'google' => 'This Google account cannot be linked.',
                        ]);
                    }
                } else {
                    if (User::query()->where('email', $email)->exists()) {
                        throw ValidationException::withMessages([
                            'google' => 'Sign in using your existing account before linking Google.',
                        ]);
                    }

                    $firstName = trim((string) (
                        $raw['given_name']
                        ?? $googleUser->getName()
                        ?? 'Google'
                    ));

                    $lastName = trim((string) (
                        $raw['family_name'] ?? ''
                    ));

                    $user = User::query()->create([
                        'first_name' => Str::substr(
                            $firstName !== '' ? $firstName : 'Google',
                            0,
                            100,
                        ),
                        'last_name' => Str::substr($lastName, 0, 100),
                        'email' => $email,
                        'password' => null,
                    ]);

                    if ($authoritativeEmail) {
                        $user->markEmailAsVerified();
                    }
                }

                $identity = new AuthIdentity;

                $identity->forceFill([
                    'provider' => AuthProvider::Google,
                    'provider_user_id' => $providerId,
                ]);

                $user->authIdentities()->save($identity);

                return $user;
            });
        } catch (UniqueConstraintViolationException) {
            throw ValidationException::withMessages([
                'google' => 'This Google account cannot be linked.',
            ]);
        }

        if ($user->wasRecentlyCreated && ! $user->hasVerifiedEmail()) {
            try {
                event(new Registered($user));
            } catch (TransportExceptionInterface $exception) {
                report($exception);
            }
        }

        return $user;
    }
}
