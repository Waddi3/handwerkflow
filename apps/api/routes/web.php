<?php

use App\Modules\Auth\Http\Controllers\GoogleCallbackController;
use App\Modules\Auth\Http\Controllers\GoogleLinkController;
use App\Modules\Auth\Http\Controllers\GoogleRedirectController;
use Illuminate\Support\Facades\Route;

Route::get('/', function () {
    return response()->json([
        'name' => 'HandwerkFlow API',
        'status' => 'running',
    ]);
});

Route::prefix('auth/google')
    ->name('auth.google.')
    ->group(function (): void {
        Route::get('/redirect', GoogleRedirectController::class)
            ->middleware('throttle:10,1')
            ->name('redirect');

        Route::get('/callback', GoogleCallbackController::class)
            ->middleware('throttle:20,1')
            ->name('callback');

        Route::post('/link', GoogleLinkController::class)
            ->middleware(['auth:web', 'throttle:5,1'])
            ->name('link');
    });
