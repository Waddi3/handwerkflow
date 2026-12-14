<?php

declare(strict_types=1);

namespace App\Modules\Auth\Http\Controllers;

use App\Models\User;
use App\Modules\Auth\Actions\ResolveGoogleUserAction;
use App\Modules\Auth\Support\GoogleLinkConfirmation;
use GuzzleHttp\Exception\GuzzleException;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Validation\ValidationException;
use Laravel\Socialite\Facades\Socialite;
use Laravel\Socialite\Two\InvalidStateException;
use Laravel\Socialite\Two\User as GoogleUser;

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
            || ($context['expires_at'] ?? 0) <= now()->timestamp
        ) {
            return redirect()->away(
                $frontendUrl.'/login?oauth=invalid_session',
            );
        }

        $currentUser = Auth::guard('web')->user();

        $intent = $context['intent'] ?? null;
        $passwordFingerprint = $context['password_fingerprint'] ?? null;

        if ($intent === 'link') {
            if (
                ! $currentUser instanceof User
                || $currentUser->public_id !== ($context['user_id'] ?? null)
                || ! $currentUser->hasVerifiedEmail()
                || ! GoogleLinkConfirmation::matches(
                    $currentUser,
                    $passwordFingerprint,
                )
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

        $path = $intent === 'link'
            ? '/app/profile'
            : '/login';

        if ($request->has('error')) {
            $request->session()->forget('state');

            return redirect()->away(
                $frontendUrl.$path.'?oauth=provider_error',
            );
        }

        try {
            $googleUser = Socialite::driver('google')->user();

            if (! $googleUser instanceof GoogleUser) {
                return redirect()->away(
                    $frontendUrl.$path.'?oauth=provider_error',
                );
            }

            $user = $action->execute(
                $googleUser,
                $currentUser instanceof User ? $currentUser : null,
                is_string($passwordFingerprint)
                    ? $passwordFingerprint
                    : null,
            );
        } catch (InvalidStateException) {
            return redirect()->away(
                $frontendUrl.$path.'?oauth=invalid_state',
            );
        } catch (ValidationException) {
            return redirect()->away(
                $frontendUrl.$path.'?oauth=account_conflict',
            );
        } catch (GuzzleException) {
            return redirect()->away(
                $frontendUrl.$path.'?oauth=provider_error',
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
