<?php

use App\Demo\DemoFence;
use App\Shared\Http\Exceptions\ApiExceptionRenderer;
use App\Shared\Http\Middleware\SecurityResponseHeaders;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->prepend(SecurityResponseHeaders::class);
        $middleware->statefulApi();
        $middleware->api(prepend: [DemoFence::class]);
        $middleware->web(prepend: [DemoFence::class]);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        // Cover exceptions rendered before or outside the normal route middleware.
        $exceptions->respond(
            fn (Response $response): Response => SecurityResponseHeaders::apply($response)
        );

        $exceptions->shouldRenderJsonWhen(
            fn (Request $request, Throwable $exception): bool => $request->is('api', 'api/*')
                || $request->expectsJson()
        );

        $exceptions->render(
            function (Throwable $exception, Request $request) {
                if (! $request->is('api', 'api/*')) {
                    return null;
                }

                return app(ApiExceptionRenderer::class)
                    ->render($exception);
            }
        );
    })
    ->create();
