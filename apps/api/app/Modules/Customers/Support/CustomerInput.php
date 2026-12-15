<?php

declare(strict_types=1);

namespace App\Modules\Customers\Support;

use App\Modules\Customers\Enums\CustomerType;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

final class CustomerInput
{
    /** @return array<string, mixed> */
    public static function profile(Request $request): array
    {
        $input = $request->validate([
            'type' => ['required', 'string', Rule::enum(CustomerType::class)],
            'first_name' => ['required_if:type,individual', 'nullable', 'string', 'max:100'],
            'last_name' => ['required_if:type,individual', 'nullable', 'string', 'max:100'],
            'business_name' => ['required_if:type,business', 'prohibited_unless:type,business', 'nullable', 'string', 'max:255'],
            'email' => ['nullable', 'string', 'email', 'max:255'],
            'phone' => ['nullable', 'string', 'max:50'],
        ]);

        // PUT replaces the editable profile; omitted optional fields are cleared.
        $profile = array_replace([
            'first_name' => null,
            'last_name' => null,
            'business_name' => null,
            'email' => null,
            'phone' => null,
        ], $input);

        if (is_string($profile['email'])) {
            $profile['email'] = mb_strtolower($profile['email']);
        }

        return $profile;
    }

    /** @return array<string, mixed> */
    public static function address(Request $request): array
    {
        $input = $request->validate([
            'label' => ['nullable', 'string', 'max:100'],
            'street' => ['required', 'string', 'max:255'],
            'house_number' => ['nullable', 'string', 'max:20'],
            'postal_code' => ['required', 'string', 'max:20'],
            'city' => ['required', 'string', 'max:255'],
            'country_code' => ['sometimes', 'required', 'string', 'regex:/^[A-Za-z]{2}$/'],
        ]);

        $address = array_replace([
            'label' => null,
            'house_number' => null,
            'country_code' => 'DE',
        ], $input);

        if (is_string($address['country_code'])) {
            $address['country_code'] = strtoupper($address['country_code']);
        }

        return $address;
    }
}
