<?php

declare(strict_types=1);

use App\Modules\Companies\Http\Middleware\PreventCompanyResponseCaching;
use App\Modules\Customers\Http\Controllers\CustomerAddressController;
use App\Modules\Customers\Http\Controllers\CustomerController;
use Illuminate\Support\Facades\Route;

Route::middleware(['auth:sanctum', PreventCompanyResponseCaching::class])
    ->prefix('companies/{company}/customers')
    ->name('companies.customers.')
    ->group(function (): void {
        Route::get('/', [CustomerController::class, 'index'])->name('index');
        Route::post('/', [CustomerController::class, 'store'])
            ->middleware('throttle:30,1')->name('store');
        Route::get('/{customer}', [CustomerController::class, 'show'])->name('show');
        Route::put('/{customer}', [CustomerController::class, 'update'])
            ->middleware('throttle:30,1')->name('update');
        Route::post('/{customer}/archive', [CustomerController::class, 'archive'])
            ->middleware('throttle:30,1')->name('archive');
        Route::post('/{customer}/restore', [CustomerController::class, 'restore'])
            ->middleware('throttle:30,1')->name('restore');

        Route::prefix('{customer}/addresses')->name('addresses.')->group(function (): void {
            Route::get('/', [CustomerAddressController::class, 'index'])->name('index');
            Route::post('/', [CustomerAddressController::class, 'store'])
                ->middleware('throttle:30,1')->name('store');
            Route::get('/{address}', [CustomerAddressController::class, 'show'])->name('show');
            Route::put('/{address}', [CustomerAddressController::class, 'update'])
                ->middleware('throttle:30,1')->name('update');
            Route::post('/{address}/archive', [CustomerAddressController::class, 'archive'])
                ->middleware('throttle:30,1')->name('archive');
            Route::post('/{address}/restore', [CustomerAddressController::class, 'restore'])
                ->middleware('throttle:30,1')->name('restore');
        });
    });
