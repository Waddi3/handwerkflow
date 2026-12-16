<?php

declare(strict_types=1);

use App\Modules\Companies\Http\Middleware\PreventCompanyResponseCaching;
use App\Modules\Scheduling\Http\Controllers\AppointmentController;
use Illuminate\Support\Facades\Route;

Route::middleware(['auth:sanctum', PreventCompanyResponseCaching::class])
    ->prefix('companies/{company}/appointments')
    ->name('companies.appointments.')
    ->group(function (): void {
        Route::get('/', [AppointmentController::class, 'index'])->name('index');
        Route::get('/{appointment}', [AppointmentController::class, 'show'])->name('show');
        Route::post('/', [AppointmentController::class, 'store'])
            ->middleware('throttle:30,1,appointment-write')->name('store');
        Route::post('/{appointment}/reschedule', [AppointmentController::class, 'reschedule'])
            ->middleware('throttle:30,1,appointment-write')->name('reschedule');
        Route::post('/{appointment}/cancel', [AppointmentController::class, 'cancel'])
            ->middleware('throttle:30,1,appointment-write')->name('cancel');
    });
