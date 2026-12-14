<?php

namespace Database\Factories;

use App\Modules\Companies\Enums\CompanyRole;
use App\Modules\Companies\Models\CompanyMembership;
use App\Modules\Companies\Models\CompanyMembershipRole;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<CompanyMembershipRole>
 */
class CompanyMembershipRoleFactory extends Factory
{
    protected $model = CompanyMembershipRole::class;

    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'company_membership_id' => CompanyMembership::factory(),
            'role' => CompanyRole::Technician,
        ];
    }

    public function companyAdmin(): static
    {
        return $this->state(fn (): array => [
            'role' => CompanyRole::CompanyAdmin,
        ]);
    }

    public function dispatcher(): static
    {
        return $this->state(fn (): array => [
            'role' => CompanyRole::Dispatcher,
        ]);
    }

    public function technician(): static
    {
        return $this->state(fn (): array => [
            'role' => CompanyRole::Technician,
        ]);
    }
}
