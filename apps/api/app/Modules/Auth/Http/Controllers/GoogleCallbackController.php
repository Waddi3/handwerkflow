<?php

declare(strict_types=1);

namespace App\Modules\Auth\Http\Controllers;

use App\Models\User;
use App\Modules\Auth\Actions\ResolveGoogleUserAction;
use GuzzleHttp\Exception\GuzzleException;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Validation\ValidationException;
use Laravel\Socialite\Facades\Socialite;
use Laravel\Socialite\Two\InvalidStateException;

class GoogleCallbackController
{
    public function __invoke(
        Request $request,
        ResolveGoogleUserAction $action,
    ): RedirectResponse {
        $context = $request->session()->pull('google_oauth');

        $frontendUrl = rtrim(
            (string) config('auth.frontend_url'),
            '/',
        );

        if (
            ! is_array($context)
            || ($context['expires_at'] ?? 0) < now()->timestamp
        ) {
            return redirect()->away(
                $frontendUrl.'/login?oauth=invalid_session',
            );
        }

        $currentUser = Auth::guard('web')->user();

        $intent = $context['intent'] ?? null;

        if ($intent === 'link') {
            if (
                ! $currentUser instanceof User
                || $currentUser->public_id !== ($context['user_id'] ?? null)
                || ! $currentUser->hasVerifiedEmail()
            ) {
                return redirect()->away(
                    $frontendUrl.'/login?oauth=invalid_session',
                );
            }
        } elseif ($intent !== 'login' || $currentUser !== null) {
            return redirect()->away(
                $frontendUrl.'/login?oauth=invalid_session',
            );
        }

        try {
            $googleUser = Socialite::driver('google')->user();

            $user = $action->execute(
                $googleUser,
                $currentUser instanceof User ? $currentUser : null,
            );
        } catch (InvalidStateException) {
            return redirect()->away(
                $frontendUrl.'/login?oauth=invalid_state',
            );
        } catch (ValidationException) {
            $path = $intent === 'link'
                ? '/app/profile'
                : '/login';

            return redirect()->away(
                $frontendUrl.$path.'?oauth=account_conflict',
            );
        } catch (GuzzleException) {
            return redirect()->away(
                $frontendUrl.'/login?oauth=provider_error',
            );
        }

        if ($intent === 'link') {
            return redirect()->away(
                $frontendUrl.'/app/profile?oauth=linked',
            );
        }

        Auth::guard('web')->login($user);

        $request->session()->regenerate();

        return redirect()->away($frontendUrl.'/app');
    }
}
