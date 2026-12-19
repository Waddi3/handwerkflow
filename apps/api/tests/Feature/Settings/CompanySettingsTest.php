<?php

declare(strict_types=1);

namespace Tests\Feature\Settings;

use App\Models\User;
use App\Modules\Companies\Enums\CompanyRole;
use App\Modules\Companies\Enums\CompanyStatus;
use App\Modules\Companies\Enums\MembershipStatus;
use App\Modules\Companies\Models\Company;
use App\Modules\Companies\Models\CompanyMembership;
use App\Modules\Companies\Models\CompanyMembershipRole;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class CompanySettingsTest extends TestCase
{
    use RefreshDatabase;

    public function test_settings_require_verified_active_company_administrator_membership(): void
    {
        $company = Company::factory()->create();
        $path = $this->path($company);
        $input = $this->profile();

        $this->getJson($path)->assertUnauthorized();
        $this->putJson($path, $input)->assertUnauthorized();

        $platform = User::factory()->superAdmin()->create();
        $this->actingAs($platform, 'sanctum')->getJson($path)->assertNotFound();
        $this->putJson($path, $input)->assertNotFound();

        foreach ([CompanyRole::Dispatcher, CompanyRole::Technician] as $role) {
            $worker = User::factory()->create();
            $this->grant($worker, $company, $role);
            $this->actingAs($worker, 'sanctum')->getJson($path)->assertForbidden();
            $this->putJson($path, $input)->assertForbidden();
        }

        $inactive = User::factory()->create();
        $this->grant($inactive, $company, CompanyRole::CompanyAdmin, MembershipStatus::Inactive);
        $this->actingAs($inactive, 'sanctum')->getJson($path)->assertNotFound();
        $this->putJson($path, $input)->assertNotFound();

        $unverified = User::factory()->unverified()->create();
        $this->grant($unverified, $company, CompanyRole::CompanyAdmin);
        $this->actingAs($unverified, 'sanctum')->getJson($path)->assertForbidden();
        $this->putJson($path, $input)->assertForbidden();
    }

    public function test_administrator_can_read_and_update_only_selected_company_profile(): void
    {
        $company = Company::factory()->create(['name' => 'Original GmbH']);
        $other = Company::factory()->create(['name' => 'Other GmbH']);
        $admin = User::factory()->create();
        $this->grant($admin, $company, CompanyRole::CompanyAdmin);
        $this->grant($admin, $other, CompanyRole::CompanyAdmin);

        $this->actingAs($admin, 'sanctum')->getJson($this->path($company))
            ->assertOk()
            ->assertHeader('Cache-Control', 'no-store, private')
            ->assertJsonPath('data.id', $company->public_id)
            ->assertJsonPath('data.name', 'Original GmbH')
            ->assertJsonPath('data.slug', $company->slug)
            ->assertJsonMissingPath('data.suspension_reason')
            ->assertJsonMissingPath('data.suspended_by');

        $this->putJson($this->path($company), $this->profile())
            ->assertOk()
            ->assertJsonPath('data.name', 'Nordwerk Service GmbH')
            ->assertJsonPath('data.email', 'office@example.test')
            ->assertJsonPath('data.country_code', 'DE')
            ->assertJsonPath('data.slug', $company->slug)
            ->assertJsonPath('data.phone', null);

        $company->refresh();
        $this->assertSame('Nordwerk Service GmbH', $company->name);
        $this->assertSame('Musterstraße', $company->street);
        $this->assertSame('Other GmbH', $other->refresh()->name);
        $this->assertSame(CompanyStatus::Active, $company->status);

        // Workspace label and the existing public link reflect the new profile.
        $this->getJson('/api/v1/workspaces/'.$company->public_id)
            ->assertOk()->assertJsonPath('data.company.name', 'Nordwerk Service GmbH');
        $this->getJson('/api/v1/public/companies/'.$company->slug.'/service-requests')
            ->assertOk()
            ->assertJsonPath('data.name', 'Nordwerk Service GmbH')
            ->assertJsonPath('data.email', 'office@example.test')
            ->assertJsonMissingPath('data.street');
    }

    public function test_administrator_of_one_company_cannot_read_or_change_another_company(): void
    {
        $company = Company::factory()->create();
        $other = Company::factory()->create(['name' => 'Private GmbH']);
        $admin = User::factory()->create();
        $this->grant($admin, $company, CompanyRole::CompanyAdmin);

        $this->actingAs($admin, 'sanctum')->getJson($this->path($other))->assertNotFound();
        $this->putJson($this->path($other), $this->profile())->assertNotFound();
        $this->assertSame('Private GmbH', $other->refresh()->name);
    }

    public function test_company_settings_reject_extra_fields_and_invalid_input_without_partial_changes(): void
    {
        $company = Company::factory()->create(['name' => 'Unchanged GmbH']);
        $admin = User::factory()->create();
        $this->grant($admin, $company, CompanyRole::CompanyAdmin);
        $this->actingAs($admin, 'sanctum');
        $path = $this->path($company);
        $slug = $company->slug;

        $this->putJson($path, [
            ...$this->profile(),
            'slug' => 'changed-slug',
            'status' => 'suspended',
            'is_super_admin' => true,
        ])->assertUnprocessable()->assertJsonValidationErrors(['settings']);

        $this->putJson($path, [
            ...$this->profile(),
            'email' => 'invalid',
            'country_code' => 'DEU',
            'name' => '',
        ])->assertUnprocessable()->assertJsonValidationErrors(['email', 'country_code', 'name']);

        $missing = $this->profile();
        unset($missing['country_code'], $missing['phone']);
        $this->putJson($path, $missing)
            ->assertUnprocessable()->assertJsonValidationErrors(['country_code', 'phone']);

        $company->refresh();
        $this->assertSame('Unchanged GmbH', $company->name);
        $this->assertSame($slug, $company->slug);
        $this->assertSame(CompanyStatus::Active, $company->status);
        $this->assertFalse($admin->refresh()->isSuperAdmin());
    }

    public function test_suspended_company_settings_are_not_accessible_even_to_its_administrator(): void
    {
        $company = Company::factory()->suspended()->create();
        $admin = User::factory()->create();
        $this->grant($admin, $company, CompanyRole::CompanyAdmin);

        $this->actingAs($admin, 'sanctum')->getJson($this->path($company))->assertNotFound();
        $this->putJson($this->path($company), $this->profile())->assertNotFound();
    }

    public function test_role_and_membership_revocation_take_effect_without_a_new_login(): void
    {
        $company = Company::factory()->create(['name' => 'Original GmbH']);
        $other = Company::factory()->create();
        $admin = User::factory()->create();
        $this->grant($admin, $company, CompanyRole::CompanyAdmin);
        $this->grant($admin, $other, CompanyRole::CompanyAdmin);
        $membership = $admin->memberships()->where('company_id', $company->getKey())->firstOrFail();

        $this->actingAs($admin, 'sanctum')->getJson($this->path($company))->assertOk();
        // Simulate a committed change by another administrator while the session stays active.
        $membership->roles()->update(['role' => CompanyRole::Dispatcher->value]);
        $this->getJson($this->path($company))->assertForbidden();
        $this->putJson($this->path($company), $this->profile())->assertForbidden();

        $membership->forceFill(['status' => MembershipStatus::Inactive])->save();
        $this->getJson($this->path($company))->assertNotFound();
        $this->putJson($this->path($company), $this->profile())->assertNotFound();
        $this->getJson($this->path($other))->assertOk();
        $this->assertSame('Original GmbH', $company->refresh()->name);
    }

    private function path(Company $company): string
    {
        return '/api/v1/companies/'.$company->public_id.'/settings';
    }

    /** @return array<string, string|null> */
    private function profile(): array
    {
        return [
            'name' => 'Nordwerk Service GmbH',
            'email' => 'Office@Example.TEST',
            'phone' => null,
            'street' => 'Musterstraße',
            'house_number' => '15',
            'postal_code' => '20095',
            'city' => 'Hamburg',
            'country_code' => 'de',
        ];
    }

    private function grant(
        User $user,
        Company $company,
        CompanyRole $role,
        MembershipStatus $status = MembershipStatus::Active,
    ): void {
        $membership = CompanyMembership::factory()->for($user)->for($company)->create(['status' => $status]);
        CompanyMembershipRole::factory()->create([
            'company_membership_id' => $membership->getKey(),
            'role' => $role,
        ]);
    }
}
