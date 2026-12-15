<?php

declare(strict_types=1);

namespace Tests\Feature\Companies;

use App\Models\User;
use App\Modules\Companies\Enums\CompanyRole;
use App\Modules\Companies\Enums\CompanyStatus;
use App\Modules\Companies\Enums\MembershipStatus;
use App\Modules\Companies\Models\Company;
use App\Modules\Companies\Models\CompanyMembership;
use App\Modules\Companies\Models\CompanyMembershipRole;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class CompanyTeamManagementTest extends TestCase
{
    use RefreshDatabase;

    public function test_only_verified_active_company_administrators_can_manage_members(): void
    {
        $company = Company::factory()->create();
        $path = $this->membersPath($company);

        $this->getJson($path)->assertUnauthorized();

        $platform = User::factory()->create(['is_super_admin' => true]);
        $this->actingAs($platform, 'sanctum')->getJson($path)->assertNotFound();

        $dispatcher = User::factory()->create();
        $member = $this->membership($dispatcher, $company, [CompanyRole::Dispatcher]);
        $this->actingAs($dispatcher, 'sanctum')->getJson($path)->assertForbidden();
        $this->putJson($path.'/'.$member->public_id.'/roles', ['roles' => ['company_admin']])->assertForbidden();
        $this->postJson($path.'/'.$member->public_id.'/deactivate')->assertForbidden();
        $this->postJson($path.'/'.$member->public_id.'/reactivate')->assertForbidden();

        $unverified = User::factory()->unverified()->create();
        $this->membership($unverified, $company, [CompanyRole::CompanyAdmin]);
        $this->actingAs($unverified, 'sanctum')->getJson($path)->assertForbidden();

        $inactive = User::factory()->create();
        $this->membership($inactive, $company, [CompanyRole::CompanyAdmin], MembershipStatus::Inactive);
        $this->actingAs($inactive, 'sanctum')->getJson($path)->assertNotFound();

        $admin = User::factory()->create();
        $this->membership($admin, $company, [CompanyRole::CompanyAdmin]);
        $this->actingAs($admin, 'sanctum')->getJson($path)->assertOk();
    }

    public function test_members_list_is_scoped_paginated_and_has_no_sensitive_attributes(): void
    {
        $company = Company::factory()->create();
        $other = Company::factory()->create();
        $admin = User::factory()->create();
        $this->membership($admin, $company, [CompanyRole::CompanyAdmin]);
        $this->membership($admin, $other, [CompanyRole::Technician]);
        $worker = User::factory()->create();
        $member = $this->membership($worker, $company, [CompanyRole::Technician, CompanyRole::Dispatcher]);
        $outsider = User::factory()->create();
        $this->membership($outsider, $other, [CompanyRole::CompanyAdmin]);

        $path = $this->membersPath($company);
        $this->actingAs($admin, 'sanctum')->getJson($path)
            ->assertOk()
            ->assertJsonCount(2, 'data.items')
            ->assertJsonPath('data.pagination.total', 2)
            ->assertJsonPath('data.pagination.per_page', 20)
            ->assertJsonPath('data.items.0.id', $member->public_id)
            ->assertJsonPath('data.items.0.user.id', $worker->public_id)
            ->assertJsonPath('data.items.0.roles', ['dispatcher', 'technician'])
            ->assertJsonMissingPath('data.items.0.user.password')
            ->assertJsonMissingPath('data.items.0.user.is_super_admin')
            ->assertJsonMissingPath('data.items.0.user_id')
            ->assertJsonMissing(['email' => $outsider->email]);

        $this->getJson($path.'/'.$member->public_id)
            ->assertOk()
            ->assertJsonPath('data.user.email', $worker->email);
    }

    public function test_member_search_and_filters_are_case_insensitive_and_combinable(): void
    {
        $company = Company::factory()->create();
        $admin = User::factory()->create();
        $this->membership($admin, $company, [CompanyRole::CompanyAdmin]);
        $worker = User::factory()->create(['email' => 'werkstatt@example.com']);
        $member = $this->membership($worker, $company, [CompanyRole::Technician], MembershipStatus::Inactive);
        $this->membership(User::factory()->create(), $company, [CompanyRole::Technician]);

        $path = $this->membersPath($company);
        $this->actingAs($admin, 'sanctum')
            ->getJson($path.'?search=WERKSTATT&status=inactive&role=technician')
            ->assertOk()
            ->assertJsonCount(1, 'data.items')
            ->assertJsonPath('data.items.0.id', $member->public_id)
            ->assertJsonPath('data.items.0.status', 'inactive');

        $this->getJson($path.'?search=%25')->assertOk()->assertJsonCount(0, 'data.items');
        $this->getJson($path.'?role=super_admin')->assertUnprocessable();
        $this->getJson($path.'?status=unknown')->assertUnprocessable();
        $this->getJson($path.'?page=0')->assertUnprocessable();
    }

    public function test_a_membership_id_from_another_company_is_never_accessible_even_to_an_admin_of_both(): void
    {
        $one = Company::factory()->create();
        $two = Company::factory()->create();
        $admin = User::factory()->create();
        $this->membership($admin, $one, [CompanyRole::CompanyAdmin]);
        $this->membership($admin, $two, [CompanyRole::CompanyAdmin]);
        $member = $this->membership(User::factory()->create(), $two, [CompanyRole::Technician]);

        $path = $this->membersPath($one).'/'.$member->public_id;
        $this->actingAs($admin, 'sanctum')->getJson($path)->assertNotFound();
        $this->putJson($path.'/roles', ['roles' => ['company_admin']])->assertNotFound();
        $this->postJson($path.'/deactivate')->assertNotFound();
        $this->postJson($path.'/reactivate')->assertNotFound();

        $this->assertDatabaseHas('company_membership_roles', [
            'company_membership_id' => $member->getKey(),
            'role' => 'technician',
        ]);
        $this->assertDatabaseHas('company_memberships', ['id' => $member->getKey(), 'status' => 'active']);
    }

    public function test_roles_can_be_replaced_without_changing_user_identity_or_other_company_roles(): void
    {
        $company = Company::factory()->create();
        $other = Company::factory()->create();
        $admin = User::factory()->create();
        $this->membership($admin, $company, [CompanyRole::CompanyAdmin]);
        $worker = User::factory()->create();
        $one = $this->membership($worker, $company, [CompanyRole::Technician]);
        $two = $this->membership($worker, $other, [CompanyRole::Technician]);

        $path = $this->membersPath($company).'/'.$one->public_id.'/roles';

        $this->actingAs($admin, 'sanctum')->putJson($path, [
            'roles' => ['dispatcher', 'company_admin'],
            'user_id' => $admin->getKey(),
            'company_id' => $other->getKey(),
            'is_super_admin' => true,
        ])->assertOk()->assertJsonPath('data.roles', ['company_admin', 'dispatcher']);

        $this->putJson($path, ['roles' => ['company_admin', 'dispatcher']])
            ->assertOk()->assertJsonCount(2, 'data.roles');

        $this->assertDatabaseHas('company_memberships', [
            'id' => $one->getKey(),
            'company_id' => $company->getKey(),
            'user_id' => $worker->getKey(),
        ]);
        $this->assertDatabaseHas('company_membership_roles', [
            'company_membership_id' => $two->getKey(),
            'role' => 'technician',
        ]);
        $this->assertDatabaseMissing('company_membership_roles', [
            'company_membership_id' => $one->getKey(),
            'role' => 'technician',
        ]);
        $this->assertFalse($worker->refresh()->isSuperAdmin());
    }

    public function test_role_changes_require_a_nonempty_list_of_unique_company_roles(): void
    {
        $company = Company::factory()->create();
        $admin = User::factory()->create();
        $this->membership($admin, $company, [CompanyRole::CompanyAdmin]);
        $member = $this->membership(User::factory()->create(), $company, [CompanyRole::Technician]);
        $path = $this->membersPath($company).'/'.$member->public_id.'/roles';

        $this->actingAs($admin, 'sanctum');
        foreach ([[], ['technician', 'technician'], ['super_admin'], ['custom' => 'technician']] as $roles) {
            $this->putJson($path, ['roles' => $roles])->assertUnprocessable();
        }

        $this->assertDatabaseHas('company_membership_roles', [
            'company_membership_id' => $member->getKey(),
            'role' => 'technician',
        ]);
    }

    public function test_last_active_verified_administrator_cannot_be_demoted_or_deactivated(): void
    {
        $company = Company::factory()->create();
        $admin = User::factory()->create();
        $member = $this->membership($admin, $company, [CompanyRole::CompanyAdmin, CompanyRole::Technician]);
        $this->membership(User::factory()->create(), $company, [CompanyRole::CompanyAdmin], MembershipStatus::Inactive);
        $this->membership(User::factory()->unverified()->create(), $company, [CompanyRole::CompanyAdmin]);
        $other = Company::factory()->create();
        $this->membership($admin, $other, [CompanyRole::CompanyAdmin]);

        $path = $this->membersPath($company).'/'.$member->public_id;
        $this->actingAs($admin, 'sanctum')->putJson($path.'/roles', ['roles' => ['technician']])->assertStatus(409);
        $this->postJson($path.'/deactivate')->assertStatus(409);

        $this->getJson($path)->assertOk()
            ->assertJsonPath('data.status', 'active')
            ->assertJsonPath('data.roles', ['company_admin', 'technician']);
    }

    public function test_administrator_can_be_demoted_when_another_active_administrator_remains(): void
    {
        $company = Company::factory()->create();
        $admin = User::factory()->create();
        $first = $this->membership($admin, $company, [CompanyRole::CompanyAdmin]);
        $backup = User::factory()->create();
        $second = $this->membership($backup, $company, [CompanyRole::CompanyAdmin]);

        $path = $this->membersPath($company);
        $this->actingAs($admin, 'sanctum')
            ->putJson($path.'/'.$first->public_id.'/roles', ['roles' => ['dispatcher']])
            ->assertOk()->assertJsonPath('data.roles', ['dispatcher']);

        $this->getJson($path)->assertForbidden();
        $this->getJson('/api/v1/workspaces/'.$company->public_id)->assertOk()->assertJsonPath('data.roles', ['dispatcher']);

        $this->actingAs($backup, 'sanctum')->getJson($path)->assertOk();
        $this->postJson($path.'/'.$second->public_id.'/deactivate')->assertStatus(409);
    }

    public function test_deactivating_and_reactivating_members_preserves_roles_and_other_workspaces(): void
    {
        $company = Company::factory()->create();
        $other = Company::factory()->create();
        $admin = User::factory()->create();
        $this->membership($admin, $company, [CompanyRole::CompanyAdmin]);
        $worker = User::factory()->create();
        $member = $this->membership($worker, $company, [CompanyRole::Dispatcher, CompanyRole::Technician]);
        $this->membership($worker, $other, [CompanyRole::Technician]);

        $path = $this->membersPath($company).'/'.$member->public_id;
        $this->actingAs($admin, 'sanctum')->postJson($path.'/deactivate')
            ->assertOk()->assertJsonPath('data.status', 'inactive')
            ->assertJsonPath('data.roles', ['dispatcher', 'technician']);
        $this->postJson($path.'/deactivate')->assertOk();

        $this->actingAs($worker, 'sanctum')
            ->getJson('/api/v1/workspaces/'.$company->public_id)->assertNotFound();
        $this->getJson('/api/v1/workspaces/'.$other->public_id)->assertOk();

        $this->actingAs($admin, 'sanctum')->postJson($path.'/reactivate')
            ->assertOk()->assertJsonPath('data.status', 'active')
            ->assertJsonPath('data.roles', ['dispatcher', 'technician']);

        $this->actingAs($worker, 'sanctum')->getJson('/api/v1/workspaces/'.$company->public_id)->assertOk();
    }

    public function test_suspended_company_cannot_be_managed_by_its_administrator(): void
    {
        $company = Company::factory()->create();
        $admin = User::factory()->create();
        $member = $this->membership($admin, $company, [CompanyRole::CompanyAdmin]);
        $company->forceFill(['status' => CompanyStatus::Suspended])->save();

        $path = $this->membersPath($company);
        $this->actingAs($admin, 'sanctum')->getJson($path)->assertNotFound();
        $this->putJson($path.'/'.$member->public_id.'/roles', ['roles' => ['technician']])->assertNotFound();
        $this->postJson($path.'/'.$member->public_id.'/deactivate')->assertNotFound();
    }

    private function membersPath(Company $company): string
    {
        return '/api/v1/companies/'.$company->public_id.'/members';
    }

    /** @param list<CompanyRole> $roles */
    private function membership(
        User $user,
        Company $company,
        array $roles,
        MembershipStatus $status = MembershipStatus::Active,
    ): CompanyMembership {
        $membership = new CompanyMembership;
        $membership->forceFill([
            'company_id' => $company->getKey(),
            'user_id' => $user->getKey(),
            'status' => $status,
        ])->save();

        foreach ($roles as $role) {
            $record = new CompanyMembershipRole;
            $record->forceFill([
                'company_membership_id' => $membership->getKey(),
                'role' => $role,
            ])->save();
        }

        return $membership;
    }
}
