<?php

declare(strict_types=1);

namespace App\Modules\Auth\Actions;

use App\Models\User;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Validation\ValidationException;

class RegisterUserAction
{
    public function execute(
        string $firstName,
        string $lastName,
        string $email,
        string $password,
    ): User {
        try {
            return User::query()->create([
                'first_name' => $firstName,
                'last_name' => $lastName,
                'email' => $email,
                'password' => $password,
            ]);
        } catch (UniqueConstraintViolationException $exception) {
            if (User::query()->where('email', $email)->exists()) {
                throw ValidationException::withMessages([
                    'email' => __('validation.unique', [
                        'attribute' => 'email',
                    ]),
                ]);
            }

            throw $exception;
        }
    }
}
