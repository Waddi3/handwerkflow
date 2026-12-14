<?php

namespace Database\Factories;

use App\Models\User;
use App\Modules\Companies\Enums\CompanyStatus;
use App\Modules\Companies\Models\Company;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends Factory<Company>
 */
class CompanyFactory extends Factory
{
    protected $model = Company::class;

    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        $name = fake()->company();

        return [
            'name' => $name,
            'slug' => Str::limit(Str::slug($name), 80, '')
                .'-'.Str::lower(Str::random(12)),
            'email' => fake()->companyEmail(),
            'phone' => fake()->phoneNumber(),
            'street' => fake()->streetName(),
            'house_number' => fake()->buildingNumber(),
            'postal_code' => fake()->postcode(),
            'city' => fake()->city(),
            'country_code' => 'DE',
            'status' => CompanyStatus::Active,
        ];
    }

    public function suspended(): static
    {
        return $this->state(fn (): array => [
            'status' => CompanyStatus::Suspended,
            'suspended_at' => now(),
            'suspended_by' => User::factory(),
            'suspension_reason' => 'Test suspension reason.',
        ]);
    }
}
