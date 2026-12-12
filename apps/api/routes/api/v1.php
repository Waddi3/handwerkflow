<?php

declare(strict_types=1);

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
