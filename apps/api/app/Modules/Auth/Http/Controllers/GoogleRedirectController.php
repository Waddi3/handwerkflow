<?php

declare(strict_types=1);

namespace App\Modules\Auth\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Laravel\Socialite\Facades\Socialite;
use Symfony\Component\HttpFoundation\RedirectResponse;

class GoogleRedirectController
{
    public function __invoke(Request $request): RedirectResponse
    {
        abort_if(Auth::guard('web')->check(), 403);

        abort_unless(
            filled(config('services.google.client_id'))
            && filled(config('services.google.client_secret')),
            503,
        );

        $request->session()->put('google_oauth', [
            'intent' => 'login',
            'expires_at' => now()->addMinutes(10)->timestamp,
        ]);

        return Socialite::driver('google')->redirect();
    }
}
