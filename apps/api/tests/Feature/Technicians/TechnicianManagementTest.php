<?php

declare(strict_types=1);

namespace Tests\Feature\Technicians;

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
use App\Modules\Technicians\Models\TechnicianWorkingHour;
use App\Modules\WorkOrders\Models\WorkOrder;
use Illuminate\Database\QueryException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class TechnicianManagementTest extends TestCase
{
    use RefreshDatabase;

    public function test_directory_requires_verified_active_manager_membership_and_hides_suspended_companies(): void
    {
        $company = Company::factory()->create();
        $path = $this->path($company);
        $this->getJson($path)->assertUnauthorized();
        $platform = User::factory()->create(['is_super_admin' => true]);
        $this->actingAs($platform, 'sanctum')->getJson($path)->assertNotFound();

        $unverified = User::factory()->unverified()->create();
        $this->member($company, $unverified, CompanyRole::CompanyAdmin);
        $this->actingAs($unverified, 'sanctum')->getJson($path)->assertForbidden();

        $inactive = User::factory()->create();
        $this->member($company, $inactive, CompanyRole::CompanyAdmin, MembershipStatus::Inactive);
        $this->actingAs($inactive, 'sanctum')->getJson($path)->assertNotFound();

        $technician = User::factory()->create();
        $this->member($company, $technician, CompanyRole::Technician);
        $this->actingAs($technician, 'sanctum')->getJson($path)->assertForbidden();
        $this->getJson($path.'/me')->assertNotFound();

        $this->admin($company);
        $this->getJson($path)->assertOk()->assertJsonPath('data.pagination.total', 0);
        $company->forceFill(['status' => CompanyStatus::Suspended])->save();
        $this->getJson($path)->assertNotFound();
    }

    public function test_admin_configures_profile_only_for_verified_active_technician_memberships(): void
    {
        $company = Company::factory()->create();
        $other = Company::factory()->create();
        $this->admin($company);
        $member = $this->member($company, User::factory()->create(['first_name' => 'Thomas', 'last_name' => 'Müller']), CompanyRole::Technician);
        $unverified = $this->member($company, User::factory()->unverified()->create(), CompanyRole::Technician);
        $inactive = $this->member($company, User::factory()->create(), CompanyRole::Technician, MembershipStatus::Inactive);
        $dispatcher = $this->member($company, User::factory()->create(), CompanyRole::Dispatcher);
        $foreign = $this->member($other, User::factory()->create(), CompanyRole::Technician);
        $path = $this->path($company);

        $this->getJson($path.'/eligible-members?search=THOMAS')->assertOk()
            ->assertJsonPath('data.pagination.total', 1)->assertJsonPath('data.items.0.id', $member->public_id);
        $this->getJson($path.'/eligible-members')->assertOk()->assertJsonPath('data.pagination.total', 1);

        foreach ([$foreign, $unverified, $inactive, $dispatcher] as $invalid) {
            $this->postJson($path, [...$this->input(), 'membership_id' => $invalid->public_id])->assertNotFound();
        }

        $this->postJson($path, [
            ...$this->input(), 'membership_id' => $member->public_id,
            'status' => 'inactive', 'company_id' => $other->getKey(),
        ])->assertCreated()
            ->assertJsonPath('data.name', 'Thomas Müller')
            ->assertJsonPath('data.membership_id', $member->public_id)
            ->assertJsonPath('data.specialization', 'Heating')
            ->assertJsonPath('data.status', 'active')
            ->assertJsonPath('data.skills.0', 'Boiler maintenance')
            ->assertJsonPath('data.assignable', true)
            ->assertJsonPath('data.has_working_hours', false)
            ->assertJsonMissingPath('data.company_id');

        $this->getJson($path.'/eligible-members')->assertOk()->assertJsonPath('data.pagination.total', 0);
        $this->postJson($path, [...$this->input(), 'membership_id' => $member->public_id])->assertStatus(409);
        $this->assertDatabaseCount('technician_profiles', 1);
    }

    public function test_profile_validation_and_identity_is_immutable_on_update(): void
    {
        $company = Company::factory()->create();
        $this->admin($company);
        $member = $this->member($company, User::factory()->create(), CompanyRole::Technician);
        $other = $this->member($company, User::factory()->create(), CompanyRole::Technician);
        $path = $this->path($company);
        $this->postJson($path, [...$this->input(), 'membership_id' => $member->public_id, 'timezone' => 'Invalid/Timezone'])
            ->assertUnprocessable();
        $this->postJson($path, [...$this->input(), 'membership_id' => $member->public_id, 'skills' => ['Heating', 'heating']])
            ->assertUnprocessable();

        $id = $this->create($company, $member);
        $this->putJson($path.'/'.$id, [
            ...$this->input(), 'specialization' => 'Electrical', 'skills' => [], 'membership_id' => $other->public_id,
            'status' => 'inactive',
        ])->assertOk()->assertJsonPath('data.membership_id', $member->public_id)
            ->assertJsonPath('data.specialization', 'Electrical')->assertJsonPath('data.skills', [])
            ->assertJsonPath('data.status', 'active');
    }

    public function test_dispatcher_may_read_operational_profiles_but_cannot_manage_them(): void
    {
        $company = Company::factory()->create();
        $this->admin($company);
        $first = $this->member($company, User::factory()->create(), CompanyRole::Technician);
        $second = $this->member($company, User::factory()->create(), CompanyRole::Technician);
        $id = $this->create($company, $first);
        $inactive = $this->create($company, $second);
        $path = $this->path($company);
        $this->postJson($path.'/'.$inactive.'/deactivate', ['reason' => 'Not operational'])->assertOk();

        $dispatcher = User::factory()->create();
        $this->member($company, $dispatcher, CompanyRole::Dispatcher);
        $this->actingAs($dispatcher, 'sanctum')->getJson($path.'?search=boiler')
            ->assertOk()->assertJsonPath('data.pagination.total', 1)->assertJsonPath('data.items.0.id', $id)
            ->assertJsonPath('data.items.0.email', null)->assertJsonPath('data.items.0.can_manage', false);
        $this->getJson($path.'/'.$id)->assertOk()->assertJsonPath('data.email', null);
        $this->getJson($path.'/'.$inactive)->assertNotFound();
        $this->getJson($path.'/eligible-members')->assertForbidden();
        $this->postJson($path, [])->assertForbidden();
        $this->putJson($path.'/'.$id, $this->input())->assertForbidden();
        $this->postJson($path.'/'.$id.'/deactivate', ['reason' => 'No access'])->assertForbidden();
        $this->putJson($path.'/'.$id.'/working-hours', ['working_hours' => []])->assertForbidden();
        $this->postJson($path.'/'.$id.'/unavailability', $this->period())->assertForbidden();
    }

    public function test_technician_can_read_only_own_profile_and_availability(): void
    {
        $company = Company::factory()->create();
        $this->admin($company);
        $user = User::factory()->create();
        $member = $this->member($company, $user, CompanyRole::Technician);
        $other = $this->member($company, User::factory()->create(), CompanyRole::Technician);
        $id = $this->create($company, $member);
        $otherId = $this->create($company, $other);
        $path = $this->path($company);
        $this->actingAs($user, 'sanctum')->getJson($path.'/me')->assertOk()
            ->assertJsonPath('data.id', $id)->assertJsonPath('data.email', $user->email);
        $this->getJson($path.'/'.$id)->assertOk();
        $this->getJson($path.'/'.$id.'/availability')->assertOk();
        $this->getJson($path.'/'.$otherId)->assertNotFound();
        $this->getJson($path.'/'.$otherId.'/availability')->assertNotFound();
        $this->putJson($path.'/'.$id, $this->input())->assertForbidden();
        $this->putJson($path.'/'.$id.'/working-hours', ['working_hours' => []])->assertForbidden();
        $this->postJson($path.'/'.$id.'/unavailability', $this->period())->assertForbidden();
    }

    public function test_cross_company_profiles_and_period_ids_are_never_accessible_even_to_admin_of_both(): void
    {
        $company = Company::factory()->create();
        $other = Company::factory()->create();
        $admin = $this->admin($company);
        $this->member($other, $admin, CompanyRole::CompanyAdmin);
        $id = $this->create($company, $this->member($company, User::factory()->create(), CompanyRole::Technician));
        $foreign = $this->create($other, $this->member($other, User::factory()->create(), CompanyRole::Technician));
        $localPath = $this->path($company).'/'.$id;
        $foreignPath = $this->path($other).'/'.$foreign;
        $period = $this->postJson($foreignPath.'/unavailability', $this->period())->assertCreated()->json('data.id');
        $this->assertIsString($period);
        $this->getJson($this->path($company).'/'.$foreign)->assertNotFound();
        $this->putJson($this->path($company).'/'.$foreign.'/working-hours', ['working_hours' => []])->assertNotFound();
        $this->putJson($localPath.'/unavailability/'.$period, $this->period())->assertNotFound();
        $this->postJson($localPath.'/unavailability/'.$period.'/cancel')->assertNotFound();
    }

    public function test_weekly_hours_support_multiple_windows_and_reject_overlap_atomically(): void
    {
        $company = Company::factory()->create();
        $this->admin($company);
        $id = $this->create($company, $this->member($company, User::factory()->create(), CompanyRole::Technician));
        $path = $this->path($company).'/'.$id;
        $windows = [
            ['weekday' => 1, 'starts_at' => '13:00', 'ends_at' => '17:00'],
            ['weekday' => 1, 'starts_at' => '08:00', 'ends_at' => '12:00'],
            ['weekday' => 3, 'starts_at' => '08:00', 'ends_at' => '16:00'],
        ];
        $this->putJson($path.'/working-hours', ['working_hours' => $windows])->assertOk()
            ->assertJsonPath('data.working_hours.0.starts_at', '08:00')
            ->assertJsonPath('data.working_hours.1.starts_at', '13:00')->assertJsonCount(3, 'data.working_hours');
        $this->getJson($path)->assertOk()->assertJsonPath('data.has_working_hours', true);
        $this->putJson($path.'/working-hours', [
            'working_hours' => [$windows[1], ['weekday' => 1, 'starts_at' => '11:00', 'ends_at' => '14:00']],
        ])->assertUnprocessable();
        $this->putJson($path.'/working-hours', ['working_hours' => [['weekday' => 8, 'starts_at' => '17:00', 'ends_at' => '08:00']]])
            ->assertUnprocessable();
        $this->putJson($path.'/working-hours', ['working_hours' => [['weekday' => 1, 'starts_at' => '18:00', 'ends_at' => '08:00']]])
            ->assertUnprocessable();
        $this->getJson($path.'/availability')->assertOk()->assertJsonCount(3, 'data.working_hours');
        $this->putJson($path.'/working-hours', ['working_hours' => []])->assertOk()->assertJsonPath('data.working_hours', []);
        $this->getJson($path)->assertOk()->assertJsonPath('data.has_working_hours', false);
    }

    public function test_unavailability_supports_local_time_ranges_overlap_validation_edit_and_cancel(): void
    {
        $company = Company::factory()->create();
        $this->admin($company);
        $id = $this->create($company, $this->member($company, User::factory()->create(), CompanyRole::Technician));
        $path = $this->path($company).'/'.$id;
        $period = $this->postJson($path.'/unavailability', $this->period())->assertCreated()
            ->assertJsonPath('data.starts_at', '2027-01-05T08:00')->assertJsonPath('data.timezone', 'Europe/Berlin')
            ->assertJsonPath('data.kind', 'leave')->json('data.id');
        $this->assertIsString($period);
        $this->postJson($path.'/unavailability', $this->period())->assertStatus(409);
        $this->postJson($path.'/unavailability', [...$this->period(), 'ends_at' => '2027-01-05T07:00'])->assertUnprocessable();
        $this->postJson($path.'/unavailability', [...$this->period(), 'starts_at' => '2027-01-05T12:00', 'ends_at' => '2027-01-05T16:00'])->assertCreated();
        $this->putJson($path.'/unavailability/'.$period, [...$this->period(), 'starts_at' => '2027-01-05T07:00'])
            ->assertOk()->assertJsonPath('data.starts_at', '2027-01-05T07:00');
        $this->postJson($path.'/unavailability/'.$period.'/cancel')->assertOk()->assertJsonPath('data.status', 'cancelled');
        $this->putJson($path.'/unavailability/'.$period, $this->period())->assertStatus(409);
        $this->postJson($path.'/unavailability', $this->period())->assertCreated();
        $this->getJson($path.'/availability?from=2027-01-05&to=2027-01-05&status=active')
            ->assertOk()->assertJsonPath('data.unavailability.pagination.total', 2);
        $this->getJson($path.'/availability?status=cancelled')->assertOk()->assertJsonPath('data.unavailability.pagination.total', 1);
        $this->getJson($path.'/availability?from=2027-01-06&to=2027-01-07')->assertOk()->assertJsonPath('data.unavailability.pagination.total', 0);
    }

    public function test_dispatcher_receives_availability_without_private_reason_or_cancelled_history(): void
    {
        $company = Company::factory()->create();
        $this->admin($company);
        $user = User::factory()->create();
        $member = $this->member($company, $user, CompanyRole::Technician);
        $id = $this->create($company, $member);
        $path = $this->path($company).'/'.$id;
        $period = $this->postJson($path.'/unavailability', $this->period())->assertCreated()->json('data.id');
        $this->assertIsString($period);
        $this->postJson($path.'/unavailability/'.$period.'/cancel')->assertOk();
        $this->postJson($path.'/unavailability', $this->period())->assertCreated();

        $dispatcher = User::factory()->create();
        $this->member($company, $dispatcher, CompanyRole::Dispatcher);
        $this->actingAs($dispatcher, 'sanctum')->getJson($path.'/availability')->assertOk()
            ->assertJsonPath('data.unavailability.pagination.total', 1)
            ->assertJsonPath('data.unavailability.items.0.kind', 'unavailable')
            ->assertJsonPath('data.unavailability.items.0.reason', null);
        $this->actingAs($user, 'sanctum')->getJson($path.'/availability?status=active')->assertOk()
            ->assertJsonPath('data.unavailability.items.0.kind', 'leave')
            ->assertJsonPath('data.unavailability.items.0.reason', 'Personal leave');
    }

    public function test_timezone_cannot_reinterpret_configured_hours_or_active_periods(): void
    {
        $company = Company::factory()->create();
        $this->admin($company);
        $id = $this->create($company, $this->member($company, User::factory()->create(), CompanyRole::Technician));
        $path = $this->path($company).'/'.$id;
        $this->putJson($path.'/working-hours', ['working_hours' => [['weekday' => 1, 'starts_at' => '08:00', 'ends_at' => '17:00']]])->assertOk();
        $this->putJson($path, [...$this->input(), 'timezone' => 'Europe/Paris'])->assertStatus(409);
        $this->putJson($path.'/working-hours', ['working_hours' => []])->assertOk();
        $future = now('Europe/Berlin')->addDays(3)->format('Y-m-d');
        $period = $this->postJson($path.'/unavailability', [...$this->period(), 'starts_at' => $future.'T08:00', 'ends_at' => $future.'T12:00'])->assertCreated()->json('data.id');
        $this->assertIsString($period);
        $this->putJson($path, [...$this->input(), 'timezone' => 'Europe/Paris'])->assertStatus(409);
        $this->postJson($path.'/unavailability/'.$period.'/cancel')->assertOk();
        $this->putJson($path, [...$this->input(), 'timezone' => 'Europe/Paris'])->assertOk()
            ->assertJsonPath('data.timezone', 'Europe/Paris');
        $this->getJson($path.'/availability')->assertOk()->assertJsonPath('data.unavailability.items.0.timezone', 'Europe/Berlin');
    }

    public function test_work_order_assignment_requires_active_profile_and_deactivation_preserves_open_work(): void
    {
        $company = Company::factory()->create();
        $this->admin($company);
        $member = $this->member($company, User::factory()->create(), CompanyRole::Technician);
        $parent = $this->serviceRequest($company);
        $workOrder = $this->workOrder($company, $parent);
        $base = $this->base($company);
        $assignment = $base.'/work-orders/'.$workOrder.'/assignment';
        $input = ['membership_id' => $member->public_id];
        $this->getJson($base.'/work-order-technicians')->assertOk()->assertJsonPath('data.pagination.total', 0);
        $this->putJson($assignment, $input)->assertNotFound();
        $id = $this->create($company, $member);
        $path = $this->path($company).'/'.$id;
        $this->getJson($base.'/work-order-technicians')->assertOk()->assertJsonPath('data.pagination.total', 1);
        $this->putJson($assignment, $input)->assertOk();
        $this->postJson($path.'/deactivate', ['reason' => 'No new work'])->assertStatus(409);
        $this->postJson($base.'/work-orders/'.$workOrder.'/transitions/cancel', ['reason' => 'Cancelled'])->assertOk();
        $this->postJson($path.'/deactivate', ['reason' => 'No new work'])->assertOk()
            ->assertJsonPath('data.status', 'inactive')->assertJsonPath('data.assignable', false);
        $this->getJson($base.'/work-order-technicians')->assertOk()->assertJsonPath('data.pagination.total', 0);
        $second = $this->workOrder($company, $parent);
        $this->putJson($base.'/work-orders/'.$second.'/assignment', $input)->assertNotFound();
        $this->postJson($path.'/reactivate')->assertOk()->assertJsonPath('data.assignable', true);
        $this->putJson($base.'/work-orders/'.$second.'/assignment', $input)->assertOk();
    }

    public function test_existing_assigned_work_remains_executable_before_profile_configuration(): void
    {
        $company = Company::factory()->create();
        $this->admin($company);
        $user = User::factory()->create();
        $member = $this->member($company, $user, CompanyRole::Technician);
        $workOrder = $this->workOrder($company, $this->serviceRequest($company));
        // Represents an assignment made before the technician-profile release.
        WorkOrder::query()->where('public_id', $workOrder)->update([
            'assigned_membership_id' => $member->getKey(),
            'status' => 'assigned',
        ]);
        $this->actingAs($user, 'sanctum')->postJson($this->base($company).'/work-orders/'.$workOrder.'/transitions/start')
            ->assertOk()->assertJsonPath('data.status', 'in_progress');
    }

    public function test_inactive_membership_prevents_assignment_and_profile_reactivation(): void
    {
        $company = Company::factory()->create();
        $this->admin($company);
        $member = $this->member($company, User::factory()->create(), CompanyRole::Technician);
        $id = $this->create($company, $member);
        $path = $this->path($company).'/'.$id;
        $membershipPath = $this->base($company).'/members/'.$member->public_id;
        $this->postJson($membershipPath.'/deactivate')->assertOk();
        $this->getJson($path)->assertOk()->assertJsonPath('data.membership_eligible', false)->assertJsonPath('data.assignable', false);
        $this->getJson($this->base($company).'/work-order-technicians')->assertOk()->assertJsonPath('data.pagination.total', 0);
        $this->postJson($path.'/deactivate', ['reason' => 'Inactive employee'])->assertOk();
        $this->postJson($path.'/reactivate')->assertStatus(409);
        $this->postJson($membershipPath.'/reactivate')->assertOk();
        $this->postJson($path.'/reactivate')->assertOk()->assertJsonPath('data.assignable', true);
    }

    public function test_database_rejects_profile_linked_to_another_company_membership(): void
    {
        $company = Company::factory()->create();
        $other = Company::factory()->create();
        $actor = $this->admin($company);
        $foreign = $this->member($other, User::factory()->create(), CompanyRole::Technician);
        $this->expectException(QueryException::class);
        $profile = new TechnicianProfile;
        $profile->forceFill(['company_id' => $company->getKey(), 'company_membership_id' => $foreign->getKey(), 'created_by' => $actor->getKey()])->save();
    }

    public function test_database_rejects_working_hours_with_mismatched_tenant(): void
    {
        $company = Company::factory()->create();
        $other = Company::factory()->create();
        $this->admin($company);
        $id = $this->create($company, $this->member($company, User::factory()->create(), CompanyRole::Technician));
        $profile = TechnicianProfile::query()->where('public_id', $id)->firstOrFail();
        $this->expectException(QueryException::class);
        $hour = new TechnicianWorkingHour;
        $hour->forceFill([
            'company_id' => $other->getKey(), 'technician_profile_id' => $profile->getKey(),
            'weekday' => 1, 'starts_at' => '08:00', 'ends_at' => '17:00',
        ])->save();
    }

    private function base(Company $company): string
    {
        return '/api/v1/companies/'.$company->public_id;
    }

    private function path(Company $company): string
    {
        return $this->base($company).'/technicians';
    }

    private function admin(Company $company): User
    {
        $user = User::factory()->create();
        $this->member($company, $user, CompanyRole::CompanyAdmin);
        $this->actingAs($user, 'sanctum');

        return $user;
    }

    private function member(Company $company, User $user, CompanyRole $role, MembershipStatus $status = MembershipStatus::Active): CompanyMembership
    {
        $membership = new CompanyMembership;
        $membership->forceFill(['company_id' => $company->getKey(), 'user_id' => $user->getKey(), 'status' => $status])->save();
        $record = new CompanyMembershipRole;
        $record->forceFill(['company_membership_id' => $membership->getKey(), 'role' => $role])->save();

        return $membership;
    }

    /** @return array{specialization: string, skills: list<string>, work_phone: string, timezone: string} */
    private function input(): array
    {
        return [
            'specialization' => 'Heating',
            'skills' => ['Boiler maintenance', 'Heating repair'],
            'work_phone' => '+49 40 123456',
            'timezone' => 'Europe/Berlin',
        ];
    }

    /** @return array<string, string> */
    private function period(): array
    {
        return [
            'kind' => 'leave', 'starts_at' => '2027-01-05T08:00',
            'ends_at' => '2027-01-05T12:00', 'reason' => 'Personal leave',
        ];
    }

    private function create(Company $company, CompanyMembership $membership): string
    {
        $id = $this->postJson($this->path($company), [...$this->input(), 'membership_id' => $membership->public_id])
            ->assertCreated()->json('data.id');
        $this->assertIsString($id);

        return $id;
    }

    private function serviceRequest(Company $company): string
    {
        $customer = Customer::factory()->for($company)->create();
        $address = CustomerAddress::factory()->for($customer)->create(['company_id' => $company->getKey()]);
        $path = $this->base($company).'/service-requests';
        $id = $this->postJson($path, [
            'customer_id' => $customer->public_id, 'customer_address_id' => $address->public_id,
            'subject' => 'Heating', 'description' => 'Repair heating',
        ])->assertCreated()->json('data.id');
        $this->assertIsString($id);
        $this->postJson($path.'/'.$id.'/transitions/review')->assertOk();
        $this->postJson($path.'/'.$id.'/transitions/accept')->assertOk();

        return $id;
    }

    private function workOrder(Company $company, string $parent): string
    {
        $id = $this->postJson($this->base($company).'/work-orders', [
            'service_request_id' => $parent, 'title' => 'Heating repair', 'description' => 'Repair heating',
        ])->assertCreated()->json('data.id');
        $this->assertIsString($id);

        return $id;
    }
}
