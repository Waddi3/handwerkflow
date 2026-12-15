<?php

declare(strict_types=1);

namespace Database\Factories;

use App\Modules\Companies\Models\Company;
use App\Modules\Customers\Enums\CustomerType;
use App\Modules\Customers\Models\Customer;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<Customer> */
class CustomerFactory extends Factory
{
    protected $model = Customer::class;

    /** @return array<string, mixed> */
    public function definition(): array
    {
        return [
            'company_id' => Company::factory(),
            'type' => CustomerType::Individual,
            'first_name' => fake()->firstName(),
            'last_name' => fake()->lastName(),
            'business_name' => null,
            'email' => fake()->safeEmail(),
            'phone' => null,
            'archived_at' => null,
        ];
    }

    public function business(): static
    {
        return $this->state(fn (): array => [
            'type' => CustomerType::Business,
            'business_name' => fake()->company(),
            'first_name' => null,
            'last_name' => null,
        ]);
    }

    public function archived(): static
    {
        return $this->state(fn (): array => ['archived_at' => now()]);
    }
}
