<?php

declare(strict_types=1);

namespace Tests\Feature\WorkOrders;

use App\Models\User;
use App\Modules\Companies\Enums\CompanyRole;
use App\Modules\Companies\Enums\CompanyStatus;
use App\Modules\Companies\Enums\MembershipStatus;
use App\Modules\Companies\Models\Company;
use App\Modules\Companies\Models\CompanyMembership;
use App\Modules\Companies\Models\CompanyMembershipRole;
use App\Modules\Customers\Models\Customer;
use App\Modules\Customers\Models\CustomerAddress;
use App\Modules\Technicians\Models\TechnicianProfile;
use App\Modules\WorkOrders\Models\WorkOrder;
use Illuminate\Database\QueryException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class WorkOrderManagementTest extends TestCase
{
    use RefreshDatabase;

    public function test_only_verified_active_operational_members_can_access_work_orders(): void
    {
        $company = Company::factory()->create();
        $path = $this->path($company);
        $this->getJson($path)->assertUnauthorized();
        $platform = User::factory()->create(['is_super_admin' => true]);
        $this->actingAs($platform, 'sanctum')->getJson($path)->assertNotFound();

        $user = User::factory()->unverified()->create();
        $this->member($company, $user, CompanyRole::Dispatcher);
        $this->actingAs($user, 'sanctum')->getJson($path)->assertForbidden();

        $technician = User::factory()->create();
        $this->member($company, $technician, CompanyRole::Technician);
        $this->actingAs($technician, 'sanctum')->getJson($path)->assertOk()->assertJsonPath('data.pagination.total', 0);
        $this->postJson($path, [])->assertForbidden();
        $this->getJson($this->base($company).'/work-order-technicians')->assertForbidden();
    }

    public function test_multiple_work_orders_require_an_accepted_request_and_use_verified_customer_location(): void
    {
        $company = Company::factory()->create();
        $this->manager($company, CompanyRole::Dispatcher);
        $parent = $this->request($company, false);
        $this->postJson($this->path($company), $this->input($parent))->assertStatus(409);
        $this->accept($company, $parent);
        $id = $this->create($company, $parent);
        $other = $this->create($company, $parent);
        $this->assertNotSame($id, $other);
        $this->getJson($this->path($company).'/'.$id)->assertOk()
            ->assertJsonPath('data.status', 'unassigned')
            ->assertJsonPath('data.service_request_id', $parent)
            ->assertJsonPath('data.street', 'Teststraße')
            ->assertJsonPath('data.assigned_technician', null)
            ->assertJsonPath('data.history.0.action', 'create')
            ->assertJsonMissingPath('data.company_id')
            ->assertJsonMissingPath('data.service_request.tracking_token_hash');
        $this->getJson($this->path($company).'?service_request_id='.$parent.'&status=unassigned&search=HEATING')
            ->assertOk()->assertJsonPath('data.pagination.total', 2);
    }

    public function test_only_eligible_verified_active_technicians_can_be_assigned(): void
    {
        $company = Company::factory()->create();
        $outside = Company::factory()->create();
        $manager = $this->manager($company);
        $path = $this->path($company).'/'.$this->create($company, $this->request($company));
        $eligible = $this->member($company, User::factory()->create(), CompanyRole::Technician);
        $foreign = $this->member($outside, User::factory()->create(), CompanyRole::Technician);
        $unverified = $this->member($company, User::factory()->unverified()->create(), CompanyRole::Technician);
        $inactive = $this->member($company, User::factory()->create(), CompanyRole::Technician, MembershipStatus::Inactive);
        $admin = CompanyMembership::query()->where('company_id', $company->getKey())->where('user_id', $manager->getKey())->firstOrFail();

        $this->getJson($this->base($company).'/work-order-technicians')->assertOk()
            ->assertJsonPath('data.pagination.total', 1)->assertJsonPath('data.items.0.id', $eligible->public_id)
            ->assertJsonMissingPath('data.items.0.email');

        foreach ([$foreign, $unverified, $inactive, $admin] as $invalid) {
            $this->putJson($path.'/assignment', ['membership_id' => $invalid->public_id])->assertNotFound();
        }

        $this->putJson($path.'/assignment', ['membership_id' => $eligible->public_id])->assertOk()
            ->assertJsonPath('data.status', 'assigned')->assertJsonPath('data.assigned_technician.id', $eligible->public_id)
            ->assertJsonPath('data.history.1.action', 'assign');
    }

    public function test_technician_can_only_see_currently_assigned_orders_and_cannot_manage_them(): void
    {
        $company = Company::factory()->create();
        $this->manager($company);
        $parent = $this->request($company);
        $first = $this->create($company, $parent);
        $other = $this->create($company, $parent);
        $user = User::factory()->create();
        $member = $this->member($company, $user, CompanyRole::Technician);
        $path = $this->path($company).'/'.$first;
        $this->putJson($path.'/assignment', ['membership_id' => $member->public_id])->assertOk();
        $this->actingAs($user, 'sanctum');
        $this->getJson($this->path($company).'?scope=all')->assertOk()->assertJsonPath('data.pagination.total', 1);
        $this->getJson($path)->assertOk()->assertJsonPath('data.editable', false)->assertJsonPath('data.can_assign', false)
            ->assertJsonPath('data.history.1.actor_id', null);
        $this->getJson($this->path($company).'/'.$other)->assertNotFound();
        $this->postJson($this->path($company).'/'.$other.'/transitions/start')->assertNotFound();
        $this->putJson($path, $this->input($parent))->assertForbidden();
        $this->putJson($path.'/assignment', ['membership_id' => $member->public_id])->assertForbidden();
        $this->postJson($path.'/transitions/cancel', ['reason' => 'No access'])->assertForbidden();
        $this->getJson($this->base($company).'/service-requests/'.$parent)->assertForbidden();
    }

    public function test_start_requires_assigned_technician_role_even_for_managers(): void
    {
        $company = Company::factory()->create();
        $manager = $this->manager($company);
        $parent = $this->request($company);
        $path = $this->path($company).'/'.$this->create($company, $parent);
        $user = User::factory()->create();
        $member = $this->member($company, $user, CompanyRole::Technician);
        $this->putJson($path.'/assignment', ['membership_id' => $member->public_id])->assertOk();
        $this->postJson($path.'/transitions/start')->assertForbidden();

        $managerMembership = CompanyMembership::query()->where('company_id', $company->getKey())
            ->where('user_id', $manager->getKey())->firstOrFail();
        $this->addRole($managerMembership, CompanyRole::Technician);
        $this->postJson($path.'/transitions/start')->assertForbidden();

        $this->actingAs($user, 'sanctum')->postJson($path.'/transitions/start')->assertOk()
            ->assertJsonPath('data.status', 'in_progress')->assertJsonPath('data.service_request_status', 'in_progress');
        $this->postJson($path.'/transitions/start')->assertStatus(409);
        $this->actingAs($manager, 'sanctum')->getJson($this->base($company).'/service-requests/'.$parent)
            ->assertOk()->assertJsonPath('data.status', 'in_progress')->assertJsonPath('data.history.3.action', 'start_work');
    }

    public function test_hold_resume_and_parent_guards_preserve_previous_state_and_audit(): void
    {
        $company = Company::factory()->create();
        $manager = $this->manager($company);
        $parent = $this->request($company);
        $requestPath = $this->base($company).'/service-requests/'.$parent;
        $path = $this->path($company).'/'.$this->create($company, $parent);
        $user = User::factory()->create();
        $member = $this->member($company, $user, CompanyRole::Technician);
        $this->putJson($path.'/assignment', ['membership_id' => $member->public_id])->assertOk();
        $this->actingAs($user, 'sanctum')->postJson($path.'/transitions/start')->assertOk();
        $this->actingAs($manager, 'sanctum')->postJson($requestPath.'/transitions/hold', ['reason' => 'Wait'])->assertStatus(409);
        $this->postJson($requestPath.'/transitions/cancel', ['reason' => 'Cancel'])->assertStatus(409);

        $this->actingAs($user, 'sanctum')->postJson($path.'/transitions/hold')->assertUnprocessable();
        $this->postJson($path.'/transitions/hold', ['reason' => 'Parts needed', 'expected_resume_date' => now()->addDay()->toDateString()])
            ->assertOk()->assertJsonPath('data.held_from_status', 'in_progress')->assertJsonPath('data.history.3.reason', 'Parts needed');
        $this->actingAs($manager, 'sanctum')->postJson($requestPath.'/transitions/hold', ['reason' => 'Wait for parts'])->assertOk();
        $this->actingAs($user, 'sanctum')->postJson($path.'/transitions/resume')->assertStatus(409);
        $this->actingAs($manager, 'sanctum')->postJson($requestPath.'/transitions/resume')->assertOk()->assertJsonPath('data.status', 'in_progress');
        $this->actingAs($user, 'sanctum')->postJson($path.'/transitions/resume')->assertOk()->assertJsonPath('data.status', 'in_progress');
        $this->postJson($path.'/transitions/complete')->assertNotFound();
        $this->actingAs($manager, 'sanctum')->postJson($requestPath.'/transitions/resolve')->assertStatus(409);
    }

    public function test_reassignment_requires_reason_and_removes_previous_technician_access(): void
    {
        $company = Company::factory()->create();
        $this->manager($company);
        $path = $this->path($company).'/'.$this->create($company, $this->request($company));
        $oldUser = User::factory()->create();
        $old = $this->member($company, $oldUser, CompanyRole::Technician);
        $newUser = User::factory()->create();
        $new = $this->member($company, $newUser, CompanyRole::Technician);
        $this->putJson($path.'/assignment', ['membership_id' => $old->public_id])->assertOk();
        $this->putJson($path.'/assignment', ['membership_id' => $new->public_id])->assertUnprocessable();
        $this->putJson($path.'/assignment', ['membership_id' => $new->public_id, 'reason' => 'Shift change'])->assertOk()
            ->assertJsonPath('data.history.2.action', 'reassign')
            ->assertJsonPath('data.history.2.previous_membership_id', $old->public_id)
            ->assertJsonPath('data.history.2.assigned_membership_id', $new->public_id);
        $this->actingAs($oldUser, 'sanctum')->getJson($path)->assertNotFound();
        $this->actingAs($newUser, 'sanctum')->getJson($path)->assertOk()->assertJsonPath('data.history.2.reason', null);
    }

    public function test_parent_and_tenant_are_immutable_and_cross_tenant_records_are_hidden(): void
    {
        $company = Company::factory()->create();
        $outside = Company::factory()->create();
        $manager = $this->manager($company);
        $this->member($outside, $manager, CompanyRole::CompanyAdmin);
        $parent = $this->request($company);
        $foreignParent = $this->request($outside);
        $foreign = $this->create($outside, $foreignParent);
        $this->postJson($this->path($company), $this->input($foreignParent))->assertNotFound();
        $this->getJson($this->path($company).'/'.$foreign)->assertNotFound();
        $id = $this->create($company, $parent);
        $this->putJson($this->path($company).'/'.$id, [
            ...$this->input($foreignParent),
            'title' => 'Updated heating repair',
            'status' => 'completed',
            'company_id' => $outside->getKey(),
        ])->assertOk()->assertJsonPath('data.status', 'unassigned')
            ->assertJsonPath('data.service_request_id', $parent)->assertJsonPath('data.title', 'Updated heating repair');
    }

    public function test_open_assignments_prevent_role_removal_and_deactivation_until_cancelled(): void
    {
        $company = Company::factory()->create();
        $this->manager($company);
        $parent = $this->request($company);
        $path = $this->path($company).'/'.$this->create($company, $parent);
        $member = $this->member($company, User::factory()->create(), CompanyRole::Technician);
        $memberPath = $this->base($company).'/members/'.$member->public_id;
        $this->putJson($path.'/assignment', ['membership_id' => $member->public_id])->assertOk();
        $this->putJson($memberPath.'/roles', ['roles' => ['dispatcher']])->assertStatus(409);
        $this->postJson($memberPath.'/deactivate')->assertStatus(409);
        $this->postJson($path.'/transitions/cancel')->assertUnprocessable();
        $this->postJson($path.'/transitions/cancel', ['reason' => 'No longer needed'])->assertOk()->assertJsonPath('data.status', 'cancelled');
        $this->postJson($memberPath.'/deactivate')->assertOk();
        $this->postJson($this->base($company).'/service-requests/'.$parent.'/transitions/cancel', ['reason' => 'No more work'])->assertOk();
    }

    public function test_archived_location_prevents_creation_even_after_parent_acceptance(): void
    {
        $company = Company::factory()->create();
        $this->manager($company);
        $parent = $this->request($company);
        CustomerAddress::query()->where('company_id', $company->getKey())->update(['archived_at' => now()]);
        $this->postJson($this->path($company), $this->input($parent))->assertStatus(409);
    }

    public function test_database_rejects_mismatched_tenant_assignments(): void
    {
        $company = Company::factory()->create();
        $outside = Company::factory()->create();
        $this->manager($company);
        $id = $this->create($company, $this->request($company));
        $foreign = $this->member($outside, User::factory()->create(), CompanyRole::Technician);
        $this->expectException(QueryException::class);
        WorkOrder::query()->where('public_id', $id)->update([
            'assigned_membership_id' => $foreign->getKey(),
            'status' => 'assigned',
        ]);
    }

    public function test_dual_role_manager_can_execute_only_own_orders_and_parent_start_is_recorded_once(): void
    {
        $company = Company::factory()->create();
        $manager = $this->manager($company);
        $member = CompanyMembership::query()->where('company_id', $company->getKey())
            ->where('user_id', $manager->getKey())->firstOrFail();
        $this->addRole($member, CompanyRole::Technician);
        $parent = $this->request($company);
        $first = $this->path($company).'/'.$this->create($company, $parent);
        $second = $this->path($company).'/'.$this->create($company, $parent);
        $this->putJson($first.'/assignment', ['membership_id' => $member->public_id])->assertOk();
        $this->putJson($second.'/assignment', ['membership_id' => $member->public_id])->assertOk();
        $this->postJson($first.'/transitions/start')->assertOk();
        $this->postJson($second.'/transitions/start')->assertOk();
        $requestPath = $this->base($company).'/service-requests/'.$parent;
        $this->getJson($requestPath)->assertOk()->assertJsonCount(4, 'data.history');
        $this->putJson($first.'/assignment', ['membership_id' => $member->public_id, 'reason' => 'Shift'])->assertStatus(409);
        $this->putJson($first, $this->input($parent))->assertStatus(409);
    }

    public function test_suspended_company_denies_even_previously_assigned_technician(): void
    {
        $company = Company::factory()->create();
        $manager = $this->manager($company);
        $path = $this->path($company).'/'.$this->create($company, $this->request($company));
        $user = User::factory()->create();
        $member = $this->member($company, $user, CompanyRole::Technician);
        $this->putJson($path.'/assignment', ['membership_id' => $member->public_id])->assertOk();
        $company->forceFill(['status' => CompanyStatus::Suspended])->save();
        $this->actingAs($user, 'sanctum')->getJson($path)->assertNotFound();
        $this->postJson($path.'/transitions/start')->assertNotFound();
        $this->actingAs($manager, 'sanctum')->getJson($this->path($company))->assertNotFound();
    }

    private function base(Company $company): string
    {
        return '/api/v1/companies/'.$company->public_id;
    }

    private function path(Company $company): string
    {
        return $this->base($company).'/work-orders';
    }

    private function manager(Company $company, CompanyRole $role = CompanyRole::CompanyAdmin): User
    {
        $user = User::factory()->create();
        $this->member($company, $user, $role);
        $this->actingAs($user, 'sanctum');

        return $user;
    }

    private function member(Company $company, User $user, CompanyRole $role, MembershipStatus $status = MembershipStatus::Active): CompanyMembership
    {
        $membership = new CompanyMembership;
        $membership->forceFill([
            'company_id' => $company->getKey(),
            'user_id' => $user->getKey(),
            'status' => $status,
        ])->save();
        $this->addRole($membership, $role);

        return $membership;
    }

    private function addRole(CompanyMembership $membership, CompanyRole $role): void
    {
        $record = new CompanyMembershipRole;
        $record->forceFill(['company_membership_id' => $membership->getKey(), 'role' => $role])->save();

        // Work order tests now represent configured technician profiles.
        if ($role === CompanyRole::Technician) {
            $profile = new TechnicianProfile;
            $profile->forceFill([
                'company_id' => $membership->company_id,
                'company_membership_id' => $membership->getKey(),
                'created_by' => $membership->user_id,
            ])->save();
        }
    }

    private function request(Company $company, bool $accept = true): string
    {
        $customer = Customer::factory()->for($company)->create();
        $address = CustomerAddress::factory()->for($customer)->create([
            'company_id' => $company->getKey(),
            'street' => 'Teststraße',
        ]);
        $id = $this->postJson($this->base($company).'/service-requests', [
            'customer_id' => $customer->public_id,
            'customer_address_id' => $address->public_id,
            'subject' => 'Heating repair',
            'description' => 'Heating is not working.',
        ])->assertCreated()->json('data.id');
        $this->assertIsString($id);

        if ($accept) {
            $this->accept($company, $id);
        }

        return $id;
    }

    private function accept(Company $company, string $parent): void
    {
        $path = $this->base($company).'/service-requests/'.$parent.'/transitions/';
        $this->postJson($path.'review')->assertOk();
        $this->postJson($path.'accept')->assertOk();
    }

    /** @return array<string, string> */
    private function input(string $parent): array
    {
        return ['service_request_id' => $parent, 'title' => 'Heating repair', 'description' => 'Inspect and repair the heating system.'];
    }

    private function create(Company $company, string $parent): string
    {
        $id = $this->postJson($this->path($company), $this->input($parent))->assertCreated()->json('data.id');
        $this->assertIsString($id);

        return $id;
    }
}
