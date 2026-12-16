<?php

declare(strict_types=1);

use App\Modules\Companies\Http\Middleware\PreventCompanyResponseCaching;
use App\Modules\WorkReports\Http\Controllers\WorkReportController;
use Illuminate\Support\Facades\Route;

Route::middleware(['auth:sanctum', PreventCompanyResponseCaching::class])
    ->prefix('companies/{company}/work-reports')
    ->name('companies.work-reports.')
    ->group(function (): void {
        Route::get('/', [WorkReportController::class, 'index'])->name('index');
        Route::get('/{report}', [WorkReportController::class, 'show'])->name('show');
        Route::post('/', [WorkReportController::class, 'store'])
            ->middleware('throttle:30,1,work-report-write')->name('store');
        Route::put('/{report}', [WorkReportController::class, 'update'])
            ->middleware('throttle:30,1,work-report-write')->name('update');
        Route::post('/{report}/transitions/{action}', [WorkReportController::class, 'transition'])
            ->whereIn('action', ['submit', 'request_changes', 'approve', 'void'])
            ->middleware('throttle:30,1,work-report-write')->name('transition');
    });
