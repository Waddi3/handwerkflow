<?php

use App\Modules\Auth\Http\Controllers\GoogleCallbackController;
use App\Modules\Auth\Http\Controllers\GoogleLinkController;
use App\Modules\Auth\Http\Controllers\GoogleRedirectController;
use App\Modules\Auth\Http\Middleware\PreventAuthResponseCaching;
use Illuminate\Support\Facades\Route;

Route::get('/', function () {
    return response()->json([
        'name' => 'HandwerkFlow API',
        'status' => 'running',
    ]);
});

Route::prefix('auth/google')
    ->name('auth.google.')
    ->middleware(PreventAuthResponseCaching::class)
    ->group(function (): void {
        Route::get('/redirect', GoogleRedirectController::class)
            ->middleware('throttle:auth.google.redirect')
            ->name('redirect');

        Route::get('/callback', GoogleCallbackController::class)
            ->middleware('throttle:auth.google.callback')
            ->name('callback');

        Route::post('/link', GoogleLinkController::class)
            ->middleware([
                'auth:web',
                'throttle:auth.google.link',
            ])
            ->name('link');
    });
