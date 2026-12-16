<?php

declare(strict_types=1);

namespace Tests\Feature\WorkReports;

use App\Models\User;
use App\Modules\Companies\Enums\CompanyRole;
use App\Modules\Companies\Enums\CompanyStatus;
use App\Modules\Companies\Models\Company;
use App\Modules\Companies\Models\CompanyMembership;
use App\Modules\Companies\Models\CompanyMembershipRole;
use App\Modules\Customers\Models\Customer;
use App\Modules\Customers\Models\CustomerAddress;
use App\Modules\WorkOrders\Models\WorkOrder;
use App\Modules\WorkReports\Models\WorkReport;
use Illuminate\Database\QueryException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Tests\TestCase;

class WorkReportManagementTest extends TestCase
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

    public function test_reports_require_verified_active_company_membership(): void
    {
        $company = Company::factory()->create();
        $path = $this->path($company);
        $this->getJson($path)->assertUnauthorized();
        $platform = User::factory()->create(['is_super_admin' => true]);
        $this->actingAs($platform, 'sanctum')->getJson($path)->assertNotFound();
        $unverified = User::factory()->unverified()->create();
        $this->member($company, $unverified, CompanyRole::CompanyAdmin);
        $this->actingAs($unverified, 'sanctum')->getJson($path)->assertForbidden();
        $manager = User::factory()->create();
        $this->member($company, $manager, CompanyRole::CompanyAdmin);
        $this->actingAs($manager, 'sanctum')->getJson($path)->assertOk()->assertJsonPath('data.pagination.total', 0);
        $company->forceFill(['status' => CompanyStatus::Suspended])->save();
        $this->getJson($path)->assertNotFound();
    }

    public function test_assigned_technician_creates_report_with_canonical_rows_computed_total_and_history(): void
    {
        [$company, , $technician, $member, , $order] = $this->scenario();
        $this->actingAs($technician, 'sanctum')->postJson($this->path($company), [
            ...$this->input($order),
            'company_id' => 999,
            'technician_membership_id' => 999,
            'status' => 'approved',
            'version' => 22,
            'total_minutes' => 999,
        ])->assertCreated()
            ->assertJsonPath('data.work_order_id', $order)
            ->assertJsonPath('data.membership_id', $member->public_id)
            ->assertJsonPath('data.status', 'draft')
            ->assertJsonPath('data.version', 1)
            ->assertJsonPath('data.total_minutes', 105)
            ->assertJsonPath('data.materials.0.quantity', '2.500')
            ->assertJsonPath('data.history.0.action', 'create')
            ->assertJsonPath('data.available_actions', ['update', 'submit'])
            ->assertJsonMissingPath('data.company_id')
            ->assertJsonMissingPath('data.technician_membership_id');
        $this->postJson($this->path($company), $this->input($order))->assertStatus(409);
    }

    public function test_only_assigned_technician_can_report_and_order_must_have_started(): void
    {
        [$company, $manager, $technician, , $parent, $order] = $this->scenario();
        $this->actingAs($manager, 'sanctum')->postJson($this->path($company), $this->input($order))->assertForbidden();
        $other = User::factory()->create();
        $this->member($company, $other, CompanyRole::Technician);
        $this->actingAs($other, 'sanctum')->postJson($this->path($company), $this->input($order))->assertNotFound();
        $this->actingAs($manager, 'sanctum');
        $unstarted = $this->order($company, $parent, $this->memberFor($company, $technician));
        $this->actingAs($technician, 'sanctum')->postJson($this->path($company), $this->input($unstarted))->assertStatus(409);
        $this->postJson($this->base($company).'/work-orders/'.$order.'/transitions/hold', ['reason' => 'Parts'])->assertOk();
        $this->postJson($this->path($company), $this->input($order))->assertStatus(409);
    }

    public function test_draft_validation_rejects_future_dates_invalid_materials_and_excessive_daily_minutes(): void
    {
        [$company, , $technician, , , $order] = $this->scenario();
        $this->actingAs($technician, 'sanctum');
        $input = $this->input($order);
        $this->postJson($this->path($company), [...$input, 'time_entries' => [
            ['date' => '2026-12-17', 'kind' => 'labor', 'minutes' => 60],
        ]])->assertUnprocessable()->assertJsonValidationErrors('time_entries.0.date');
        $this->postJson($this->path($company), [...$input, 'materials' => [
            ['description' => 'Pipe', 'quantity' => '0.000', 'unit' => 'm'],
        ]])->assertUnprocessable()->assertJsonValidationErrors('materials.0.quantity');
        $this->postJson($this->path($company), [...$input, 'time_entries' => [
            ['date' => '2026-12-16', 'kind' => 'labor', 'minutes' => 1400],
            ['date' => '2026-12-16', 'kind' => 'travel', 'minutes' => 50],
        ]])->assertUnprocessable()->assertJsonValidationErrors('time_entries');
        $id = $this->draft($company, $order, [...$input, 'time_entries' => [], 'materials' => []]);
        $this->postJson($this->path($company).'/'.$id.'/transitions/submit', ['version' => 1])->assertStatus(409);
    }

    public function test_draft_updates_use_optimistic_version_and_preserve_previous_snapshot(): void
    {
        [$company, , $technician, , , $order] = $this->scenario();
        $this->actingAs($technician, 'sanctum');
        $id = $this->draft($company, $order);
        $path = $this->path($company).'/'.$id;
        $update = [...$this->input($order), 'summary' => 'Corrected description', 'version' => 1];
        $this->putJson($path, $update)->assertOk()
            ->assertJsonPath('data.version', 2)->assertJsonPath('data.summary', 'Corrected description')
            ->assertJsonPath('data.history.1.previous.summary', 'Heater repaired')
            ->assertJsonPath('data.history.1.current.summary', 'Corrected description');
        $this->putJson($path, $update)->assertStatus(409);
        $this->postJson($path.'/transitions/submit', ['version' => 1])->assertStatus(409);
        $this->postJson($path.'/transitions/submit', ['version' => 2])->assertOk()->assertJsonPath('data.status', 'submitted');
        $this->putJson($path, [...$update, 'version' => 3])->assertStatus(409);
    }

    public function test_manager_returns_report_for_changes_and_only_author_can_correct_and_resubmit(): void
    {
        [$company, $manager, $technician, , , $order] = $this->scenario();
        $this->actingAs($technician, 'sanctum');
        $id = $this->submitted($company, $order);
        $path = $this->path($company).'/'.$id;
        $this->postJson($path.'/transitions/approve', ['version' => 2])->assertForbidden();
        $this->actingAs($manager, 'sanctum')->postJson($path.'/transitions/request_changes', ['version' => 2])->assertUnprocessable();
        $this->postJson($path.'/transitions/request_changes', ['version' => 2, 'reason' => 'Clarify materials'])->assertOk()
            ->assertJsonPath('data.status', 'changes_requested')->assertJsonPath('data.review_reason', 'Clarify materials');
        $this->putJson($path, [...$this->input($order), 'version' => 3])->assertForbidden();
        $this->actingAs($technician, 'sanctum')->putJson($path, [...$this->input($order), 'version' => 3, 'summary' => 'Clarified materials'])
            ->assertOk()->assertJsonPath('data.version', 4);
        $this->postJson($path.'/transitions/submit', ['version' => 4])->assertOk()
            ->assertJsonPath('data.status', 'submitted')->assertJsonPath('data.review_reason', null)
            ->assertJsonPath('data.history.2.reason', 'Clarify materials');
        $this->actingAs($manager, 'sanctum')->postJson($path.'/transitions/approve', ['version' => 2])->assertStatus(409);
        $this->postJson($path.'/transitions/approve', ['version' => 5])->assertOk()->assertJsonPath('data.status', 'approved');
    }

    public function test_progress_report_does_not_complete_order_and_final_approval_completes_it(): void
    {
        [$company, $manager, $technician, , $parent, $order] = $this->scenario();
        $this->actingAs($technician, 'sanctum');
        $progress = $this->submitted($company, $order, [...$this->input($order), 'outcome' => 'progress']);
        $this->actingAs($manager, 'sanctum')->postJson($this->path($company).'/'.$progress.'/transitions/approve', ['version' => 2])
            ->assertOk()->assertJsonPath('data.status', 'approved')->assertJsonPath('data.work_order_status', 'in_progress');
        $this->actingAs($technician, 'sanctum');
        $final = $this->submitted($company, $order);
        $this->actingAs($manager, 'sanctum')->postJson($this->path($company).'/'.$final.'/transitions/approve', ['version' => 2])
            ->assertOk()->assertJsonPath('data.status', 'approved')->assertJsonPath('data.work_order_status', 'completed');
        $this->getJson($this->base($company).'/work-orders/'.$order)
            ->assertOk()->assertJsonPath('data.status', 'completed')->assertJsonPath('data.history.3.action', 'complete');
        $this->postJson($this->path($company).'/'.$final.'/transitions/void', ['version' => 3, 'reason' => 'No'])->assertStatus(409);
        $this->actingAs($technician, 'sanctum')->postJson($this->path($company), $this->input($order))->assertStatus(409);
        $this->actingAs($manager, 'sanctum')->getJson($this->base($company).'/service-requests/'.$parent)
            ->assertOk()->assertJsonPath('data.status', 'in_progress');
    }

    public function test_final_approval_rejects_future_bookings_and_rolls_back_then_succeeds_after_cancel(): void
    {
        [$company, $manager, $technician, , , $order] = $this->scenario();
        $this->actingAs($manager, 'sanctum');
        $appointment = $this->postJson($this->base($company).'/appointments', [
            'work_order_id' => $order, 'timezone' => 'Europe/Berlin', 'starts_at' => '2026-12-21T09:00', 'ends_at' => '2026-12-21T10:00', 'shared_with_customer' => false,
        ])->assertCreated()->json('data.id');
        $this->assertIsString($appointment);
        $this->actingAs($technician, 'sanctum');
        $report = $this->submitted($company, $order);
        $path = $this->path($company).'/'.$report;
        $this->actingAs($manager, 'sanctum')->postJson($path.'/transitions/approve', ['version' => 2])->assertStatus(409);
        $this->getJson($path)->assertOk()->assertJsonPath('data.status', 'submitted')->assertJsonPath('data.version', 2)->assertJsonCount(2, 'data.history');
        $this->postJson($this->base($company).'/appointments/'.$appointment.'/cancel', ['reason' => 'Work already performed'])->assertOk();
        $this->postJson($path.'/transitions/approve', ['version' => 2])->assertOk()->assertJsonPath('data.work_order_status', 'completed');
    }

    public function test_resolution_requires_completed_and_no_unfinished_orders_then_can_close(): void
    {
        [$company, $manager, $technician, , $parent, $order] = $this->scenario();
        $requestPath = $this->base($company).'/service-requests/'.$parent;
        $this->actingAs($manager, 'sanctum');
        $other = $this->order($company, $parent);
        $this->postJson($requestPath.'/transitions/resolve')->assertStatus(409);
        $this->postJson($requestPath.'/transitions/close')->assertStatus(409);
        $this->actingAs($technician, 'sanctum');
        $final = $this->submitted($company, $order);
        $this->actingAs($manager, 'sanctum')->postJson($this->path($company).'/'.$final.'/transitions/approve', ['version' => 2])->assertOk();
        $this->postJson($requestPath.'/transitions/resolve')->assertStatus(409);
        $this->postJson($this->base($company).'/work-orders/'.$other.'/transitions/cancel', ['reason' => 'No longer needed'])->assertOk();
        $this->postJson($requestPath.'/transitions/resolve')->assertOk()->assertJsonPath('data.status', 'resolved');
        $this->postJson($requestPath.'/transitions/close')->assertOk()->assertJsonPath('data.status', 'closed')
            ->assertJsonPath('data.history.4.action', 'resolve')->assertJsonPath('data.history.5.action', 'close');
        $this->postJson($requestPath.'/transitions/close')->assertStatus(409);
        $this->postJson($this->base($company).'/work-orders', [
            'service_request_id' => $parent, 'title' => 'Extra', 'description' => 'Extra',
        ])->assertStatus(409);
    }

    public function test_open_report_must_be_explicitly_voided_before_order_cancellation(): void
    {
        [$company, $manager, $technician, , , $order] = $this->scenario();
        $this->actingAs($technician, 'sanctum');
        $report = $this->draft($company, $order);
        $path = $this->path($company).'/'.$report;
        $this->postJson($path.'/transitions/void', ['version' => 1, 'reason' => 'No'])->assertForbidden();
        $this->actingAs($manager, 'sanctum')->postJson($this->base($company).'/work-orders/'.$order.'/transitions/cancel', ['reason' => 'Stopped'])->assertStatus(409);
        $this->postJson($path.'/transitions/void', ['version' => 1])->assertUnprocessable();
        $this->postJson($path.'/transitions/void', ['version' => 1, 'reason' => 'Job stopped'])->assertOk()
            ->assertJsonPath('data.status', 'voided')->assertJsonCount(2, 'data.history');
        $this->postJson($this->base($company).'/work-orders/'.$order.'/transitions/cancel', ['reason' => 'Stopped'])->assertOk();
        $this->getJson($path)->assertOk()->assertJsonPath('data.status', 'voided');
    }

    public function test_manager_with_technician_role_cannot_review_own_report(): void
    {
        [$company, , $technician, $member, , $order] = $this->scenario();
        $role = new CompanyMembershipRole;
        $role->forceFill(['company_membership_id' => $member->getKey(), 'role' => CompanyRole::Dispatcher])->save();
        $this->actingAs($technician, 'sanctum');
        $id = $this->submitted($company, $order);
        $path = $this->path($company).'/'.$id;
        $this->postJson($path.'/transitions/approve', ['version' => 2])->assertForbidden();
        $this->postJson($path.'/transitions/request_changes', ['version' => 2, 'reason' => 'No'])->assertForbidden();
    }

    public function test_reports_are_scoped_to_author_and_company_even_for_multi_company_manager(): void
    {
        [$company, $manager, $technician, , , $order] = $this->scenario();
        $this->actingAs($technician, 'sanctum');
        $id = $this->draft($company, $order);
        $otherTechnician = User::factory()->create();
        $this->member($company, $otherTechnician, CompanyRole::Technician);
        $this->actingAs($otherTechnician, 'sanctum')->getJson($this->path($company))->assertJsonPath('data.pagination.total', 0);
        $this->getJson($this->path($company).'/'.$id)->assertNotFound();
        $this->putJson($this->path($company).'/'.$id, [...$this->input($order), 'version' => 1])->assertNotFound();
        [$other] = $this->scenario();
        $this->member($other, $manager, CompanyRole::CompanyAdmin);
        $this->actingAs($manager, 'sanctum')->getJson($this->path($other).'/'.$id)->assertNotFound();
        $this->postJson($this->path($other).'/'.$id.'/transitions/approve', ['version' => 1])->assertNotFound();
        $this->getJson($this->path($company).'?search=HEATER&status=draft&work_order_id='.$order)->assertOk()->assertJsonPath('data.pagination.total', 1);
        $this->getJson($this->path($company).'?scope=mine')->assertOk()->assertJsonPath('data.pagination.total', 0);
    }

    public function test_database_rejects_cross_company_report_references(): void
    {
        [$company, , , , , $order] = $this->scenario();
        [, , , $otherMember] = $this->scenario();
        $record = WorkOrder::query()->where('public_id', $order)->firstOrFail();
        $report = new WorkReport;
        $this->expectException(QueryException::class);
        $report->forceFill([
            'company_id' => $company->getKey(), 'work_order_id' => $record->getKey(),
            'technician_membership_id' => $otherMember->getKey(),
            'outcome' => 'progress', 'summary' => 'Invalid', 'time_entries' => [], 'materials' => [],
        ])->save();
    }

    /** @return array{Company, User, User, CompanyMembership, string, string} */
    private function scenario(): array
    {
        $company = Company::factory()->create();
        $manager = User::factory()->create();
        $this->member($company, $manager, CompanyRole::CompanyAdmin);
        $technician = User::factory()->create();
        $member = $this->member($company, $technician, CompanyRole::Technician);
        $this->actingAs($manager, 'sanctum');
        $profile = $this->postJson($this->base($company).'/technicians', [
            'membership_id' => $member->public_id, 'timezone' => 'Europe/Berlin', 'skills' => [],
        ])->assertCreated()->json('data.id');
        $this->assertIsString($profile);
        $this->putJson($this->base($company).'/technicians/'.$profile.'/working-hours', [
            'working_hours' => [['weekday' => 1, 'starts_at' => '08:00', 'ends_at' => '17:00']],
        ])->assertOk();

        $customer = Customer::factory()->for($company)->create();
        $address = CustomerAddress::factory()->for($customer)->create(['company_id' => $company->getKey()]);
        $parent = $this->postJson($this->base($company).'/service-requests', [
            'customer_id' => $customer->public_id, 'customer_address_id' => $address->public_id, 'subject' => 'Heating', 'description' => 'Repair heating',
        ])->assertCreated()->json('data.id');
        $this->assertIsString($parent);
        $this->postJson($this->base($company).'/service-requests/'.$parent.'/transitions/review')->assertOk();
        $this->postJson($this->base($company).'/service-requests/'.$parent.'/transitions/accept')->assertOk();
        $order = $this->order($company, $parent, $member);
        $this->actingAs($technician, 'sanctum')->postJson($this->base($company).'/work-orders/'.$order.'/transitions/start')->assertOk();

        return [$company, $manager, $technician, $member, $parent, $order];
    }

    private function member(Company $company, User $user, CompanyRole $role): CompanyMembership
    {
        $member = new CompanyMembership;
        $member->forceFill(['company_id' => $company->getKey(), 'user_id' => $user->getKey()])->save();
        $entry = new CompanyMembershipRole;
        $entry->forceFill(['company_membership_id' => $member->getKey(), 'role' => $role])->save();

        return $member;
    }

    private function memberFor(Company $company, User $user): CompanyMembership
    {
        return CompanyMembership::query()->where('company_id', $company->getKey())->where('user_id', $user->getKey())->firstOrFail();
    }

    private function base(Company $company): string
    {
        return '/api/v1/companies/'.$company->public_id;
    }

    private function path(Company $company): string
    {
        return $this->base($company).'/work-reports';
    }

    private function order(Company $company, string $parent, ?CompanyMembership $member = null): string
    {
        $path = $this->base($company).'/work-orders';
        $id = $this->postJson($path, ['service_request_id' => $parent, 'title' => 'Heating repair', 'description' => 'Repair heating'])
            ->assertCreated()->json('data.id');
        $this->assertIsString($id);
        if ($member !== null) {
            $this->putJson($path.'/'.$id.'/assignment', ['membership_id' => $member->public_id])->assertOk();
        }

        return $id;
    }

    /** @return array<string, mixed> */
    private function input(string $order): array
    {
        return [
            'work_order_id' => $order, 'outcome' => 'completed', 'summary' => 'Heater repaired', 'notes' => 'Private technician note',
            'time_entries' => [
                ['date' => '2026-12-16', 'kind' => 'labor', 'minutes' => 90],
                ['date' => '2026-12-16', 'kind' => 'travel', 'minutes' => 15],
            ],
            'materials' => [['description' => 'Copper pipe', 'quantity' => '2.500', 'unit' => 'm']],
        ];
    }

    /** @param array<string, mixed>|null $input */
    private function draft(Company $company, string $order, ?array $input = null): string
    {
        $id = $this->postJson($this->path($company), $input ?? $this->input($order))->assertCreated()->json('data.id');
        $this->assertIsString($id);

        return $id;
    }

    /** @param array<string, mixed>|null $input */
    private function submitted(Company $company, string $order, ?array $input = null): string
    {
        $id = $this->draft($company, $order, $input);
        $this->postJson($this->path($company).'/'.$id.'/transitions/submit', ['version' => 1])->assertOk();

        return $id;
    }
}
