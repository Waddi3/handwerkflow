<?php

declare(strict_types=1);

namespace App\Modules\Auth\Support;

use App\Models\User;

final class GoogleLinkConfirmation
{
    public static function fingerprint(User $user): ?string
    {
        if ($user->password === null) {
            return null;
        }

        return hash_hmac(
            'sha256',
            $user->password,
            (string) config('app.key'),
        );
    }

    public static function matches(
        User $user,
        mixed $fingerprint,
    ): bool {
        $currentFingerprint = self::fingerprint($user);

        return $currentFingerprint !== null
            && is_string($fingerprint)
            && hash_equals($currentFingerprint, $fingerprint);
    }
}
