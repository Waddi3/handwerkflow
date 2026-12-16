<?php

declare(strict_types=1);

namespace Tests\Feature\ServiceRequests;

use App\Models\User;
use App\Modules\Companies\Enums\CompanyRole;
use App\Modules\Companies\Enums\CompanyStatus;
use App\Modules\Companies\Enums\MembershipStatus;
use App\Modules\Companies\Models\Company;
use App\Modules\Companies\Models\CompanyMembership;
use App\Modules\Companies\Models\CompanyMembershipRole;
use App\Modules\Customers\Models\Customer;
use App\Modules\Customers\Models\CustomerAddress;
use App\Modules\ServiceRequests\Models\ServiceRequest;
use Illuminate\Database\QueryException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ServiceRequestManagementTest extends TestCase
{
    use RefreshDatabase;

    public function test_private_directory_requires_verified_active_operational_membership(): void
    {
        $company = Company::factory()->create();
        $path = $this->path($company);
        $this->getJson($path)->assertUnauthorized();

        $platform = User::factory()->create(['is_super_admin' => true]);
        $this->actingAs($platform, 'sanctum')->getJson($path)->assertNotFound();

        $technician = User::factory()->create();
        $this->member($technician, $company, CompanyRole::Technician);
        $this->actingAs($technician, 'sanctum')->getJson($path)->assertForbidden();
        $this->postJson($path, [])->assertForbidden();

        $unverified = User::factory()->unverified()->create();
        $this->member($unverified, $company, CompanyRole::CompanyAdmin);
        $this->actingAs($unverified, 'sanctum')->getJson($path)->assertForbidden();

        $inactive = User::factory()->create();
        $this->member($inactive, $company, CompanyRole::Dispatcher, MembershipStatus::Inactive);
        $this->actingAs($inactive, 'sanctum')->getJson($path)->assertNotFound();
    }

    public function test_dispatcher_creates_a_request_linked_to_active_customer_and_location_with_initial_history(): void
    {
        $company = Company::factory()->create();
        $user = $this->signIn($company, CompanyRole::Dispatcher);
        $input = $this->internalInput($company);

        $this->postJson($this->path($company), [
            ...$input,
            'status' => 'closed',
            'company_id' => 999,
            'source' => 'public',
        ])->assertCreated()
            ->assertJsonPath('data.status', 'new')
            ->assertJsonPath('data.source', 'internal')
            ->assertJsonPath('data.subject', $input['subject'])
            ->assertJsonPath('data.customer_id', $input['customer_id'])
            ->assertJsonPath('data.customer_address_id', $input['customer_address_id'])
            ->assertJsonPath('data.history.0.action', 'create')
            ->assertJsonPath('data.history.0.actor_id', $user->public_id)
            ->assertJsonMissingPath('data.company_id')
            ->assertJsonMissingPath('data.tracking_token_hash');

        $this->assertDatabaseCount('service_requests', 1);
        $this->assertDatabaseCount('service_request_status_events', 1);
    }

    public function test_customer_and_location_ids_must_belong_to_the_selected_company_and_each_other(): void
    {
        $company = Company::factory()->create();
        $outside = Company::factory()->create();
        $this->signIn($company);
        $input = $this->internalInput($company);
        $other = $this->internalInput($outside);
        $sameCompanyDifferentCustomer = $this->internalInput($company);

        $this->postJson($this->path($company), $other)->assertNotFound();
        $this->postJson($this->path($company), [...$input, 'customer_address_id' => $other['customer_address_id']])->assertNotFound();
        $this->postJson($this->path($company), [...$input, 'customer_address_id' => $sameCompanyDifferentCustomer['customer_address_id']])->assertNotFound();
        $this->assertDatabaseCount('service_requests', 0);
    }

    public function test_archived_customer_or_location_cannot_be_used(): void
    {
        $company = Company::factory()->create();
        $this->signIn($company);
        $input = $this->internalInput($company);
        CustomerAddress::query()->where('public_id', $input['customer_address_id'])->update(['archived_at' => now()]);
        $this->postJson($this->path($company), $input)->assertStatus(409);
        CustomerAddress::query()->where('public_id', $input['customer_address_id'])->update(['archived_at' => null]);
        Customer::query()->where('public_id', $input['customer_id'])->update(['archived_at' => now()]);
        $this->postJson($this->path($company), $input)->assertStatus(409);
    }

    public function test_directory_filters_and_cross_tenant_records_are_scoped_even_for_an_admin_of_both_companies(): void
    {
        $company = Company::factory()->create();
        $other = Company::factory()->create();
        $user = $this->signIn($company);
        $this->member($user, $other, CompanyRole::CompanyAdmin);
        $input = $this->internalInput($company);
        $first = $this->createInternal($company, $input);
        $outside = $this->createInternal($other, [...$this->internalInput($other), 'subject' => 'Outside repair']);
        $this->createInternal($company, [...$input, 'subject' => 'Different request']);

        $this->getJson($this->path($company).'?search=REPAIR&status=new&source=internal')
            ->assertOk()->assertJsonPath('data.pagination.total', 1)
            ->assertJsonPath('data.items.0.id', $first);
        $this->getJson($this->path($company).'?status=unknown')->assertUnprocessable();
        $this->getJson($this->path($company).'?page=0')->assertUnprocessable();
        $this->getJson($this->path($company).'/'.$outside)->assertNotFound();
        $this->putJson($this->path($company).'/'.$outside, $input)->assertNotFound();
        $this->postJson($this->path($company).'/'.$outside.'/transitions/review')->assertNotFound();
    }

    public function test_review_accept_hold_and_resume_record_valid_transitions_and_private_reasons(): void
    {
        $company = Company::factory()->create();
        $user = $this->signIn($company);
        $path = $this->path($company).'/'.$this->createInternal($company, $this->internalInput($company));
        $this->postJson($path.'/transitions/accept')->assertStatus(409);
        $this->postJson($path.'/transitions/review')->assertOk()->assertJsonPath('data.status', 'under_review');
        $this->postJson($path.'/transitions/accept')->assertOk()->assertJsonPath('data.status', 'accepted');
        $this->postJson($path.'/transitions/hold')->assertUnprocessable();
        $this->postJson($path.'/transitions/hold', [
            'reason' => 'Awaiting materials',
            'expected_resume_date' => now()->addDays(3)->toDateString(),
        ])->assertOk()->assertJsonPath('data.status', 'on_hold')
            ->assertJsonPath('data.held_from_status', 'accepted')
            ->assertJsonPath('data.history.3.reason', 'Awaiting materials')
            ->assertJsonPath('data.history.3.actor_id', $user->public_id);
        $this->postJson($path.'/transitions/review')->assertStatus(409);
        $this->postJson($path.'/transitions/resume')->assertOk()->assertJsonPath('data.status', 'accepted')
            ->assertJsonPath('data.held_from_status', null)->assertJsonCount(5, 'data.history');
        $this->postJson($path.'/transitions/resume')->assertStatus(409);
        $this->postJson($path.'/transitions/resolve')->assertStatus(409);
        $this->postJson($path.'/transitions/close')->assertStatus(409);
        $this->putJson($path, $this->internalInput($company))->assertStatus(409);
    }

    public function test_rejected_and_cancelled_requests_are_terminal_and_require_a_reason(): void
    {
        $company = Company::factory()->create();
        $this->signIn($company);
        $input = $this->internalInput($company);
        $path = $this->path($company).'/'.$this->createInternal($company, $input);
        $this->postJson($path.'/transitions/review')->assertOk();
        $this->postJson($path.'/transitions/reject')->assertUnprocessable();
        $this->postJson($path.'/transitions/reject', ['reason' => 'Outside service area'])
            ->assertOk()->assertJsonPath('data.status', 'rejected')->assertJsonPath('data.available_actions', []);
        $this->postJson($path.'/transitions/accept')->assertStatus(409);
        $this->putJson($path, $input)->assertStatus(409);

        $second = $this->path($company).'/'.$this->createInternal($company, $input);
        $this->postJson($second.'/transitions/cancel')->assertUnprocessable();
        $this->postJson($second.'/transitions/cancel', ['reason' => 'Customer withdrew request'])
            ->assertOk()->assertJsonPath('data.status', 'cancelled');
        $this->postJson($second.'/transitions/review')->assertStatus(409);
    }

    public function test_public_submission_is_idempotent_and_does_not_create_master_customer_or_user_records(): void
    {
        $company = Company::factory()->create();
        $path = $this->publicPath($company);
        $input = $this->publicInput();
        $this->getJson($path)->assertOk()->assertJsonPath('data.name', $company->name);
        $response = $this->postJson($path, $input)->assertCreated()
            ->assertJsonStructure(['data' => ['reference', 'tracking_path']]);
        $this->postJson($path, $input)->assertOk()->assertJsonPath('data', $response->json('data'));
        $this->postJson($path, [...$input, 'subject' => 'Changed'])->assertStatus(409);

        $token = $this->token($response->json('data.tracking_path'));
        $record = ServiceRequest::query()->firstOrFail();
        $this->assertNotSame($input['submission_key'], $token);
        $this->assertSame(hash('sha256', $input['submission_key']), $record->submission_key_hash);
        $this->assertSame(hash('sha256', $token), $record->tracking_token_hash);
        $this->assertSame('/track#token='.$token, $response->json('data.tracking_path'));
        $this->assertDatabaseCount('customers', 0);
        $this->assertDatabaseCount('users', 0);
        $this->assertDatabaseCount('service_requests', 1);
        $this->assertDatabaseCount('service_request_status_events', 1);

        $other = Company::factory()->create();
        $this->postJson($this->publicPath($other), $input)->assertCreated();
        $this->assertDatabaseCount('service_requests', 2);
    }

    public function test_public_request_must_be_reviewed_and_linked_before_acceptance_and_tracking_omits_internal_data(): void
    {
        $company = Company::factory()->create();
        $input = $this->publicInput();
        $response = $this->postJson($this->publicPath($company), $input)->assertCreated();
        $reference = $response->json('data.reference');
        $this->assertIsString($reference);
        $token = $this->token($response->json('data.tracking_path'));

        $this->postJson('/api/v1/public/service-requests/track', ['token' => $token])
            ->assertOk()->assertJsonPath('data.status', 'new')
            ->assertJsonMissingPath('data.contact_name')
            ->assertJsonMissingPath('data.description')
            ->assertJsonMissingPath('data.customer_id');

        $this->signIn($company, CompanyRole::Dispatcher);
        $path = $this->path($company).'/'.$reference;
        $this->postJson($path.'/transitions/review')->assertOk();
        $this->postJson($path.'/transitions/accept')->assertStatus(409);
        $this->putJson($path, $this->internalInput($company))
            ->assertOk()->assertJsonPath('data.contact_name', $input['contact_name']);
        $this->postJson($path.'/transitions/accept')->assertOk();
        $this->postJson($path.'/transitions/hold', ['reason' => 'Internal reason'])->assertOk();

        $this->postJson('/api/v1/public/service-requests/track', ['token' => $token])
            ->assertOk()->assertJsonPath('data.status', 'on_hold')
            ->assertJsonCount(4, 'data.timeline')->assertJsonMissingPath('data.timeline.3.reason')
            ->assertJsonMissingPath('data.timeline.3.actor_id')
            ->assertJsonMissingPath('data.history');
        $this->postJson('/api/v1/public/service-requests/track', ['token' => str_repeat('f', 64)])
            ->assertNotFound();
    }

    public function test_public_validation_and_suspended_company_access(): void
    {
        $company = Company::factory()->create();
        $path = $this->publicPath($company);
        $input = $this->publicInput();

        $this->postJson($path, [...$input, 'email' => 'invalid'])->assertUnprocessable();
        $this->postJson($path, [...$input, 'submission_key' => 'weak'])->assertUnprocessable();
        $this->postJson($path, [...$input, 'house_number' => ''])->assertUnprocessable();
        $response = $this->postJson($path, $input)->assertCreated();
        $this->signIn($company);
        $company->forceFill(['status' => CompanyStatus::Suspended])->save();
        $this->getJson($path)->assertNotFound();
        $this->postJson($path, $input)->assertNotFound();
        $this->getJson($this->path($company))->assertNotFound();
        $this->postJson('/api/v1/public/service-requests/track', ['token' => $this->token($response->json('data.tracking_path'))])->assertNotFound();
    }

    public function test_public_submission_is_rate_limited(): void
    {
        $company = Company::factory()->create();
        for ($i = 0; $i < 10; $i++) {
            $this->postJson($this->publicPath($company), $this->publicInput())->assertCreated();
        }
        $this->postJson($this->publicPath($company), $this->publicInput())->assertStatus(429);
    }

    public function test_database_rejects_mismatched_address_customer_and_tenant(): void
    {
        $company = Company::factory()->create();
        $other = Company::factory()->create();
        $this->signIn($company);
        $id = $this->createInternal($company, $this->internalInput($company));
        $outside = CustomerAddress::factory()->create([
            'customer_id' => Customer::factory()->for($other)->create()->getKey(),
        ]);
        $record = ServiceRequest::query()->where('public_id', $id)->firstOrFail();
        $this->expectException(QueryException::class);
        $record->forceFill(['customer_address_id' => $outside->getKey()])->save();
    }

    private function path(Company $company): string
    {
        return '/api/v1/companies/'.$company->public_id.'/service-requests';
    }

    private function publicPath(Company $company): string
    {
        return '/api/v1/public/companies/'.$company->slug.'/service-requests';
    }

    private function token(mixed $path): string
    {
        $this->assertIsString($path);
        $this->assertMatchesRegularExpression('/^\/track#token=[0-9a-f]{64}$/', $path);

        return substr($path, strlen('/track#token='));
    }

    /** @param array<string, string> $input */
    private function createInternal(Company $company, array $input): string
    {
        $id = $this->postJson($this->path($company), $input)->assertCreated()->json('data.id');
        $this->assertIsString($id);

        return $id;
    }

    private function signIn(Company $company, CompanyRole $role = CompanyRole::CompanyAdmin): User
    {
        $user = User::factory()->create();
        $this->member($user, $company, $role);
        $this->actingAs($user, 'sanctum');

        return $user;
    }

    private function member(User $user, Company $company, CompanyRole $role, MembershipStatus $status = MembershipStatus::Active): void
    {
        $membership = new CompanyMembership;
        $membership->forceFill([
            'company_id' => $company->getKey(),
            'user_id' => $user->getKey(),
            'status' => $status,
        ])->save();
        $record = new CompanyMembershipRole;
        $record->forceFill([
            'company_membership_id' => $membership->getKey(),
            'role' => $role,
        ])->save();
    }

    /** @return array<string, string> */
    private function internalInput(Company $company): array
    {
        $customer = Customer::factory()->for($company)->create();
        $address = CustomerAddress::factory()->for($customer)->create(['company_id' => $company->getKey()]);

        return [
            'customer_id' => (string) $customer->public_id,
            'customer_address_id' => (string) $address->public_id,
            'subject' => 'Repair heating system',
            'description' => 'Heating is no longer working.',
        ];
    }

    /** @return array<string, string> */
    private function publicInput(): array
    {
        return [
            'submission_key' => bin2hex(random_bytes(32)),
            'contact_name' => 'Anna Beispiel',
            'email' => 'anna@example.test',
            'phone' => '+49 40 123456',
            'street' => 'Musterstraße',
            'house_number' => '10',
            'postal_code' => '20095',
            'city' => 'Hamburg',
            'country_code' => 'DE',
            'subject' => 'Repair heating',
            'description' => 'Heating is not working.',
        ];
    }
}
