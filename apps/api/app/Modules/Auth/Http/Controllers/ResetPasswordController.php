<?php

declare(strict_types=1);

namespace App\Modules\Auth\Http\Controllers;

use App\Models\User;
use App\Modules\Auth\Http\Requests\ResetPasswordRequest;
use Illuminate\Auth\Events\PasswordReset;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class ResetPasswordController
{
    public function __invoke(
        ResetPasswordRequest $request,
    ): JsonResponse {
        abort_unless($request->hasSession(), 403);

        $status = DB::transaction(function () use ($request): string {
            return Password::reset(
                [
                    'email' => $request->string('email')->toString(),
                    'password' => $request->string('password')->toString(),
                    'password_confirmation' => $request
                        ->string('password_confirmation')
                        ->toString(),
                    'token' => $request->string('token')->toString(),
                    fn ($query) => $query
                        ->whereNotNull('password')
                        ->lockForUpdate(),
                ],
                function (User $user, string $password): void {
                    $user->forceFill([
                        'password' => $password,
                        'remember_token' => Str::random(60),
                    ])->save();

                    DB::table('sessions')
                        ->where('user_id', $user->getKey())
                        ->delete();

                    $user->tokens()->delete();

                    DB::afterCommit(
                        fn () => event(new PasswordReset($user)),
                    );
                },
            );
        });

        if ($status !== Password::PASSWORD_RESET) {
            throw ValidationException::withMessages([
                'email' => __('passwords.token'),
            ]);
        }

        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return response()->json([
            'success' => true,
            'message' => 'Password reset successfully.',
            'data' => null,
        ]);
    }
}
