<?php

declare(strict_types=1);

namespace App\Modules\Auth\Http\Controllers;

use App\Modules\Auth\Http\Requests\ForgotPasswordRequest;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Password;

class ForgotPasswordController
{
    public function __invoke(
        ForgotPasswordRequest $request,
    ): JsonResponse {
        abort_unless($request->hasSession(), 403);

        Password::sendResetLink([
            'email' => $request->string('email')->toString(),
            fn ($query) => $query->whereNotNull('password'),
        ]);

        return response()->json([
            'success' => true,
            'message' => 'If an eligible account exists, a password reset link will be sent.',
            'data' => null,
        ]);
    }
}
