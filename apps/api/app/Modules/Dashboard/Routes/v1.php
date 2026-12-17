<?php

declare(strict_types=1);

use App\Modules\Companies\Http\Middleware\PreventCompanyResponseCaching;
use App\Modules\Dashboard\Http\Controllers\DashboardController;
use Illuminate\Support\Facades\Route;

Route::middleware(['auth:sanctum', PreventCompanyResponseCaching::class, 'throttle:60,1,dashboard'])
    ->group(function (): void {
        Route::get('/platform/dashboard', [DashboardController::class, 'platform'])
            ->name('platform.dashboard');

        Route::get('/companies/{company}/dashboard', [DashboardController::class, 'workspace'])
            ->name('companies.dashboard');
    });
