<?php

declare(strict_types=1);

namespace App\Modules\Auth\Providers;

use App\Models\User;
use App\Modules\Auth\Support\AuthRateLimits;
use App\Shared\Mail\TransactionalMail;
use Illuminate\Auth\Notifications\ResetPassword;
use Illuminate\Auth\Notifications\VerifyEmail;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Support\Facades\URL;
use Illuminate\Support\ServiceProvider;

class AuthServiceProvider extends ServiceProvider
{
    public function boot(): void
    {
        AuthRateLimits::register();
        VerifyEmail::createUrlUsing(function (User $user): string {
            return URL::temporarySignedRoute(
                'api.v1.auth.verification.verify',
                now()->addMinutes(60),
                [
                    'id' => $user->public_id,
                    'hash' => sha1($user->getEmailForVerification()),
                ],
            );
        });

        VerifyEmail::toMailUsing(
            fn (User $user, string $url): MailMessage => TransactionalMail::notification(
                'verification',
                $url,
                $user->preferred_locale,
            ),
        );

        $resetUrl = static function (User $user, string $token): string {
            $frontendUrl = rtrim(
                (string) config('auth.frontend_url'),
                '/',
            );

            return $frontendUrl.'/reset-password#'.http_build_query([
                'token' => $token,
                'email' => $user->email,
            ]);
        };

        ResetPassword::createUrlUsing($resetUrl);

        ResetPassword::toMailUsing(
            fn (User $user, string $token): MailMessage => TransactionalMail::notification(
                'reset',
                $resetUrl($user, $token),
                $user->preferred_locale,
                ['minutes' => (int) config('auth.passwords.'.config('auth.defaults.passwords').'.expire')],
            ),
        );
    }
}
