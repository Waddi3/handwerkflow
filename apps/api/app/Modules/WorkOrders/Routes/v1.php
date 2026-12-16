<?php

declare(strict_types=1);

use App\Modules\Companies\Http\Middleware\PreventCompanyResponseCaching;
use App\Modules\WorkOrders\Http\Controllers\WorkOrderController;
use Illuminate\Support\Facades\Route;

Route::middleware(['auth:sanctum', PreventCompanyResponseCaching::class])
    ->prefix('companies/{company}')
    ->name('companies.work-orders.')
    ->group(function (): void {
        Route::get('/work-order-technicians', [WorkOrderController::class, 'technicians'])->name('technicians');
        Route::get('/work-orders', [WorkOrderController::class, 'index'])->name('index');
        Route::post('/work-orders', [WorkOrderController::class, 'store'])
            ->middleware('throttle:30,1,work-order-write')->name('store');
        Route::get('/work-orders/{workOrder}', [WorkOrderController::class, 'show'])->name('show');
        Route::put('/work-orders/{workOrder}', [WorkOrderController::class, 'update'])
            ->middleware('throttle:30,1,work-order-write')->name('update');
        Route::put('/work-orders/{workOrder}/assignment', [WorkOrderController::class, 'assign'])
            ->middleware('throttle:30,1,work-order-write')->name('assignment');
        Route::post('/work-orders/{workOrder}/transitions/{action}', [WorkOrderController::class, 'transition'])
            ->whereIn('action', ['start', 'hold', 'resume', 'cancel'])
            ->middleware('throttle:30,1,work-order-write')->name('transition');
    });
