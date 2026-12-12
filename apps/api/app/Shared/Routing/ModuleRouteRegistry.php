<?php

declare(strict_types=1);

namespace App\Shared\Routing;

use Illuminate\Support\Facades\Route;

final class ModuleRouteRegistry
{
    /**
     * Registered API v1 module route files.
     *
     * @var list<string>
     */
    private const API_V1_ROUTES = [];

    public static function registerV1(): void
    {
        foreach (self::API_V1_ROUTES as $routeFile) {
            Route::group(app_path($routeFile));
        }
    }
}
