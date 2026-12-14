<?php

declare(strict_types=1);

namespace App\Modules\Auth\Http\Controllers;

use App\Modules\Auth\Actions\RegisterUserAction;
use App\Modules\Auth\Http\Requests\RegisterRequest;
use App\Modules\Auth\Http\Resources\UserResource;
use App\Shared\Http\Responses\ApiResponse;
use Illuminate\Auth\Events\Registered;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Auth;

class RegisterController
{
    public function __invoke(
        RegisterRequest $request,
        RegisterUserAction $action,
    ): JsonResponse {
        abort_unless($request->hasSession(), 403);
        abort_if(Auth::guard('web')->check(), 403);

        $user = $action->execute(
            firstName: $request->string('first_name')->toString(),
            lastName: $request->string('last_name')->toString(),
            email: $request->string('email')->toString(),
            password: $request->string('password')->toString(),
        );

        event(new Registered($user));

        Auth::guard('web')->login($user);

        $request->session()->regenerate();

        return ApiResponse::success(
            data: new UserResource($user),
            status: 201,
        );
    }
}
