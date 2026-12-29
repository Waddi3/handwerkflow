<?php

declare(strict_types=1);

namespace App\Demo;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Routing\Route;
use Illuminate\Support\Facades\Auth;
use Symfony\Component\HttpFoundation\Response;

final class DemoFence
{
    /** @param Closure(Request): Response $next */
    public function handle(Request $request, Closure $next): Response
    {
        if (! Sandbox::active()) {
            abort_if($request->headers->has('X-Demo-Visit') || config('database.connections.pgsql.database') === 'handwerkflow_demo', 403);

            return $next($request);
        }

        Sandbox::check();
        $route = $request->route();
        abort_unless($route instanceof Route, 403);
        $uri = $route->uri();
        if (in_array($uri, ['api/v1/public/demo', 'api/v1/health', 'sanctum/csrf-cookie', 'up'], true)) {
            return $next($request);
        }
        $allowed = in_array($uri, ['api/v1/auth/me', 'api/v1/workspaces', 'api/v1/workspaces/{company}', 'api/v1/public/demo/exit'], true)
            || (preg_match('~^api/v1/companies/\{company\}/(dashboard|appointments|customers|notifications|service-requests|technicians|work-orders|work-order-technicians|work-reports)(/|$)~D', $uri)
                && ! str_contains($uri, '/attachments'));
        abort_unless($allowed, 403);
        $user = Sandbox::identity($request);
        Auth::guard('sanctum')->setUser($user);
        try {
            return $next($request);
        } finally {
            Auth::forgetGuards();
        }
    }
}
