<?php

declare(strict_types=1);

use Illuminate\Support\Facades\Route;
use Illuminate\Support\Str;

it('sets security headers on API responses including errors', function (string $method, string $path, int $status) {
    $response = $this->json($method, $path, []);

    $response->assertStatus($status)
        ->assertHeader('Referrer-Policy', 'no-referrer')
        ->assertHeader('X-Content-Type-Options', 'nosniff')
        ->assertHeader('X-Frame-Options', 'DENY')
        ->assertHeader('X-Robots-Tag', 'noindex, nofollow');

    expect($response->baseResponse->headers->hasCacheControlDirective('no-store'))->toBeTrue();
    expect($response->baseResponse->headers->hasCacheControlDirective('private'))->toBeTrue();
})->with([
    'success' => ['GET', '/api/v1', 200],
    'guest' => ['GET', '/api/v1/workspaces', 401],
    'invalid signature' => ['GET', '/api/v1/auth/email/verify/invalid/invalid', 403],
    'unknown route' => ['GET', '/api/v1/missing', 404],
    'wrong method' => ['POST', '/api/v1', 405],
    'invalid tracking input' => ['POST', '/api/v1/public/service-requests/track', 422],
]);

it('requires Sanctum authentication on every private module route', function () {
    $checked = 0;

    foreach (Route::getRoutes() as $route) {
        $uri = $route->uri();
        if (! Str::startsWith($uri, 'api/v1/')) {
            continue;
        }
        if ($uri === 'api/v1/health' || Str::startsWith($uri, ['api/v1/auth/', 'api/v1/public/'])) {
            continue;
        }

        expect($route->gatherMiddleware())->toContain('auth:sanctum');
        $checked++;
    }

    expect($checked)->toBeGreaterThan(0);
});
