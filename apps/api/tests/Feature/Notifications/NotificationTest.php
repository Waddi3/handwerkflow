<?php

declare(strict_types=1);

namespace Tests\Feature\Notifications;

use App\Models\User;
use App\Modules\Companies\Enums\CompanyRole;
use App\Modules\Companies\Enums\CompanyStatus;
use App\Modules\Companies\Models\Company;
use App\Modules\Companies\Models\CompanyMembership;
use App\Modules\Companies\Models\CompanyMembershipRole;
use App\Modules\Customers\Models\Customer;
use App\Modules\Customers\Models\CustomerAddress;
use Illuminate\Database\QueryException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Tests\TestCase;

class NotificationTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->travelTo(Carbon::parse('2026-12-17 12:00:00', 'UTC'));
    }

    protected function tearDown(): void
    {
        $this->travelBack();
        parent::tearDown();
    }

    public function test_inbox_requires_verified_active_operational_membership_and_has_no_platform_bypass(): void
    {
        $company = Company::factory()->create();
        $url = $this->inbox($company);
        $this->getJson($url)->assertUnauthorized();
        $this->actingAs(User::factory()->create(['is_super_admin' => true]), 'sanctum')->getJson($url)->assertNotFound();
        $unverified = User::factory()->unverified()->create();
        $this->member($company, $unverified, CompanyRole::CompanyAdmin);
        $this->actingAs($unverified, 'sanctum')->getJson($url)->assertForbidden();
        $manager = User::factory()->create();
        $member = $this->member($company, $manager, CompanyRole::CompanyAdmin);
        $this->actingAs($manager, 'sanctum')->getJson($url)->assertOk()
            ->assertHeader('Cache-Control', 'no-store, private')->assertJsonPath('data.unread_count', 0)
            ->assertJsonPath('data.items', []);
        $this->getJson($url.'?status=unknown')->assertUnprocessable();
        $member->forceFill(['status' => 'inactive'])->save();
        $this->getJson($url.'/unread-count')->assertNotFound();
        $member->forceFill(['status' => 'active'])->save();
        $company->forceFill(['status' => CompanyStatus::Suspended])->save();
        $this->postJson($url.'/read-all')->assertNotFound();
    }

    public function test_public_intake_notifies_only_eligible_company_managers_once_without_customer_details(): void
    {
        $company = Company::factory()->create();
        $other = Company::factory()->create();
        $manager = User::factory()->create();
        $dispatcher = User::factory()->create();
        $technician = User::factory()->create();
        $outside = User::factory()->create();
        $this->member($company, $manager, CompanyRole::CompanyAdmin);
        $this->member($company, $dispatcher, CompanyRole::Dispatcher);
        $this->member($company, $technician, CompanyRole::Technician);
        $this->member($other, $outside, CompanyRole::CompanyAdmin);
        $this->member($company, User::factory()->unverified()->create(), CompanyRole::CompanyAdmin);
        $inactive = $this->member($company, User::factory()->create(), CompanyRole::CompanyAdmin);
        $inactive->forceFill(['status' => 'inactive'])->save();
        $input = $this->publicInput();
        $url = '/api/v1/public/companies/'.$company->slug.'/service-requests';
        $id = $this->postJson($url, $input)->assertCreated()->json('data.reference');
        $this->postJson($url, $input)->assertOk()->assertJsonPath('data.reference', $id);
        $this->assertDatabaseCount('workspace_notifications', 2);
        foreach ([$manager, $dispatcher] as $user) {
            $this->actingAs($user, 'sanctum')->getJson($this->inbox($company))->assertOk()
                ->assertJsonPath('data.unread_count', 1)->assertJsonCount(1, 'data.items')
                ->assertJsonPath('data.items.0.type', 'request_received')
                ->assertJsonPath('data.items.0.target_kind', 'service_request')->assertJsonPath('data.items.0.target_id', $id)
                ->assertJsonMissingPath('data.items.0.recipient_membership_id')
                ->assertJsonMissingPath('data.items.0.source_event_id')
                ->assertDontSee('private-customer@example.test')->assertDontSee('Private customer problem');
        }
        $this->actingAs($technician, 'sanctum')->getJson($this->inbox($company))->assertOk()->assertJsonPath('data.unread_count', 0);
        $this->actingAs($outside, 'sanctum')->getJson($this->inbox($other))->assertOk()->assertJsonPath('data.unread_count', 0);
    }

    public function test_read_and_read_all_are_idempotent_and_isolated_by_membership_and_company(): void
    {
        $company = Company::factory()->create();
        $other = Company::factory()->create();
        $manager = User::factory()->create();
        $second = User::factory()->create();
        $this->member($company, $manager, CompanyRole::CompanyAdmin);
        $this->member($other, $manager, CompanyRole::CompanyAdmin);
        $this->member($company, $second, CompanyRole::Dispatcher);
        $this->submitPublic($company);
        $this->submitPublic($company);
        $this->submitPublic($other);

        $url = $this->inbox($company);
        $this->actingAs($second, 'sanctum');
        $foreign = $this->getJson($url)->assertOk()->json('data.items.0.id');
        $this->assertIsString($foreign);
        $this->actingAs($manager, 'sanctum');
        $mine = $this->getJson($url)->assertOk()->assertJsonPath('data.unread_count', 2)->json('data.items.0.id');
        $this->assertIsString($mine);
        $this->postJson($url.'/'.$foreign.'/read')->assertNotFound();
        $this->postJson($this->inbox($other).'/'.$mine.'/read')->assertNotFound();
        $this->postJson($url.'/'.$mine.'/read')->assertOk()->assertJsonPath('data.unread_count', 1);
        $this->postJson($url.'/'.$mine.'/read')->assertOk()->assertJsonPath('data.unread_count', 1);
        $this->getJson($url.'?status=unread')->assertOk()->assertJsonCount(1, 'data.items');
        $this->assertNotNull(DB::table('workspace_notifications')->where('public_id', $mine)->value('read_at'));
        $this->postJson($url.'/read-all')->assertOk()->assertJsonPath('data.unread_count', 0);
        $this->postJson($url.'/read-all')->assertOk()->assertJsonPath('data.unread_count', 0);
        $this->getJson($url)->assertOk()->assertJsonCount(2, 'data.items');
        $this->getJson($this->inbox($other).'/unread-count')->assertOk()->assertJsonPath('data.unread_count', 1);
        $this->actingAs($second, 'sanctum')->getJson($url.'/unread-count')->assertOk()->assertJsonPath('data.unread_count', 2);
    }

    public function test_assignment_notifies_new_technician_and_reassignment_hides_old_target(): void
    {
        [$company, $manager, $technician, , $order] = $this->scenario();
        $url = $this->inbox($company);
        $this->actingAs($technician, 'sanctum');
        $old = $this->getJson($url)->assertOk()->assertJsonPath('data.unread_count', 1)
            ->assertJsonPath('data.items.0.type', 'order_assigned')
            ->assertJsonPath('data.items.0.target_id', $order)->json('data.items.0.id');
        $this->assertIsString($old);

        $this->actingAs($manager, 'sanctum');
        $new = User::factory()->create();
        $member = $this->member($company, $new, CompanyRole::Technician);
        $this->profile($company, $member);
        $orderPath = $this->base($company).'/work-orders/'.$order;
        $this->putJson($orderPath.'/assignment', ['membership_id' => $member->public_id])->assertUnprocessable();
        $this->putJson($orderPath.'/assignment', ['membership_id' => $member->public_id, 'reason' => 'Shift change'])->assertOk();
        $this->postJson($orderPath.'/transitions/cancel', ['reason' => 'Job cancelled'])->assertOk();
        $this->actingAs($technician, 'sanctum')->getJson($url)->assertOk()->assertJsonPath('data.items', []);
        $this->postJson($url.'/'.$old.'/read')->assertNotFound();
        $this->actingAs($new, 'sanctum')->getJson($url)->assertOk()->assertJsonPath('data.unread_count', 2)
            ->assertJsonPath('data.items.0.type', 'order_cancelled')
            ->assertJsonPath('data.items.1.type', 'order_assigned');
    }

    public function test_appointment_events_notify_assignee_and_failed_actions_do_not_create_notifications(): void
    {
        [$company, $manager, $technician, , $order] = $this->scenario();
        $path = $this->base($company).'/appointments';
        $input = [
            'work_order_id' => $order, 'starts_at' => '2027-01-04T08:00', 'ends_at' => '2027-01-04T09:00',
            'timezone' => 'Europe/Berlin', 'shared_with_customer' => false, 'notes' => 'Private appointment note',
        ];
        $id = $this->postJson($path, $input)->assertCreated()->json('data.id');
        $this->assertIsString($id);
        $this->postJson($path, $input)->assertStatus(409);
        $this->postJson($path.'/'.$id.'/reschedule', [...$input, 'starts_at' => '2027-01-04T09:00',
            'ends_at' => '2027-01-04T10:00', 'reason' => 'Moved'])->assertOk();
        $this->postJson($path.'/'.$id.'/cancel', ['reason' => 'Cancelled'])->assertOk();
        $this->postJson($path.'/'.$id.'/cancel', ['reason' => 'Duplicate'])->assertStatus(409);
        $this->actingAs($technician, 'sanctum')->getJson($this->inbox($company))->assertOk()
            ->assertJsonPath('data.unread_count', 4)
            ->assertJsonPath('data.items.0.type', 'appointment_cancelled')
            ->assertJsonPath('data.items.1.type', 'appointment_rescheduled')
            ->assertJsonPath('data.items.2.type', 'appointment_scheduled')
            ->assertJsonPath('data.items.0.target_id', $id)->assertDontSee('Private appointment note');
        $this->actingAs($manager, 'sanctum')->getJson($this->inbox($company))->assertOk()->assertJsonPath('data.unread_count', 0);
    }

    public function test_report_submission_notifies_managers_and_review_notifies_only_author(): void
    {
        [$company, $manager, $technician, , $order] = $this->scenario();
        $dispatcher = User::factory()->create();
        $this->member($company, $dispatcher, CompanyRole::Dispatcher);
        $this->actingAs($technician, 'sanctum')->postJson($this->base($company).'/work-orders/'.$order.'/transitions/start')->assertOk();
        $input = [
            'work_order_id' => $order, 'outcome' => 'progress', 'summary' => 'Heating repaired', 'notes' => 'Private report note',
            'time_entries' => [['date' => '2026-12-17', 'kind' => 'labor', 'minutes' => 60]], 'materials' => [],
        ];
        $report = $this->postJson($this->base($company).'/work-reports', $input)->assertCreated()->json('data.id');
        $this->assertIsString($report);
        $path = $this->base($company).'/work-reports/'.$report;
        $this->assertDatabaseCount('workspace_notifications', 1);
        $this->postJson($path.'/transitions/submit', ['version' => 1])->assertOk();
        $this->postJson($path.'/transitions/submit', ['version' => 1])->assertStatus(409);
        $this->actingAs($dispatcher, 'sanctum')->getJson($this->inbox($company))->assertOk()
            ->assertJsonPath('data.unread_count', 1)->assertJsonPath('data.items.0.type', 'report_submitted')
            ->assertJsonPath('data.items.0.target_id', $report)->assertDontSee('Private report note');
        $this->actingAs($manager, 'sanctum')->postJson($path.'/transitions/request_changes', ['version' => 2, 'reason' => 'Private reason'])->assertOk();
        $this->actingAs($technician, 'sanctum')->getJson($this->inbox($company))->assertOk()
            ->assertJsonPath('data.unread_count', 2)->assertJsonPath('data.items.0.type', 'report_changes_requested')->assertDontSee('Private reason');
        $this->putJson($path, [...$input, 'version' => 3, 'summary' => 'Corrected report'])->assertOk();
        $this->postJson($path.'/transitions/submit', ['version' => 4])->assertOk();
        $this->actingAs($manager, 'sanctum')->postJson($path.'/transitions/approve', ['version' => 5])->assertOk();
        $this->actingAs($technician, 'sanctum')->getJson($this->inbox($company))->assertOk()
            ->assertJsonPath('data.unread_count', 3)->assertJsonPath('data.items.0.type', 'report_approved');
    }

    public function test_role_changes_remove_old_manager_notifications_and_pagination_counts_all_visible_entries(): void
    {
        $company = Company::factory()->create();
        $manager = User::factory()->create();
        $member = $this->member($company, $manager, CompanyRole::Dispatcher);
        $this->submitPublic($company);
        $row = DB::table('workspace_notifications')->where('recipient_membership_id', $member->getKey())->first();
        $this->assertNotNull($row);
        for ($i = 2; $i <= 23; $i++) {
            DB::table('workspace_notifications')->insert([
                'company_id' => $row->company_id, 'recipient_membership_id' => $row->recipient_membership_id,
                'public_id' => (string) Str::ulid(), 'target_kind' => $row->target_kind, 'target_id' => $row->target_id,
                'type' => $row->type, 'audience' => $row->audience,
                'source_event_id' => $row->source_event_id + $i, 'created_at' => now(),
            ]);
        }
        $url = $this->inbox($company);
        $this->actingAs($manager, 'sanctum')->getJson($url)->assertOk()
            ->assertJsonPath('data.unread_count', 23)->assertJsonPath('data.pagination.total', 23)->assertJsonCount(20, 'data.items');
        $this->getJson($url.'?page=2')->assertOk()->assertJsonCount(3, 'data.items');
        DB::table('company_membership_roles')->where('company_membership_id', $member->getKey())->update(['role' => 'technician']);
        $this->getJson($url)->assertOk()->assertJsonPath('data.unread_count', 0);
        $this->postJson($url.'/'.$row->public_id.'/read')->assertNotFound();
    }

    public function test_database_rejects_cross_tenant_recipient(): void
    {
        $company = Company::factory()->create();
        $other = Company::factory()->create();
        $member = $this->member($other, User::factory()->create(), CompanyRole::CompanyAdmin);
        $this->expectException(QueryException::class);
        DB::table('workspace_notifications')->insert([
            'company_id' => $company->getKey(), 'recipient_membership_id' => $member->getKey(),
            'public_id' => (string) Str::ulid(), 'audience' => 'manager', 'type' => 'request_received',
            'target_kind' => 'service_request', 'target_id' => (string) Str::ulid(), 'source_event_id' => 1, 'created_at' => now(),
        ]);
    }

    private function base(Company $company): string
    {
        return '/api/v1/companies/'.$company->public_id;
    }

    private function inbox(Company $company): string
    {
        return $this->base($company).'/notifications';
    }

    private function member(Company $company, User $user, CompanyRole $role): CompanyMembership
    {
        $member = new CompanyMembership;
        $member->forceFill(['company_id' => $company->getKey(), 'user_id' => $user->getKey()])->save();
        $record = new CompanyMembershipRole;
        $record->forceFill(['company_membership_id' => $member->getKey(), 'role' => $role])->save();

        return $member;
    }

    /** @return array<string, string> */
    private function publicInput(): array
    {
        return [
            'submission_key' => bin2hex(random_bytes(32)), 'contact_name' => 'Anna Beispiel', 'email' => 'private-customer@example.test',
            'phone' => '+49 40 123456', 'street' => 'Musterstraße', 'house_number' => '10',
            'postal_code' => '20095', 'city' => 'Hamburg', 'country_code' => 'DE', 'subject' => 'Heating repair',
            'description' => 'Private customer problem',
        ];
    }

    private function submitPublic(Company $company): void
    {
        $this->postJson('/api/v1/public/companies/'.$company->slug.'/service-requests', $this->publicInput())->assertCreated();
    }

    private function profile(Company $company, CompanyMembership $member): void
    {
        $path = $this->base($company).'/technicians';
        $id = $this->postJson($path, [
            'membership_id' => $member->public_id, 'timezone' => 'Europe/Berlin', 'skills' => [],
        ])->assertCreated()->json('data.id');
        $this->assertIsString($id);
        $this->putJson($path.'/'.$id.'/working-hours', ['working_hours' => [
            ['weekday' => 1, 'starts_at' => '08:00', 'ends_at' => '17:00'],
        ]])->assertOk();
    }

    /** @return array{Company, User, User, CompanyMembership, string} */
    private function scenario(): array
    {
        $company = Company::factory()->create();
        $manager = User::factory()->create();
        $technician = User::factory()->create();
        $this->member($company, $manager, CompanyRole::CompanyAdmin);
        $member = $this->member($company, $technician, CompanyRole::Technician);
        $this->actingAs($manager, 'sanctum');
        $this->profile($company, $member);

        $customer = Customer::factory()->for($company)->create();
        $address = CustomerAddress::factory()->for($customer)->create(['company_id' => $company->getKey()]);
        $base = $this->base($company);
        $parent = $this->postJson($base.'/service-requests', [
            'customer_id' => $customer->public_id, 'customer_address_id' => $address->public_id,
            'subject' => 'Heating', 'description' => 'Repair heating.',
        ])->assertCreated()->json('data.id');
        $this->assertIsString($parent);
        $this->postJson($base.'/service-requests/'.$parent.'/transitions/review')->assertOk();
        $this->postJson($base.'/service-requests/'.$parent.'/transitions/accept')->assertOk();
        $order = $this->postJson($base.'/work-orders', [
            'service_request_id' => $parent, 'title' => 'Heating repair', 'description' => 'Private work instructions',
        ])->assertCreated()->json('data.id');
        $this->assertIsString($order);
        $this->putJson($base.'/work-orders/'.$order.'/assignment', ['membership_id' => $member->public_id])->assertOk();

        return [$company, $manager, $technician, $member, $order];
    }
}
