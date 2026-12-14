<?php

declare(strict_types=1);

use App\Modules\Auth\Http\Controllers\CurrentUserController;
use App\Modules\Auth\Http\Controllers\ForgotPasswordController;
use App\Modules\Auth\Http\Controllers\LoginController;
use App\Modules\Auth\Http\Controllers\LogoutController;
use App\Modules\Auth\Http\Controllers\RegisterController;
use App\Modules\Auth\Http\Controllers\ResendVerificationController;
use App\Modules\Auth\Http\Controllers\ResetPasswordController;
use App\Modules\Auth\Http\Controllers\VerifyEmailController;
use App\Modules\Auth\Http\Middleware\PreventAuthResponseCaching;
use App\Shared\Http\Controllers\HealthController;
use App\Shared\Http\Responses\ApiResponse;
use App\Shared\Routing\ModuleRouteRegistry;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Route;

Route::get('/', function (): JsonResponse {
    return ApiResponse::success(
        data: [
            'name' => 'HandwerkFlow API',
            'version' => 'v1',
            'status' => 'running',
        ],
    );
})->name('index');

Route::get('/health', HealthController::class)
    ->name('health');

ModuleRouteRegistry::registerV1();

Route::prefix('auth')
    ->name('auth.')
    ->middleware(PreventAuthResponseCaching::class)
    ->group(function (): void {
        Route::post('/register', RegisterController::class)
            ->middleware('throttle:auth.register')
            ->name('register');

        Route::post('/login', LoginController::class)
            ->middleware('throttle:auth.login')
            ->name('login');

        Route::post('/logout', LogoutController::class)
            ->middleware('auth:web')
            ->name('logout');

        Route::get('/me', CurrentUserController::class)
            ->middleware('auth:sanctum')
            ->name('me');

        Route::get('/email/verify/{id}/{hash}', VerifyEmailController::class)
            ->middleware([
                'signed',
                'throttle:auth.verification.verify',
            ])
            ->name('verification.verify');

        Route::post('/email/verification-notification', ResendVerificationController::class)
            ->middleware([
                'auth:web',
                'throttle:auth.verification.send',
            ])
            ->name('verification.send');

        Route::post('/forgot-password', ForgotPasswordController::class)
            ->middleware([
                'guest:web',
                'throttle:auth.password.email',
            ])
            ->name('password.email');

        Route::post('/reset-password', ResetPasswordController::class)
            ->middleware([
                'guest:web',
                'throttle:auth.password.reset',
            ])
            ->name('password.reset');
    });
