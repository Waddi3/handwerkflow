<?php

declare(strict_types=1);

use App\Modules\Companies\Http\Middleware\PreventCompanyResponseCaching;
use App\Modules\WorkReports\Http\Controllers\WorkReportAttachmentController;
use Illuminate\Support\Facades\Route;

Route::middleware(['auth:sanctum', PreventCompanyResponseCaching::class])
    ->prefix('companies/{company}/work-reports/{report}/attachments')
    ->name('companies.work-reports.attachments.')
    ->group(function (): void {
        Route::get('/', [WorkReportAttachmentController::class, 'index'])->name('index');
        Route::post('/', [WorkReportAttachmentController::class, 'store'])
            ->middleware('throttle:20,1,work-report-attachment-write')->name('store');
        Route::get('/{attachment}/download', [WorkReportAttachmentController::class, 'download'])
            ->middleware('throttle:60,1,work-report-attachment-download')->name('download');
        Route::delete('/{attachment}', [WorkReportAttachmentController::class, 'remove'])
            ->middleware('throttle:20,1,work-report-attachment-write')->name('remove');
    });
