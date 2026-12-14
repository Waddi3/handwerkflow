<?php

declare(strict_types=1);

namespace App\Modules\Auth\Http\Controllers;

use App\Models\User;
use Illuminate\Auth\Events\Verified;
use Illuminate\Http\JsonResponse;

class VerifyEmailController
{
    public function __invoke(string $id, string $hash): JsonResponse
    {
        $user = User::query()
            ->where('public_id', $id)
            ->firstOrFail();

        abort_unless(
            hash_equals(
                sha1($user->getEmailForVerification()),
                $hash,
            ),
            403,
        );

        if (! $user->hasVerifiedEmail()) {
            if ($user->markEmailAsVerified()) {
                event(new Verified($user));
            }
        }

        return response()->json([
            'success' => true,
            'message' => 'Email verified successfully.',
            'data' => null,
        ]);
    }
}
