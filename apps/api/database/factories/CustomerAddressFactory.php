<?php

declare(strict_types=1);

namespace Database\Factories;

use App\Modules\Customers\Models\Customer;
use App\Modules\Customers\Models\CustomerAddress;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<CustomerAddress> */
class CustomerAddressFactory extends Factory
{
    protected $model = CustomerAddress::class;

    /** @return array<string, mixed> */
    public function definition(): array
    {
        return [
            'customer_id' => Customer::factory(),
            'company_id' => fn (array $attributes) => Customer::query()->whereKey($attributes['customer_id'])->firstOrFail()->company_id,
            'label' => null,
            'street' => 'Musterstraße',
            'house_number' => '10',
            'postal_code' => '20095',
            'city' => 'Hamburg',
            'country_code' => 'DE',
            'archived_at' => null,
        ];
    }

    public function archived(): static
    {
        return $this->state(fn (): array => ['archived_at' => now()]);
    }
}
