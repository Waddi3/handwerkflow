<?php

declare(strict_types=1);

use App\Modules\Auth\Http\Middleware\PreventAuthResponseCaching;
use App\Modules\Users\Http\Controllers\PersonalSettingsController;
use Illuminate\Support\Facades\Route;

Route::middleware(['auth:sanctum', PreventAuthResponseCaching::class])
    ->prefix('account/settings')
    ->name('account.settings.')
    ->group(function (): void {
        Route::get('/', [PersonalSettingsController::class, 'show'])->name('show');
        Route::put('/profile', [PersonalSettingsController::class, 'updateProfile'])
            ->middleware('throttle:30,1,personal-settings')->name('profile.update');
        Route::put('/preferences', [PersonalSettingsController::class, 'updatePreferences'])
            ->middleware('throttle:30,1,personal-settings')->name('preferences.update');
    });
