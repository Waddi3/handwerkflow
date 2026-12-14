<?php

declare(strict_types=1);

namespace App\Modules\Auth\Http\Controllers;

use App\Shared\Http\Responses\ApiResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Symfony\Component\HttpFoundation\Response;

class LogoutController
{
    public function __invoke(Request $request): Response
    {
        abort_unless($request->hasSession(), 403);

        Auth::guard('web')->logout();

        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return ApiResponse::noContent();
    }
}
