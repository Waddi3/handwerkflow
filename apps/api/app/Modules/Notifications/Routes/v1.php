<?php

declare(strict_types=1);

use App\Modules\Companies\Http\Middleware\PreventCompanyResponseCaching;
use App\Modules\Notifications\Http\Controllers\NotificationController;
use Illuminate\Support\Facades\Route;

Route::middleware(['auth:sanctum', PreventCompanyResponseCaching::class, 'throttle:60,1,notifications'])
    ->prefix('companies/{company}/notifications')
    ->name('companies.notifications.')
    ->group(function (): void {
        Route::get('/', [NotificationController::class, 'index'])->name('index');
        Route::get('/unread-count', [NotificationController::class, 'unreadCount'])->name('unread-count');
        Route::post('/read-all', [NotificationController::class, 'readAll'])->name('read-all');
        Route::post('/{notification}/read', [NotificationController::class, 'read'])->name('read');
    });
