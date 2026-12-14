<?php

declare(strict_types=1);

namespace App\Modules\Auth\Http\Controllers;

use App\Models\User;
use App\Modules\Auth\Http\Requests\LoginRequest;
use App\Modules\Auth\Http\Resources\UserResource;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Auth;
use Illuminate\Validation\ValidationException;

class LoginController
{
    public function __invoke(LoginRequest $request): JsonResponse
    {
        abort_unless($request->hasSession(), 403);
        abort_if(Auth::guard('web')->check(), 403);

        $password = $request->string('password')->toString();

        if (
            strlen($password) > 72
            || ! Auth::guard('web')->attempt([
                'email' => $request->string('email')->toString(),
                'password' => $password,
            ])
        ) {
            throw ValidationException::withMessages([
                'email' => __('auth.failed'),
            ]);
        }

        $request->session()->regenerate();

        $user = Auth::guard('web')->user();

        abort_unless($user instanceof User, 401);

        return response()->json([
            'success' => true,
            'message' => null,
            'data' => new UserResource($user),
        ]);
    }
}
