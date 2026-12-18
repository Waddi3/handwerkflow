<?php

declare(strict_types=1);

namespace App\Shared\Http\Validation;

use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

final class SettingsInput
{
    /**
     * Reject extra fields rather than silently accepting attempts to change
     * account identity, roles, company slugs or administrative state.
     *
     * @param  array<string, list<string>>  $rules
     * @return array<string, mixed>
     */
    public static function validate(Request $request, array $rules): array
    {
        if (array_diff(array_keys($request->all()), array_keys($rules)) !== []) {
            throw ValidationException::withMessages([
                'settings' => ['Unexpected settings fields.'],
            ]);
        }

        return $request->validate($rules);
    }
}
