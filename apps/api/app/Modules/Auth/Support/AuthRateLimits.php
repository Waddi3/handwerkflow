<?php

declare(strict_types=1);

namespace App\Modules\Auth\Support;

use App\Models\User;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;

final class AuthRateLimits
{
    public static function register(): void
    {
        RateLimiter::for(
            'auth.register',
            fn (Request $request): Limit => Limit::perMinute(5)
                ->by(self::ipKey($request)),
        );

        RateLimiter::for(
            'auth.login',
            fn (Request $request): array => self::emailLimits(
                $request,
                perIp: 20,
                perEmail: 15,
                perPair: 5,
            ),
        );

        RateLimiter::for(
            'auth.password.email',
            fn (Request $request): array => self::emailLimits(
                $request,
                perIp: 10,
                perEmail: 5,
                perPair: 3,
            ),
        );

        RateLimiter::for(
            'auth.password.reset',
            fn (Request $request): array => self::emailLimits(
                $request,
                perIp: 15,
                perEmail: 10,
                perPair: 5,
            ),
        );

        RateLimiter::for(
            'auth.verification.verify',
            fn (Request $request): Limit => Limit::perMinute(10)
                ->by(self::ipKey($request)),
        );

        RateLimiter::for(
            'auth.verification.send',
            fn (Request $request): array => self::userLimits(
                $request,
                perIp: 15,
                perUser: 3,
            ),
        );

        RateLimiter::for(
            'auth.google.redirect',
            fn (Request $request): Limit => Limit::perMinute(10)
                ->by(self::ipKey($request)),
        );

        RateLimiter::for(
            'auth.google.callback',
            fn (Request $request): Limit => Limit::perMinute(20)
                ->by(self::ipKey($request)),
        );

        RateLimiter::for(
            'auth.google.link',
            fn (Request $request): array => self::userLimits(
                $request,
                perIp: 20,
                perUser: 5,
            ),
        );
    }

    private static function ipKey(Request $request): string
    {
        return 'ip:'.($request->ip() ?? 'unknown');
    }

    /**
     * @return list<Limit>
     */
    private static function emailLimits(
        Request $request,
        int $perIp,
        int $perEmail,
        int $perPair,
    ): array {
        $ipKey = self::ipKey($request);

        $limits = [
            Limit::perMinute($perIp)->by($ipKey),
        ];

        $email = $request->input('email');

        if (
            ! is_string($email)
            || trim($email) === ''
            || strlen($email) > 1024
        ) {
            return $limits;
        }

        $emailKey = hash(
            'sha256',
            User::normalizeEmail($email),
        );

        $limits[] = Limit::perMinute($perEmail)
            ->by('email:'.$emailKey);

        $limits[] = Limit::perMinute($perPair)
            ->by('pair:'.$emailKey.':'.$ipKey);

        return $limits;
    }

    /**
     * @return list<Limit>
     */
    private static function userLimits(
        Request $request,
        int $perIp,
        int $perUser,
    ): array {
        $limits = [
            Limit::perMinute($perIp)
                ->by(self::ipKey($request)),
        ];

        $user = $request->user('web');

        if ($user instanceof User) {
            $limits[] = Limit::perMinute($perUser)
                ->by('user:'.$user->getKey());
        }

        return $limits;
    }
}
