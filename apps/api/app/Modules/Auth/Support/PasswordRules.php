<?php

declare(strict_types=1);

namespace App\Modules\Auth\Support;

use Closure;
use Illuminate\Validation\Rules\Password;

final class PasswordRules
{
    /**
     * @return list<string|Password|Closure>
     */
    public static function newPassword(): array
    {
        return [
            'required',
            'string',
            'confirmed',
            'max:72',
            Password::min(12),

            function (
                string $attribute,
                mixed $value,
                Closure $fail,
            ): void {
                if (is_string($value) && strlen($value) > 72) {
                    $fail('The password must not exceed 72 bytes.');
                }
            },
        ];
    }
}
