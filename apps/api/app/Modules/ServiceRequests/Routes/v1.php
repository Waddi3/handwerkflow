<?php

declare(strict_types=1);

use App\Modules\Companies\Http\Middleware\PreventCompanyResponseCaching;
use App\Modules\ServiceRequests\Http\Controllers\PublicServiceRequestController;
use App\Modules\ServiceRequests\Http\Controllers\ServiceRequestController;
use Illuminate\Support\Facades\Route;

Route::middleware(['auth:sanctum', PreventCompanyResponseCaching::class])
    ->prefix('companies/{company}/service-requests')
    ->name('companies.service-requests.')
    ->group(function (): void {
        Route::get('/', [ServiceRequestController::class, 'index'])->name('index');
        Route::post('/', [ServiceRequestController::class, 'store'])
            ->middleware('throttle:30,1,service-request-write')->name('store');
        Route::get('/{serviceRequest}', [ServiceRequestController::class, 'show'])->name('show');
        Route::put('/{serviceRequest}', [ServiceRequestController::class, 'update'])
            ->middleware('throttle:30,1,service-request-write')->name('update');
        Route::post('/{serviceRequest}/transitions/{action}', [ServiceRequestController::class, 'transition'])
            ->whereIn('action', ['review', 'accept', 'reject', 'hold', 'resume', 'cancel', 'resolve', 'close'])
            ->middleware('throttle:30,1,service-request-write')->name('transition');
    });

Route::middleware(PreventCompanyResponseCaching::class)->prefix('public')->name('public.service-requests.')->group(function (): void {
    Route::get('/companies/{slug}/service-requests', [PublicServiceRequestController::class, 'company'])
        ->middleware('throttle:60,1,service-request-company')->name('company');
    Route::post('/companies/{slug}/service-requests', [PublicServiceRequestController::class, 'store'])
        ->middleware('throttle:10,1,service-request-submit')->name('submit');
    Route::post('/service-requests/track', [PublicServiceRequestController::class, 'track'])
        ->middleware('throttle:30,1,service-request-track')->name('track');
});
