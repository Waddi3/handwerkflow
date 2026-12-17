<?php

declare(strict_types=1);

namespace Tests\Feature\Dashboard;

use App\Models\User;
use App\Modules\Companies\Enums\CompanyRole;
use App\Modules\Companies\Enums\CompanyStatus;
use App\Modules\Companies\Models\Company;
use App\Modules\Companies\Models\CompanyInvitation;
use App\Modules\Companies\Models\CompanyMembership;
use App\Modules\Companies\Models\CompanyMembershipRole;
use App\Modules\Customers\Models\Customer;
use App\Modules\Customers\Models\CustomerAddress;
use App\Modules\Scheduling\Models\Appointment;
use App\Modules\ServiceRequests\Models\ServiceRequest;
use App\Modules\Technicians\Models\TechnicianProfile;
use App\Modules\WorkOrders\Models\WorkOrder;
use App\Modules\WorkReports\Models\WorkReport;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Str;
use Tests\TestCase;

class DashboardTest extends TestCase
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

    public function test_platform_dashboard_is_restricted_to_verified_platform_administrators(): void
    {
        $path = '/api/v1/platform/dashboard';
        $this->getJson($path)->assertUnauthorized();

        $manager = User::factory()->create();
        $this->member(Company::factory()->create(), $manager, CompanyRole::CompanyAdmin);
        $this->actingAs($manager, 'sanctum')->getJson($path)->assertForbidden();

        $unverified = User::factory()->unverified()->create(['is_super_admin' => true]);
        $this->actingAs($unverified, 'sanctum')->getJson($path)->assertForbidden();

        $platform = User::factory()->create(['is_super_admin' => true]);
        $this->actingAs($platform, 'sanctum')->getJson($path)->assertOk()
            ->assertHeader('Cache-Control', 'no-store, private');
    }

    public function test_platform_counts_company_state_and_verified_admin_readiness_without_tenant_operational_data(): void
    {
        $active = Company::factory()->create();
        $withoutAdmin = Company::factory()->create();
        $unverifiedAdmin = Company::factory()->create();
        $suspended = Company::factory()->create(['status' => CompanyStatus::Suspended]);
        $this->member($active, User::factory()->create(), CompanyRole::CompanyAdmin);
        $this->member($withoutAdmin, User::factory()->create(), CompanyRole::Dispatcher);
        $this->member($unverifiedAdmin, User::factory()->unverified()->create(), CompanyRole::CompanyAdmin);
        $this->member($suspended, User::factory()->create(), CompanyRole::CompanyAdmin);
        Customer::factory()->for($active)->create(['email' => 'private-customer@example.test']);
        $platform = User::factory()->create(['is_super_admin' => true]);

        $this->actingAs($platform, 'sanctum')->getJson('/api/v1/platform/dashboard')->assertOk()
            ->assertJsonPath('data.companies.total', 4)
            ->assertJsonPath('data.companies.active', 3)
            ->assertJsonPath('data.companies.suspended', 1)
            ->assertJsonPath('data.companies.active_without_verified_admin', 2)
            ->assertJsonCount(4, 'data.recent_companies')
            ->assertJsonPath('data.recent_companies.0.id', $suspended->public_id)
            ->assertJsonMissingPath('data.recent_companies.0.email')
            ->assertJsonMissingPath('data.metrics')
            ->assertDontSee('private-customer@example.test');
    }

    public function test_empty_workspace_has_zero_metrics_and_empty_queues(): void
    {
        $company = Company::factory()->create();
        $manager = User::factory()->create();
        $this->member($company, $manager, CompanyRole::CompanyAdmin);

        $this->actingAs($manager, 'sanctum')->getJson($this->path($company))->assertOk()
            ->assertHeader('Cache-Control', 'no-store, private')
            ->assertJsonPath('data.scope', 'company')
            ->assertJsonPath('data.metrics.customers_active', 0)
            ->assertJsonPath('data.metrics.requests_open', 0)
            ->assertJsonPath('data.metrics.work_orders_active', 0)
            ->assertJsonPath('data.metrics.appointments_next_7_days', 0)
            ->assertJsonPath('data.metrics.reports_submitted', 0)
            ->assertJsonPath('data.team.active_memberships', 1)
            ->assertJsonPath('data.team.inactive_memberships', 0)
            ->assertJsonPath('data.team.pending_invitations', 0)
            ->assertJsonPath('data.queues.requests_to_review', [])
            ->assertJsonPath('data.queues.requests_to_close', [])
            ->assertJsonPath('data.queues.unassigned_work_orders', [])
            ->assertJsonPath('data.queues.submitted_reports', [])
            ->assertJsonPath('data.queues.upcoming_appointments', []);
    }

    public function test_workspace_requires_verified_active_membership_and_does_not_grant_platform_bypass(): void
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
        $member = $this->member($company, $manager, CompanyRole::CompanyAdmin);
        $this->actingAs($manager, 'sanctum')->getJson($path)->assertOk();
        $member->forceFill(['status' => 'inactive'])->save();
        $this->getJson($path)->assertNotFound();
        $member->forceFill(['status' => 'active'])->save();
        $company->forceFill(['status' => CompanyStatus::Suspended])->save();
        $this->getJson($path)->assertNotFound();
    }

    public function test_manager_metrics_and_queues_are_tenant_scoped_and_exclude_archived_customers(): void
    {
        $company = Company::factory()->create();
        $other = Company::factory()->create();
        $manager = User::factory()->create();
        $this->member($company, $manager, CompanyRole::CompanyAdmin);
        $this->member($other, $manager, CompanyRole::CompanyAdmin);
        $tech = $this->member($company, User::factory()->create(), CompanyRole::Technician);
        $this->profile($company, $tech, $manager);
        $customer = Customer::factory()->for($company)->create();
        Customer::factory()->for($company)->create(['archived_at' => now()]);
        Customer::factory()->for($other)->create();
        $new = $this->request($company, $manager, $customer, 'new', 'New installation');
        $this->request($company, $manager, $customer, 'under_review', 'Review service');
        $resolved = $this->request($company, $manager, $customer, 'resolved', 'Close this request');
        $parent = $this->request($company, $manager, $customer, 'in_progress', 'Repair');
        $unassigned = $this->order($company, $manager, $parent, 'unassigned', null, 'Unassigned service');
        $assigned = $this->order($company, $manager, $parent, 'in_progress', $tech, 'Current repair');
        $report = $this->report($company, $assigned, $tech, 'submitted', $manager);
        $this->order($company, $manager, $parent, 'completed', $tech, 'Completed service');

        $external = $this->request($other, $manager, Customer::factory()->for($other)->create(), 'accepted', 'Other company private request');
        $this->order($other, $manager, $external, 'unassigned', null, 'Other company private order');

        $this->actingAs($manager, 'sanctum')->getJson($this->path($company))->assertOk()
            ->assertJsonPath('data.metrics.customers_active', 1)
            ->assertJsonPath('data.metrics.requests_new', 1)
            ->assertJsonPath('data.metrics.requests_under_review', 1)
            ->assertJsonPath('data.metrics.requests_open', 3)
            ->assertJsonPath('data.metrics.requests_resolved', 1)
            ->assertJsonPath('data.metrics.work_orders_unassigned', 1)
            ->assertJsonPath('data.metrics.work_orders_active', 2)
            ->assertJsonPath('data.metrics.work_orders_completed', 1)
            ->assertJsonPath('data.metrics.reports_submitted', 1)
            ->assertJsonPath('data.metrics.technicians_assignable', 1)
            ->assertJsonPath('data.queues.requests_to_review.0.id', $new->public_id)
            ->assertJsonPath('data.queues.requests_to_close.0.id', $resolved->public_id)
            ->assertJsonPath('data.queues.unassigned_work_orders.0.id', $unassigned->public_id)
            ->assertJsonPath('data.queues.submitted_reports.0.id', $report->public_id)
            ->assertJsonMissingPath('data.queues.requests_to_review.0.email')
            ->assertJsonMissingPath('data.queues.unassigned_work_orders.0.company_id')
            ->assertJsonMissingPath('data.queues.submitted_reports.0.notes')
            ->assertDontSee('Other company private')
            ->assertDontSee('Private report notes');
    }

    public function test_dispatcher_has_operational_metrics_without_team_or_invitation_information(): void
    {
        $company = Company::factory()->create();
        $dispatcher = User::factory()->create();
        $this->member($company, $dispatcher, CompanyRole::Dispatcher);

        $this->actingAs($dispatcher, 'sanctum')->getJson($this->path($company))->assertOk()
            ->assertJsonPath('data.scope', 'company')
            ->assertJsonPath('data.metrics.technicians_assignable', 0)
            ->assertJsonMissingPath('data.team');
        $this->getJson($this->path($company).'?scope=mine')->assertForbidden();
    }

    public function test_company_administrator_sees_only_current_pending_invitations_and_memberships(): void
    {
        $company = Company::factory()->create();
        $manager = User::factory()->create();
        $this->member($company, $manager, CompanyRole::CompanyAdmin);
        $inactive = $this->member($company, User::factory()->create(), CompanyRole::Technician);
        $inactive->forceFill(['status' => 'inactive'])->save();
        $this->invite($company, $manager, now()->addDay());
        $this->invite($company, $manager, now()->subDay());
        $this->invite($company, $manager, now()->addDay(), revoked: true);
        $this->invite($company, $manager, now()->addDay(), accepted: true);
        $other = Company::factory()->create();
        $this->invite($other, $manager, now()->addDay());

        $this->actingAs($manager, 'sanctum')->getJson($this->path($company))->assertOk()
            ->assertJsonPath('data.team.active_memberships', 1)
            ->assertJsonPath('data.team.inactive_memberships', 1)
            ->assertJsonPath('data.team.pending_invitations', 1);
    }

    public function test_technician_dashboard_is_personal_and_cannot_request_company_scope(): void
    {
        $company = Company::factory()->create();
        $manager = User::factory()->create();
        $this->member($company, $manager, CompanyRole::CompanyAdmin);
        $technician = User::factory()->create();
        $mine = $this->member($company, $technician, CompanyRole::Technician);
        $other = $this->member($company, User::factory()->create(), CompanyRole::Technician);
        $customer = Customer::factory()->for($company)->create();
        $parent = $this->request($company, $manager, $customer, 'in_progress', 'Private company request');
        $mineOrder = $this->order($company, $manager, $parent, 'in_progress', $mine, 'My repair');
        $otherOrder = $this->order($company, $manager, $parent, 'in_progress', $other, 'Other technician order');
        $myReport = $this->report($company, $mineOrder, $mine, 'changes_requested', $manager);
        $this->report($company, $otherOrder, $other, 'draft', $manager);
        $mineProfile = $this->profile($company, $mine, $manager);
        $otherProfile = $this->profile($company, $other, $manager);
        $appointment = $this->appointment($company, $manager, $mineOrder, $mineProfile, '2026-12-17 09:00:00', '2026-12-17 10:00:00');
        $this->appointment($company, $manager, $otherOrder, $otherProfile, '2026-12-17 11:00:00', '2026-12-17 12:00:00');
        // A historical appointment must not become visible if its work order is no longer assigned to the technician.
        $this->appointment($company, $manager, $otherOrder, $mineProfile, '2026-12-18 09:00:00', '2026-12-18 10:00:00');

        $path = $this->path($company);
        $this->actingAs($technician, 'sanctum')->getJson($path)->assertOk()
            ->assertJsonPath('data.scope', 'mine')
            ->assertJsonPath('data.metrics.work_orders_in_progress', 1)
            ->assertJsonPath('data.metrics.reports_changes_requested', 1)
            ->assertJsonPath('data.metrics.reports_draft', 0)
            ->assertJsonPath('data.metrics.appointments_next_7_days', 1)
            ->assertJsonCount(1, 'data.queues.active_work_orders')
            ->assertJsonPath('data.queues.active_work_orders.0.id', $mineOrder->public_id)
            ->assertJsonPath('data.queues.reports_to_edit.0.id', $myReport->public_id)
            ->assertJsonPath('data.queues.upcoming_appointments.0.id', $appointment->public_id)
            ->assertJsonMissingPath('data.metrics.customers_active')
            ->assertJsonMissingPath('data.team')
            ->assertJsonMissingPath('data.queues.requests_to_review')
            ->assertDontSee('Other technician order')
            ->assertDontSee('Private appointment notes')
            ->assertDontSee('Private report notes');
        $this->getJson($path.'?scope=company')->assertForbidden();
        $this->getJson($path.'?scope=invalid')->assertUnprocessable();
    }

    public function test_dual_role_can_select_personal_scope_without_company_metrics(): void
    {
        $company = Company::factory()->create();
        $user = User::factory()->create();
        $member = $this->member($company, $user, CompanyRole::CompanyAdmin);
        $this->addRole($member, CompanyRole::Technician);
        $this->actingAs($user, 'sanctum')->getJson($this->path($company))->assertOk()
            ->assertJsonPath('data.scope', 'company')
            ->assertJsonPath('data.team.active_memberships', 1);
        $this->getJson($this->path($company).'?scope=mine')->assertOk()
            ->assertJsonPath('data.scope', 'mine')
            ->assertJsonMissingPath('data.team')
            ->assertJsonMissingPath('data.metrics.customers_active');
    }

    public function test_appointment_window_excludes_cancelled_finished_and_outside_entries(): void
    {
        $company = Company::factory()->create();
        $manager = User::factory()->create();
        $this->member($company, $manager, CompanyRole::CompanyAdmin);
        $tech = $this->member($company, User::factory()->create(), CompanyRole::Technician);
        $profile = $this->profile($company, $tech, $manager);
        $parent = $this->request($company, $manager, Customer::factory()->for($company)->create(), 'in_progress', 'Repair');
        $order = $this->order($company, $manager, $parent, 'in_progress', $tech, 'Repair');
        $ongoing = $this->appointment($company, $manager, $order, $profile, '2026-12-16 11:30:00', '2026-12-16 12:30:00');
        $next = $this->appointment($company, $manager, $order, $profile, '2026-12-17 09:00:00', '2026-12-17 10:00:00');
        $this->appointment($company, $manager, $order, $profile, '2026-12-15 09:00:00', '2026-12-15 10:00:00');
        $this->appointment($company, $manager, $order, $profile, '2026-12-23 12:00:00', '2026-12-23 13:00:00');
        $this->appointment($company, $manager, $order, $profile, '2026-12-19 09:00:00', '2026-12-19 10:00:00', true);

        $this->actingAs($manager, 'sanctum')->getJson($this->path($company))->assertOk()
            ->assertJsonPath('data.metrics.appointments_next_7_days', 2)
            ->assertJsonCount(2, 'data.queues.upcoming_appointments')
            ->assertJsonPath('data.queues.upcoming_appointments.0.id', $ongoing->public_id)
            ->assertJsonPath('data.queues.upcoming_appointments.1.id', $next->public_id)
            ->assertJsonPath('data.queues.upcoming_appointments.1.starts_at', '2026-12-17T09:00:00Z')
            ->assertJsonPath('data.queues.upcoming_appointments.1.timezone', 'Europe/Berlin');
    }

    public function test_queue_is_limited_but_metric_counts_every_matching_record(): void
    {
        $company = Company::factory()->create();
        $manager = User::factory()->create();
        $this->member($company, $manager, CompanyRole::CompanyAdmin);
        $customer = Customer::factory()->for($company)->create();
        $first = $this->request($company, $manager, $customer, 'new', 'First');
        for ($i = 0; $i < 6; $i++) {
            $this->request($company, $manager, $customer, 'new', 'Later '.$i);
        }

        $this->actingAs($manager, 'sanctum')->getJson($this->path($company))->assertOk()
            ->assertJsonPath('data.metrics.requests_new', 7)
            ->assertJsonCount(5, 'data.queues.requests_to_review')
            ->assertJsonPath('data.queues.requests_to_review.0.id', $first->public_id);
    }

    private function path(Company $company): string
    {
        return '/api/v1/companies/'.$company->public_id.'/dashboard';
    }

    private function member(Company $company, User $user, CompanyRole $role): CompanyMembership
    {
        $member = new CompanyMembership;
        $member->forceFill(['company_id' => $company->getKey(), 'user_id' => $user->getKey()])->save();
        $this->addRole($member, $role);

        return $member;
    }

    private function addRole(CompanyMembership $member, CompanyRole $role): void
    {
        $record = new CompanyMembershipRole;
        $record->forceFill(['company_membership_id' => $member->getKey(), 'role' => $role])->save();
    }

    private function request(Company $company, User $manager, Customer $customer, string $status, string $subject): ServiceRequest
    {
        $address = CustomerAddress::factory()->for($customer)->create(['company_id' => $company->getKey()]);
        $record = new ServiceRequest;
        $record->forceFill([
            'company_id' => $company->getKey(), 'customer_id' => $customer->getKey(),
            'customer_address_id' => $address->getKey(), 'created_by' => $manager->getKey(),
            'source' => 'internal', 'status' => $status, 'subject' => $subject,
            'description' => 'Private description', 'contact_name' => 'Private customer',
            'email' => 'private-customer@example.test', 'street' => 'Musterstraße',
            'house_number' => '10', 'postal_code' => '20095', 'city' => 'Hamburg', 'country_code' => 'DE',
        ])->save();

        return $record;
    }

    private function order(Company $company, User $manager, ServiceRequest $parent, string $status, ?CompanyMembership $assigned, string $title): WorkOrder
    {
        $record = new WorkOrder;
        $record->forceFill([
            'company_id' => $company->getKey(), 'service_request_id' => $parent->getKey(),
            'created_by' => $manager->getKey(), 'assigned_membership_id' => $assigned?->getKey(),
            'status' => $status, 'title' => $title, 'description' => 'Private instructions',
            'contact_name' => 'Private customer', 'street' => 'Musterstraße',
            'house_number' => '10', 'postal_code' => '20095', 'city' => 'Hamburg', 'country_code' => 'DE',
        ])->save();

        return $record;
    }

    private function report(Company $company, WorkOrder $order, CompanyMembership $member, string $status, User $manager): WorkReport
    {
        $record = new WorkReport;
        $record->forceFill([
            'company_id' => $company->getKey(), 'work_order_id' => $order->getKey(),
            'technician_membership_id' => $member->getKey(), 'status' => $status,
            'outcome' => 'progress', 'summary' => 'Repair', 'notes' => 'Private report notes',
            'time_entries' => [['date' => '2026-12-16', 'kind' => 'labor', 'minutes' => 60]], 'materials' => [],
            'total_minutes' => 60, 'submitted_at' => $status !== 'draft' ? now() : null,
            'reviewed_at' => $status === 'changes_requested' ? now() : null,
            'reviewed_by' => $status === 'changes_requested' ? $manager->getKey() : null,
            'review_reason' => $status === 'changes_requested' ? 'Clarify results' : null,
        ])->save();

        return $record;
    }

    private function profile(Company $company, CompanyMembership $member, User $manager): TechnicianProfile
    {
        $record = new TechnicianProfile;
        $record->forceFill([
            'company_id' => $company->getKey(), 'company_membership_id' => $member->getKey(),
            'created_by' => $manager->getKey(), 'timezone' => 'Europe/Berlin', 'skills' => [],
        ])->save();

        return $record;
    }

    private function appointment(Company $company, User $manager, WorkOrder $order, TechnicianProfile $profile, string $start, string $end, bool $cancelled = false): Appointment
    {
        $record = new Appointment;
        $record->forceFill([
            'company_id' => $company->getKey(), 'work_order_id' => $order->getKey(),
            'technician_profile_id' => $profile->getKey(), 'created_by' => $manager->getKey(),
            'status' => $cancelled ? 'cancelled' : 'scheduled',
            'starts_at' => $start, 'ends_at' => $end,
            'local_starts_at' => Carbon::parse($start, 'UTC')->setTimezone('Europe/Berlin')->format('Y-m-d H:i:s'),
            'local_ends_at' => Carbon::parse($end, 'UTC')->setTimezone('Europe/Berlin')->format('Y-m-d H:i:s'),
            'timezone' => 'Europe/Berlin', 'notes' => 'Private appointment notes',
            'cancelled_at' => $cancelled ? now() : null, 'cancelled_by' => $cancelled ? $manager->getKey() : null,
            'cancellation_reason' => $cancelled ? 'Cancelled' : null,
        ])->save();

        return $record;
    }

    private function invite(Company $company, User $manager, Carbon $expiresAt, bool $revoked = false, bool $accepted = false): void
    {
        $invitation = new CompanyInvitation;
        $invitation->forceFill([
            'company_id' => $company->getKey(), 'created_by' => $manager->getKey(),
            'email' => Str::lower((string) Str::uuid()).'@example.test', 'roles' => ['technician'],
            'token_hash' => hash('sha256', (string) Str::uuid()), 'expires_at' => $expiresAt,
            'last_issued_at' => now(), 'revoked_at' => $revoked ? now() : null,
            'accepted_at' => $accepted ? now() : null,
            'accepted_by' => $accepted ? $manager->getKey() : null,
        ])->save();
    }
}
