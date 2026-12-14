<?php

declare(strict_types=1);

namespace App\Modules\Auth\Http\Controllers;

use App\Models\User;
use App\Modules\Auth\Support\GoogleLinkConfirmation;
use App\Shared\Http\Responses\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;
use Laravel\Socialite\Facades\Socialite;
use Symfony\Component\HttpFoundation\RedirectResponse;

class GoogleLinkController
{
    public function __invoke(
        Request $request,
    ): JsonResponse|RedirectResponse {
        $user = $request->user('web');

        abort_unless($user instanceof User, 401);
        abort_unless($user->hasVerifiedEmail(), 403);

        abort_unless(
            filled(config('services.google.client_id'))
            && filled(config('services.google.client_secret')),
            503,
        );

        $request->validate([
            'password' => ['required', 'string', 'max:72'],
        ]);

        $password = $request->string('password')->toString();

        if (
            $user->password === null
            || strlen($password) > 72
            || ! Hash::check($password, $user->password)
        ) {
            throw ValidationException::withMessages([
                'password' => 'The password is incorrect.',
            ]);
        }

        $request->session()->put('google_oauth', [
            'intent' => 'link',
            'user_id' => $user->public_id,
            'password_fingerprint' => GoogleLinkConfirmation::fingerprint($user),
            'expires_at' => now()->addMinutes(10)->timestamp,
        ]);

        $redirect = Socialite::driver('google')->redirect();

        if ($request->expectsJson()) {
            return ApiResponse::success(
                data: [
                    'redirect_url' => $redirect->getTargetUrl(),
                ],
            );
        }

        return $redirect;
    }
}
