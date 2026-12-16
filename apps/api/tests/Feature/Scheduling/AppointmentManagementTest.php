<?php

declare(strict_types=1);

namespace Tests\Feature\Scheduling;

use App\Models\User;
use App\Modules\Companies\Enums\CompanyRole;
use App\Modules\Companies\Enums\CompanyStatus;
use App\Modules\Companies\Models\Company;
use App\Modules\Companies\Models\CompanyMembership;
use App\Modules\Companies\Models\CompanyMembershipRole;
use App\Modules\Customers\Models\Customer;
use App\Modules\Customers\Models\CustomerAddress;
use App\Modules\Scheduling\Models\Appointment;
use App\Modules\Technicians\Models\TechnicianProfile;
use App\Modules\WorkOrders\Models\WorkOrder;
use Illuminate\Database\QueryException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Tests\TestCase;

class AppointmentManagementTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->travelTo(Carbon::parse('2026-12-16 12:00:00', 'UTC'));
    }

    protected function tearDown(): void
    {
        $this->travelBack();
        parent::tearDown();
    }

    public function test_calendar_requires_verified_active_company_membership(): void
    {
        $company = Company::factory()->create();
        $calendar = $this->calendar($company);
        $this->getJson($calendar)->assertUnauthorized();
        $platform = User::factory()->create(['is_super_admin' => true]);
        $this->actingAs($platform, 'sanctum')->getJson($calendar)->assertNotFound();
        $unverified = User::factory()->unverified()->create();
        $this->member($company, $unverified, CompanyRole::CompanyAdmin);
        $this->actingAs($unverified, 'sanctum')->getJson($calendar)->assertForbidden();
        $this->manager($company);
        $this->getJson($calendar)->assertOk()->assertJsonPath('data.pagination.total', 0);
        $company->forceFill(['status' => CompanyStatus::Suspended])->save();
        $this->getJson($calendar)->assertNotFound();
    }

    public function test_dispatcher_schedules_an_assigned_order_and_records_utc_and_local_time(): void
    {
        [$company, $member, $profile, $order] = $this->scenario();
        $this->manager($company, CompanyRole::Dispatcher);
        $this->postJson($this->path($company), $this->input($order))
            ->assertCreated()
            ->assertJsonPath('data.work_order_id', $order)
            ->assertJsonPath('data.technician_id', $profile)
            ->assertJsonPath('data.membership_id', $member->public_id)
            ->assertJsonPath('data.starts_at', '2027-01-04T07:00:00Z')
            ->assertJsonPath('data.local_starts_at', '2027-01-04T08:00')
            ->assertJsonPath('data.shared_with_customer', false)
            ->assertJsonPath('data.status', 'scheduled')
            ->assertJsonPath('data.history.0.action', 'create');
        $this->getJson($this->calendar($company))->assertOk()->assertJsonPath('data.pagination.total', 1);
    }

    public function test_unassigned_held_or_cancelled_work_order_cannot_be_scheduled(): void
    {
        [$company, , , $order] = $this->scenario();
        $unassigned = $this->order($company, $this->parent($company));
        $this->postJson($this->path($company), $this->input($unassigned))->assertStatus(409);
        $path = $this->base($company).'/work-orders/'.$order.'/transitions/';
        $this->postJson($path.'hold', ['reason' => 'Parts'])->assertOk();
        $this->postJson($this->path($company), $this->input($order))->assertStatus(409);
        $this->postJson($path.'cancel', ['reason' => 'Cancelled job'])->assertOk();
        $this->postJson($this->path($company), $this->input($order))->assertStatus(409);
    }

    public function test_calendar_checks_hours_breaks_and_leave_without_exposing_private_reason(): void
    {
        [$company, , $profile, $order] = $this->scenario();
        $url = $this->path($company);
        $this->postJson($url, $this->input($order, '2027-01-04T07:00', '2027-01-04T09:00'))->assertStatus(409);
        $this->postJson($url, $this->input($order, '2027-01-04T11:00', '2027-01-04T14:00'))->assertStatus(409);
        $this->postJson($url, $this->input($order, '2027-01-05T08:00', '2027-01-05T09:00'))->assertStatus(409);
        $this->postJson($this->base($company).'/technicians/'.$profile.'/unavailability', [
            'kind' => 'leave', 'starts_at' => '2027-01-04T08:00', 'ends_at' => '2027-01-04T10:00', 'reason' => 'Private medical details',
        ])->assertCreated();
        $response = $this->postJson($url, $this->input($order))->assertStatus(409);
        $this->assertStringNotContainsString('Private medical details', (string) $response->getContent());
        $this->postJson($url, $this->input($order, '2027-01-04T10:00', '2027-01-04T12:00'))->assertCreated();
    }

    public function test_overlap_is_rejected_across_orders_for_same_technician_but_adjacent_bookings_are_allowed(): void
    {
        [$company, $member, , $order] = $this->scenario();
        $other = $this->order($company, $this->parent($company), $member);
        $url = $this->path($company);
        $this->postJson($url, $this->input($order))->assertCreated();
        $this->postJson($url, $this->input($other, '2027-01-04T08:30', '2027-01-04T10:00'))->assertStatus(409);
        $this->postJson($url, $this->input($other, '2027-01-04T09:00', '2027-01-04T10:00'))->assertCreated();
        $this->postJson($url, $this->input($order, '2027-01-04T13:00', '2027-01-04T14:00'))->assertCreated();
        $this->getJson($this->calendar($company))->assertJsonPath('data.pagination.total', 3);
    }

    public function test_rescheduling_preserves_history_cancellation_releases_time_and_ids_are_immutable(): void
    {
        [$company, , , $order] = $this->scenario();
        $url = $this->path($company);
        $id = $this->create($company, $order);
        $path = $url.'/'.$id;
        $input = [...$this->input($order, '2027-01-04T09:00', '2027-01-04T10:00'), 'reason' => 'Customer request'];
        $this->postJson($path.'/reschedule', [...$input, 'work_order_id' => 'other'])->assertOk()
            ->assertJsonPath('data.work_order_id', $order)
            ->assertJsonPath('data.history.1.previous.local_starts_at', '2027-01-04T08:00')
            ->assertJsonPath('data.history.1.current.local_starts_at', '2027-01-04T09:00');
        $this->postJson($path.'/cancel', [])->assertUnprocessable();
        $this->postJson($path.'/cancel', ['reason' => 'Cancelled by customer'])->assertOk()
            ->assertJsonPath('data.status', 'cancelled')
            ->assertJsonPath('data.history.2.action', 'cancel');
        $this->postJson($path.'/reschedule', $input)->assertStatus(409);
        $this->postJson($path.'/cancel', ['reason' => 'Again'])->assertStatus(409);
        $this->postJson($url, $this->input($order, '2027-01-04T09:00', '2027-01-04T10:00'))->assertCreated();
    }

    public function test_technician_reads_only_own_appointments_and_cannot_mutate(): void
    {
        [$company, $member, , $order] = $this->scenario();
        $id = $this->create($company, $order);
        $other = $this->member($company, User::factory()->create(), CompanyRole::Technician);
        $this->profile($company, $other);
        $otherOrder = $this->order($company, $this->parent($company), $other);
        $otherAppointment = $this->create($company, $otherOrder);
        $user = User::query()->findOrFail($member->user_id);
        $url = $this->path($company);
        $this->actingAs($user, 'sanctum')->getJson($this->calendar($company))->assertOk()
            ->assertJsonPath('data.pagination.total', 1)->assertJsonPath('data.items.0.id', $id);
        $this->getJson($url.'/'.$id)->assertOk()->assertJsonMissingPath('data.history')->assertJsonPath('data.can_reschedule', false);
        $this->getJson($url.'/'.$otherAppointment)->assertNotFound();
        $this->postJson($url, $this->input($order))->assertForbidden();
        $this->postJson($url.'/'.$id.'/reschedule', $this->input($order))->assertForbidden();
        $this->postJson($url.'/'.$id.'/cancel', ['reason' => 'Test'])->assertForbidden();
    }

    public function test_cross_company_records_are_hidden_even_for_an_admin_of_both_companies(): void
    {
        [$company, , , $order] = $this->scenario();
        $actor = $this->manager($company);
        $id = $this->create($company, $order);
        [$other] = $this->scenario();
        $this->member($other, $actor, CompanyRole::CompanyAdmin);
        $this->actingAs($actor, 'sanctum');
        $this->getJson($this->path($other).'/'.$id)->assertNotFound();
        $this->postJson($this->path($other), $this->input($order))->assertNotFound();
        $this->postJson($this->path($other).'/'.$id.'/cancel', ['reason' => 'Test'])->assertNotFound();
        $this->getJson($this->calendar($other))->assertJsonPath('data.pagination.total', 0);
    }

    public function test_availability_and_assignment_changes_cannot_invalidate_existing_bookings(): void
    {
        [$company, , $profile, $order] = $this->scenario();
        $id = $this->create($company, $order);
        $path = $this->base($company).'/technicians/'.$profile;
        $this->putJson($path.'/working-hours', ['working_hours' => []])->assertStatus(409);
        $this->postJson($path.'/unavailability', [
            'kind' => 'leave', 'starts_at' => '2027-01-04T08:30', 'ends_at' => '2027-01-04T10:00',
        ])->assertStatus(409);
        $this->postJson($path.'/deactivate', ['reason' => 'Inactive'])->assertStatus(409);
        $replacement = $this->member($company, User::factory()->create(), CompanyRole::Technician);
        $this->profile($company, $replacement);
        $orderPath = $this->base($company).'/work-orders/'.$order;
        $this->putJson($orderPath.'/assignment', ['membership_id' => $replacement->public_id, 'reason' => 'Change'])->assertStatus(409);
        $this->postJson($orderPath.'/transitions/cancel', ['reason' => 'Cancel'])->assertStatus(409);
        $this->postJson($this->path($company).'/'.$id.'/cancel', ['reason' => 'Reschedule with other technician'])->assertOk();
        $this->putJson($path.'/working-hours', ['working_hours' => []])->assertOk();
        $this->putJson($orderPath.'/assignment', ['membership_id' => $replacement->public_id, 'reason' => 'Change'])->assertOk();
    }

    public function test_dst_gap_fold_invalid_timezone_and_past_appointments_are_rejected(): void
    {
        [$company, , $profile, $order] = $this->scenario();
        $this->putJson($this->base($company).'/technicians/'.$profile.'/working-hours', [
            'working_hours' => [['weekday' => 7, 'starts_at' => '00:00', 'ends_at' => '05:00']],
        ])->assertOk();
        $url = $this->path($company);
        $this->postJson($url, $this->input($order, '2027-03-28T02:30', '2027-03-28T04:00'))->assertUnprocessable();
        $this->postJson($url, $this->input($order, '2027-10-31T02:30', '2027-10-31T04:00'))->assertUnprocessable();
        $this->postJson($url, $this->input($order, '2027-03-28T01:00', '2027-03-28T04:00'))->assertUnprocessable();
        $this->postJson($url, [...$this->input($order), 'timezone' => 'Europe/Paris'])->assertStatus(409);
        $this->postJson($url, $this->input($order, '2026-12-14T08:00', '2026-12-14T09:00'))->assertUnprocessable();
        $this->postJson($url, $this->input($order, '2027-03-28T03:00', '2027-03-28T04:00'))->assertCreated()
            ->assertJsonPath('data.starts_at', '2027-03-28T01:00:00Z');
    }

    public function test_calendar_uses_bounded_exclusive_ranges_and_filters(): void
    {
        [$company, $member, , $order] = $this->scenario();
        $this->create($company, $order);
        $this->getJson($this->path($company).'?from=2027-01-01&to=2027-05-01&timezone=Europe/Berlin')->assertUnprocessable();
        $this->getJson($this->path($company).'?from=2027-01-03&to=2027-01-04&timezone=Europe/Berlin')->assertOk()->assertJsonPath('data.pagination.total', 0);
        $this->getJson($this->calendar($company).'&membership_id='.$member->public_id.'&work_order_id='.$order)->assertOk()->assertJsonPath('data.pagination.total', 1);
        $this->getJson($this->calendar($company).'&scope=mine')->assertOk()->assertJsonPath('data.pagination.total', 0);
        $this->getJson($this->calendar($company).'&status=cancelled')->assertOk()->assertJsonPath('data.pagination.total', 0);
    }

    public function test_customer_tracking_exposes_only_explicitly_shared_appointment_times(): void
    {
        [$company, $member] = $this->scenario();
        $response = $this->postJson('/api/v1/public/companies/'.$company->slug.'/service-requests', [
            'submission_key' => bin2hex(random_bytes(32)), 'contact_name' => 'Anna Beispiel', 'email' => 'anna@example.test',
            'phone' => '+49 40 123456', 'street' => 'Musterstraße', 'house_number' => '10', 'postal_code' => '20095',
            'city' => 'Hamburg', 'country_code' => 'DE', 'subject' => 'Heating', 'description' => 'Repair heating',
        ])->assertCreated();
        $parent = $response->json('data.reference');
        $link = $response->json('data.tracking_path');
        $this->assertIsString($parent);
        $this->assertIsString($link);
        $token = substr($link, strlen('/track#token='));
        $path = $this->base($company).'/service-requests/'.$parent;
        $this->postJson($path.'/transitions/review')->assertOk();
        $this->putJson($path, $this->customerInput($company))->assertOk();
        $this->postJson($path.'/transitions/accept')->assertOk();
        $order = $this->order($company, $parent, $member);
        $this->create($company, $order);
        $this->postJson($this->path($company), [
            ...$this->input($order, '2027-01-04T09:00', '2027-01-04T10:00'), 'shared_with_customer' => true,
        ])->assertCreated();
        $this->postJson('/api/v1/public/service-requests/track', ['token' => $token])->assertOk()
            ->assertJsonCount(1, 'data.appointments')
            ->assertJsonPath('data.appointments.0.starts_at', '2027-01-04T08:00:00Z')
            ->assertJsonMissingPath('data.appointments.0.notes')
            ->assertJsonMissingPath('data.appointments.0.membership_id')
            ->assertJsonMissingPath('data.appointments.0.id');
    }

    public function test_elapsed_appointments_remain_history_and_do_not_block_reassignment(): void
    {
        [$company, , , $order] = $this->scenario();
        $id = $this->create($company, $order);
        $this->travelTo(Carbon::parse('2027-01-04 10:00:00', 'UTC'));
        $path = $this->path($company).'/'.$id;
        $this->getJson($path)->assertOk()->assertJsonPath('data.can_cancel', false)
            ->assertJsonPath('data.can_reschedule', false);
        $this->postJson($path.'/cancel', ['reason' => 'Past'])->assertStatus(409);
        $this->postJson($path.'/reschedule', [...$this->input($order), 'reason' => 'Past'])->assertStatus(409);
        $this->postJson($this->base($company).'/work-orders/'.$order.'/transitions/cancel', ['reason' => 'Job cancelled'])->assertOk();
        $this->getJson($path)->assertOk()->assertJsonPath('data.status', 'scheduled');
    }

    public function test_database_rejects_cross_company_technician_reference(): void
    {
        [$company, , , $order] = $this->scenario();
        [, , $other] = $this->scenario();
        $record = WorkOrder::query()->where('public_id', $order)->firstOrFail();
        $profile = TechnicianProfile::query()->where('public_id', $other)->firstOrFail();
        $this->expectException(QueryException::class);
        $appointment = new Appointment;
        $appointment->forceFill([
            'company_id' => $company->getKey(), 'work_order_id' => $record->getKey(), 'technician_profile_id' => $profile->getKey(),
            'created_by' => $record->created_by, 'timezone' => 'Europe/Berlin',
            'starts_at' => '2027-01-04 07:00:00', 'ends_at' => '2027-01-04 08:00:00',
            'local_starts_at' => '2027-01-04 08:00:00', 'local_ends_at' => '2027-01-04 09:00:00',
        ])->save();
    }

    /** @return array{Company, CompanyMembership, string, string} */
    private function scenario(): array
    {
        $company = Company::factory()->create();
        $this->manager($company);
        $member = $this->member($company, User::factory()->create(), CompanyRole::Technician);
        $profile = $this->profile($company, $member);
        $order = $this->order($company, $this->parent($company), $member);

        return [$company, $member, $profile, $order];
    }

    private function base(Company $company): string
    {
        return '/api/v1/companies/'.$company->public_id;
    }

    private function path(Company $company): string
    {
        return $this->base($company).'/appointments';
    }

    private function calendar(Company $company): string
    {
        return $this->path($company).'?from=2027-01-01&to=2027-02-01&timezone=Europe%2FBerlin';
    }

    private function manager(Company $company, CompanyRole $role = CompanyRole::CompanyAdmin): User
    {
        $user = User::factory()->create();
        $this->member($company, $user, $role);
        $this->actingAs($user, 'sanctum');

        return $user;
    }

    private function member(Company $company, User $user, CompanyRole $role): CompanyMembership
    {
        $member = new CompanyMembership;
        $member->forceFill(['company_id' => $company->getKey(), 'user_id' => $user->getKey()])->save();
        $record = new CompanyMembershipRole;
        $record->forceFill(['company_membership_id' => $member->getKey(), 'role' => $role])->save();

        return $member;
    }

    private function profile(Company $company, CompanyMembership $member): string
    {
        $path = $this->base($company).'/technicians';
        $id = $this->postJson($path, [
            'membership_id' => $member->public_id, 'timezone' => 'Europe/Berlin', 'skills' => [],
        ])->assertCreated()->json('data.id');
        $this->assertIsString($id);
        $this->putJson($path.'/'.$id.'/working-hours', ['working_hours' => [
            ['weekday' => 1, 'starts_at' => '08:00', 'ends_at' => '12:00'],
            ['weekday' => 1, 'starts_at' => '13:00', 'ends_at' => '17:00'],
        ]])->assertOk();

        return $id;
    }

    /** @return array<string, string> */
    private function customerInput(Company $company): array
    {
        $customer = Customer::factory()->for($company)->create();
        $address = CustomerAddress::factory()->for($customer)->create(['company_id' => $company->getKey()]);

        return [
            'customer_id' => (string) $customer->public_id,
            'customer_address_id' => (string) $address->public_id,
            'subject' => 'Heating',
            'description' => 'Repair heating.',
        ];
    }

    private function parent(Company $company): string
    {
        $path = $this->base($company).'/service-requests';
        $id = $this->postJson($path, $this->customerInput($company))->assertCreated()->json('data.id');
        $this->assertIsString($id);
        $this->postJson($path.'/'.$id.'/transitions/review')->assertOk();
        $this->postJson($path.'/'.$id.'/transitions/accept')->assertOk();

        return $id;
    }

    private function order(Company $company, string $parent, ?CompanyMembership $member = null): string
    {
        $path = $this->base($company).'/work-orders';
        $id = $this->postJson($path, ['service_request_id' => $parent, 'title' => 'Heating repair', 'description' => 'Repair heating.'])
            ->assertCreated()->json('data.id');
        $this->assertIsString($id);
        if ($member !== null) {
            $this->putJson($path.'/'.$id.'/assignment', ['membership_id' => $member->public_id])->assertOk();
        }

        return $id;
    }

    /** @return array<string, string|bool> */
    private function input(string $order, string $start = '2027-01-04T08:00', string $end = '2027-01-04T09:00'): array
    {
        return [
            'work_order_id' => $order,
            'starts_at' => $start,
            'ends_at' => $end,
            'timezone' => 'Europe/Berlin',
            'shared_with_customer' => false,
            'notes' => 'Bring spare parts.',
        ];
    }

    private function create(Company $company, string $order): string
    {
        $id = $this->postJson($this->path($company), $this->input($order))->assertCreated()->json('data.id');
        $this->assertIsString($id);

        return $id;
    }
}
