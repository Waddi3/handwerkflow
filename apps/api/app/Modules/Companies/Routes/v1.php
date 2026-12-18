<?php

declare(strict_types=1);

use App\Modules\Companies\Http\Controllers\CompanyInvitationController;
use App\Modules\Companies\Http\Controllers\CompanyMemberController;
use App\Modules\Companies\Http\Controllers\CompanySettingsController;
use App\Modules\Companies\Http\Controllers\PlatformCompanyController;
use App\Modules\Companies\Http\Controllers\WorkspaceController;
use App\Modules\Companies\Http\Middleware\PreventCompanyResponseCaching;
use Illuminate\Support\Facades\Route;

Route::middleware(['auth:sanctum', PreventCompanyResponseCaching::class])
    ->group(function (): void {
        Route::get('/workspaces', [WorkspaceController::class, 'index'])
            ->name('workspaces.index');

        Route::get('/workspaces/{company}', [WorkspaceController::class, 'show'])
            ->name('workspaces.show');

        Route::post('/invitations/accept', [CompanyInvitationController::class, 'accept'])
            ->middleware('throttle:10,1')
            ->name('invitations.accept');

        Route::prefix('platform/companies')->name('platform.companies.')->group(function (): void {
            Route::get('/', [PlatformCompanyController::class, 'index'])->name('index');

            Route::post('/', [PlatformCompanyController::class, 'store'])
                ->middleware('throttle:10,1')
                ->name('store');

            Route::get('/{company}', [PlatformCompanyController::class, 'show'])->name('show');

            Route::put('/{company}', [PlatformCompanyController::class, 'update'])->name('update');

            Route::post('/{company}/suspend', [PlatformCompanyController::class, 'suspend'])
                ->middleware('throttle:10,1')
                ->name('suspend');

            Route::post('/{company}/reactivate', [PlatformCompanyController::class, 'reactivate'])
                ->middleware('throttle:10,1')
                ->name('reactivate');

            Route::prefix('{company}/invitations')->name('invitations.')->group(function (): void {
                Route::get('/', [CompanyInvitationController::class, 'index'])->name('index');
                Route::post('/', [CompanyInvitationController::class, 'store'])
                    ->middleware('throttle:10,1')->name('store');
                Route::post('/{invitation}/resend', [CompanyInvitationController::class, 'resend'])
                    ->middleware('throttle:10,1')->name('resend');
                Route::post('/{invitation}/revoke', [CompanyInvitationController::class, 'revoke'])
                    ->middleware('throttle:10,1')->name('revoke');
            });
        });

        Route::get('/companies/{company}/settings', [CompanySettingsController::class, 'show'])
            ->name('companies.settings.show');
        Route::put('/companies/{company}/settings', [CompanySettingsController::class, 'update'])
            ->middleware('throttle:30,1,company-settings')->name('companies.settings.update');

        Route::prefix('companies/{company}/members')->name('companies.members.')
            ->group(function (): void {
                Route::get('/', [CompanyMemberController::class, 'index'])->name('index');
                Route::get('/{membership}', [CompanyMemberController::class, 'show'])->name('show');
                Route::put('/{membership}/roles', [CompanyMemberController::class, 'updateRoles'])
                    ->middleware('throttle:30,1')->name('roles.update');
                Route::post('/{membership}/deactivate', [CompanyMemberController::class, 'deactivate'])
                    ->middleware('throttle:30,1')->name('deactivate');
                Route::post('/{membership}/reactivate', [CompanyMemberController::class, 'reactivate'])
                    ->middleware('throttle:30,1')->name('reactivate');
            });

        Route::prefix('companies/{company}/invitations')->name('companies.invitations.')
            ->group(function (): void {
                Route::get('/', [CompanyInvitationController::class, 'index'])->name('index');
                Route::post('/', [CompanyInvitationController::class, 'store'])
                    ->middleware('throttle:10,1')->name('store');
                Route::post('/{invitation}/resend', [CompanyInvitationController::class, 'resend'])
                    ->middleware('throttle:10,1')->name('resend');
                Route::post('/{invitation}/revoke', [CompanyInvitationController::class, 'revoke'])
                    ->middleware('throttle:10,1')->name('revoke');
            });
    });
