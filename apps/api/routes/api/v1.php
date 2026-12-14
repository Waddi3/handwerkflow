<?php

declare(strict_types=1);

use App\Modules\Auth\Http\Controllers\CurrentUserController;
use App\Modules\Auth\Http\Controllers\LoginController;
use App\Modules\Auth\Http\Controllers\LogoutController;
use App\Modules\Auth\Http\Controllers\RegisterController;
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
    ->group(function (): void {
        Route::post('/register', RegisterController::class)
            ->middleware('throttle:5,1')
            ->name('register');

        Route::post('/login', LoginController::class)
            ->middleware('throttle:10,1')
            ->name('login');

        Route::post('/logout', LogoutController::class)
            ->middleware('auth:web')
            ->name('logout');

        Route::get('/me', CurrentUserController::class)
            ->middleware('auth:sanctum')
            ->name('me');
    });
