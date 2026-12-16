<?php

declare(strict_types=1);

namespace App\Modules\ServiceRequests\Support;

use App\Modules\Companies\Models\Company;
use App\Modules\Customers\Support\CustomerAccess;
use Illuminate\Http\Request;

final class ServiceRequestInput
{
    /** @return array<string, mixed> */
    public static function internal(Request $request, Company $company, bool $snapshot): array
    {
        $data = $request->validate([
            'subject' => ['required', 'string', 'max:200'],
            'description' => ['required', 'string', 'max:5000'],
            'customer_id' => ['required', 'string', 'max:26'],
            'customer_address_id' => ['required', 'string', 'max:26'],
        ]);

        $customer = CustomerAccess::customer($company, $request->string('customer_id')->toString(), true);
        $address = CustomerAccess::address($customer, $request->string('customer_address_id')->toString(), true);

        CustomerAccess::requireActiveCustomer($customer);
        abort_if($address->isArchived(), 409, 'Restore the service location before using it.');

        $fields = [
            'subject' => $data['subject'],
            'description' => $data['description'],
            'customer_id' => $customer->getKey(),
            'customer_address_id' => $address->getKey(),
        ];

        if ($snapshot) {
            $fields = [
                ...$fields,
                'contact_name' => $customer->displayName(),
                'email' => $customer->email,
                'phone' => $customer->phone,
                'street' => $address->street,
                'house_number' => $address->house_number,
                'postal_code' => $address->postal_code,
                'city' => $address->city,
                'country_code' => $address->country_code,
            ];
        }

        return $fields;
    }

    /** @return array<string, mixed> */
    public static function publicSubmission(Request $request): array
    {
        $data = $request->validate([
            'contact_name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'string', 'email', 'max:255'],
            'phone' => ['nullable', 'string', 'max:50'],
            'street' => ['required', 'string', 'max:255'],
            'house_number' => ['required', 'string', 'max:20'],
            'postal_code' => ['required', 'string', 'max:20'],
            'city' => ['required', 'string', 'max:255'],
            'country_code' => ['sometimes', 'required', 'string', 'regex:/^[A-Za-z]{2}$/'],
            'subject' => ['required', 'string', 'max:200'],
            'description' => ['required', 'string', 'max:5000'],
        ]);

        // Use a fixed key order for repeat-submission checks.
        return [
            'contact_name' => $data['contact_name'],
            'email' => mb_strtolower($request->string('email')->toString()),
            'phone' => $data['phone'] ?? null,
            'street' => $data['street'],
            'house_number' => $data['house_number'],
            'postal_code' => $data['postal_code'],
            'city' => $data['city'],
            'country_code' => strtoupper($request->string('country_code', 'DE')->toString()),
            'subject' => $data['subject'],
            'description' => $data['description'],
        ];
    }
}
