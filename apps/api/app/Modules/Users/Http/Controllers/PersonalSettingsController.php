<?php

declare(strict_types=1);

namespace App\Modules\Users\Http\Controllers;

use App\Models\User;
use App\Modules\Auth\Http\Resources\UserResource;
use App\Shared\Http\Responses\ApiResponse;
use App\Shared\Http\Validation\SettingsInput;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class PersonalSettingsController
{
    public function show(Request $request): JsonResponse
    {
        return ApiResponse::success(data: new UserResource($this->verifiedUser($request)));
    }

    public function updateProfile(Request $request): JsonResponse
    {
        $actor = $this->verifiedUser($request);

        $fields = SettingsInput::validate($request, [
            'first_name' => ['required', 'string', 'max:100'],
            'last_name' => ['present', 'nullable', 'string', 'max:100'],
        ]);

        // Google accounts may have no family name. Preserve the non-null database column.
        $fields['last_name'] ??= '';

        $user = DB::transaction(function () use ($actor, $fields): User {
            $locked = $this->lockVerifiedUser($actor);
            $locked->update($fields);

            return $locked->refresh();
        });

        return ApiResponse::success(data: new UserResource($user));
    }

    public function updatePreferences(Request $request): JsonResponse
    {
        $actor = $this->verifiedUser($request);

        $fields = SettingsInput::validate($request, [
            'locale' => ['present', 'nullable', 'string', 'in:de,en'],
            'theme' => ['present', 'nullable', 'string', 'in:light,dark,system'],
        ]);

        $user = DB::transaction(function () use ($actor, $fields): User {
            $locked = $this->lockVerifiedUser($actor);
            $locked->forceFill([
                'preferred_locale' => $fields['locale'],
                'preferred_theme' => $fields['theme'],
            ])->save();

            return $locked->refresh();
        });

        return ApiResponse::success(data: new UserResource($user));
    }

    private function verifiedUser(Request $request): User
    {
        $user = $request->user();
        abort_unless($user instanceof User, 401);
        abort_unless($user->hasVerifiedEmail(), 403);

        return $user;
    }

    private function lockVerifiedUser(User $actor): User
    {
        $locked = User::query()->whereKey($actor->getKey())->lockForUpdate()->firstOrFail();
        abort_unless($locked->hasVerifiedEmail(), 403);

        return $locked;
    }
}
