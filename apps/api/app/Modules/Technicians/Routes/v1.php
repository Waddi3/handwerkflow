<?php

declare(strict_types=1);

use App\Modules\Companies\Http\Middleware\PreventCompanyResponseCaching;
use App\Modules\Technicians\Http\Controllers\TechnicianAvailabilityController;
use App\Modules\Technicians\Http\Controllers\TechnicianController;
use Illuminate\Support\Facades\Route;

Route::middleware(['auth:sanctum', PreventCompanyResponseCaching::class])
    ->prefix('companies/{company}/technicians')
    ->name('companies.technicians.')
    ->group(function (): void {
        Route::get('/', [TechnicianController::class, 'index'])->name('index');
        Route::get('/eligible-members', [TechnicianController::class, 'eligibleMembers'])->name('eligible-members');
        Route::get('/me', [TechnicianController::class, 'me'])->name('me');
        Route::post('/', [TechnicianController::class, 'store'])
            ->middleware('throttle:30,1,technician-write')->name('store');
        Route::get('/{technician}', [TechnicianController::class, 'show'])->name('show');
        Route::put('/{technician}', [TechnicianController::class, 'update'])
            ->middleware('throttle:30,1,technician-write')->name('update');
        Route::post('/{technician}/deactivate', [TechnicianController::class, 'deactivate'])
            ->middleware('throttle:30,1,technician-write')->name('deactivate');
        Route::post('/{technician}/reactivate', [TechnicianController::class, 'reactivate'])
            ->middleware('throttle:30,1,technician-write')->name('reactivate');
        Route::get('/{technician}/availability', [TechnicianAvailabilityController::class, 'show'])->name('availability');
        Route::put('/{technician}/working-hours', [TechnicianAvailabilityController::class, 'updateHours'])
            ->middleware('throttle:30,1,technician-write')->name('working-hours.update');
        Route::post('/{technician}/unavailability', [TechnicianAvailabilityController::class, 'storePeriod'])
            ->middleware('throttle:30,1,technician-write')->name('unavailability.store');
        Route::put('/{technician}/unavailability/{period}', [TechnicianAvailabilityController::class, 'updatePeriod'])
            ->middleware('throttle:30,1,technician-write')->name('unavailability.update');
        Route::post('/{technician}/unavailability/{period}/cancel', [TechnicianAvailabilityController::class, 'cancelPeriod'])
            ->middleware('throttle:30,1,technician-write')->name('unavailability.cancel');
    });
