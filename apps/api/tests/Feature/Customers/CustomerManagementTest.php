<?php

declare(strict_types=1);

namespace Tests\Feature\Customers;

use App\Models\User;
use App\Modules\Companies\Enums\CompanyRole;
use App\Modules\Companies\Enums\CompanyStatus;
use App\Modules\Companies\Enums\MembershipStatus;
use App\Modules\Companies\Models\Company;
use App\Modules\Companies\Models\CompanyMembership;
use App\Modules\Companies\Models\CompanyMembershipRole;
use App\Modules\Customers\Models\Customer;
use App\Modules\Customers\Models\CustomerAddress;
use Illuminate\Database\QueryException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class CustomerManagementTest extends TestCase
{
    use RefreshDatabase;

    public function test_customer_directory_requires_an_active_verified_operational_membership(): void
    {
        $company = Company::factory()->create();
        $path = $this->path($company);
        $customer = Customer::factory()->for($company)->create();

        $this->getJson($path)->assertUnauthorized();

        $platform = User::factory()->create(['is_super_admin' => true]);
        $this->actingAs($platform, 'sanctum')->getJson($path)->assertNotFound();

        $technician = User::factory()->create();
        $this->member($technician, $company, CompanyRole::Technician);
        $this->actingAs($technician, 'sanctum')->getJson($path)->assertForbidden();
        $this->getJson($path.'/'.$customer->public_id)->assertForbidden();
        $this->postJson($path, $this->person())->assertForbidden();
        $this->getJson($path.'/'.$customer->public_id.'/addresses')->assertForbidden();

        $unverified = User::factory()->unverified()->create();
        $this->member($unverified, $company, CompanyRole::CompanyAdmin);
        $this->actingAs($unverified, 'sanctum')->getJson($path)->assertForbidden();

        $inactive = User::factory()->create();
        $this->member($inactive, $company, CompanyRole::Dispatcher, MembershipStatus::Inactive);
        $this->actingAs($inactive, 'sanctum')->getJson($path)->assertNotFound();
    }

    public function test_administrator_creates_individual_and_business_customers_without_user_accounts(): void
    {
        $company = Company::factory()->create();
        $this->signIn($company);
        $path = $this->path($company);

        $this->postJson($path, $this->person())->assertCreated()
            ->assertJsonPath('data.display_name', 'Anna Beispiel')
            ->assertJsonPath('data.email', 'anna@example.com')
            ->assertJsonPath('data.status', 'active')
            ->assertJsonMissingPath('data.company_id');

        $this->postJson($path, [
            'type' => 'business',
            'business_name' => 'Beispiel Betrieb GmbH',
            'first_name' => 'Max',
            'last_name' => 'Beispiel',
        ])->assertCreated()
            ->assertJsonPath('data.display_name', 'Beispiel Betrieb GmbH')
            ->assertJsonPath('data.first_name', 'Max')
            ->assertJsonPath('data.email', null);

        $this->assertDatabaseCount('customers', 2);
        $this->assertDatabaseCount('users', 1);
    }

    public function test_validation_requires_the_correct_identity_for_each_customer_type(): void
    {
        $company = Company::factory()->create();
        $this->signIn($company);
        $path = $this->path($company);

        $this->postJson($path, ['type' => 'individual', 'first_name' => 'Anna'])->assertUnprocessable();
        $this->postJson($path, ['type' => 'business'])->assertUnprocessable();
        $this->postJson($path, [...$this->person(), 'business_name' => 'Unexpected'])->assertUnprocessable();
        $this->postJson($path, [...$this->person(), 'type' => 'unknown'])->assertUnprocessable();
        $this->postJson($path, [...$this->person(), 'email' => 'not-an-email'])->assertUnprocessable();
        $this->assertDatabaseCount('customers', 0);
    }

    public function test_dispatcher_can_create_and_edit_but_not_archive_or_restore_customers(): void
    {
        $company = Company::factory()->create();
        $this->signIn($company, CompanyRole::Dispatcher);

        $response = $this->postJson($this->path($company), $this->person())->assertCreated();
        $id = $response->json('data.id');
        $this->assertIsString($id);
        $path = $this->path($company).'/'.$id;

        $this->putJson($path, [...$this->person(), 'first_name' => 'Lisa'])
            ->assertOk()->assertJsonPath('data.display_name', 'Lisa Beispiel');

        $this->postJson($path.'/archive')->assertForbidden();
        $this->postJson($path.'/restore')->assertForbidden();
        $this->getJson($path)->assertOk()->assertJsonPath('data.status', 'active');
    }

    public function test_search_filters_and_pagination_are_tenant_scoped(): void
    {
        $company = Company::factory()->create();
        $other = Company::factory()->create();
        Customer::factory()->for($company)->create(['first_name' => 'Anna', 'last_name' => 'Beispiel']);
        $archived = Customer::factory()->for($company)->business()->archived()
            ->create(['business_name' => 'Nordwerk Service']);
        $outsider = Customer::factory()->for($other)->business()
            ->create(['business_name' => 'Nordwerk External']);
        $this->signIn($company);

        $path = $this->path($company);
        $this->getJson($path)->assertOk()->assertJsonCount(1, 'data.items');
        $this->getJson($path.'?status=all')->assertOk()->assertJsonPath('data.pagination.total', 2)
            ->assertJsonMissing(['id' => $outsider->public_id]);
        $this->getJson($path.'?search=NORDWERK&type=business&status=archived')
            ->assertOk()->assertJsonCount(1, 'data.items')->assertJsonPath('data.items.0.id', $archived->public_id);
        $this->getJson($path.'?search=ANNA%20BEISPIEL')->assertOk()->assertJsonCount(1, 'data.items');
        $this->getJson($path.'?search=%25&status=all')->assertOk()->assertJsonCount(0, 'data.items');
        $this->getJson($path.'?status=unknown')->assertUnprocessable();
        $this->getJson($path.'?page=0')->assertUnprocessable();
    }

    public function test_customer_update_cannot_reassign_tenant_or_set_archival_state(): void
    {
        $company = Company::factory()->create();
        $other = Company::factory()->create();
        $customer = Customer::factory()->for($company)->create();
        $this->signIn($company);

        $path = $this->path($company).'/'.$customer->public_id;
        $this->putJson($path, [
            'type' => 'business',
            'business_name' => 'Beispiel GmbH',
            'company_id' => $other->getKey(),
            'archived_at' => now()->toISOString(),
            'public_id' => 'other',
        ])->assertOk()
            ->assertJsonPath('data.id', $customer->public_id)
            ->assertJsonPath('data.status', 'active')
            ->assertJsonPath('data.first_name', null)
            ->assertJsonPath('data.last_name', null);

        $this->assertDatabaseHas('customers', [
            'id' => $customer->getKey(),
            'company_id' => $company->getKey(),
            'archived_at' => null,
        ]);
    }

    public function test_cross_company_and_cross_customer_ids_are_not_accessible_even_to_admin_of_both_companies(): void
    {
        $company = Company::factory()->create();
        $other = Company::factory()->create();
        $one = Customer::factory()->for($company)->create();
        $two = Customer::factory()->for($company)->create();
        $foreign = Customer::factory()->for($other)->create();
        $address = CustomerAddress::factory()->for($two)->create();
        $admin = User::factory()->create();
        $this->member($admin, $company, CompanyRole::CompanyAdmin);
        $this->member($admin, $other, CompanyRole::CompanyAdmin);
        $this->actingAs($admin, 'sanctum');

        $foreignPath = $this->path($company).'/'.$foreign->public_id;
        $this->getJson($foreignPath)->assertNotFound();
        $this->putJson($foreignPath, $this->person())->assertNotFound();
        $this->postJson($foreignPath.'/archive')->assertNotFound();
        $this->getJson($foreignPath.'/addresses')->assertNotFound();

        $addressPath = $this->path($company).'/'.$one->public_id.'/addresses/'.$address->public_id;
        $this->getJson($addressPath)->assertNotFound();
        $this->putJson($addressPath, $this->address())->assertNotFound();
        $this->postJson($addressPath.'/archive')->assertNotFound();
        $this->postJson($addressPath.'/restore')->assertNotFound();
    }

    public function test_multiple_service_addresses_can_be_created_and_updated_under_the_same_customer(): void
    {
        $company = Company::factory()->create();
        $customer = Customer::factory()->for($company)->create();
        $this->signIn($company, CompanyRole::Dispatcher);
        $path = $this->path($company).'/'.$customer->public_id.'/addresses';

        $first = $this->postJson($path, $this->address())->assertCreated()
            ->assertJsonPath('data.country_code', 'DE')
            ->assertJsonMissingPath('data.company_id');
        $id = $first->json('data.id');
        $this->assertIsString($id);

        $this->postJson($path, [...$this->address(), 'label' => 'Warehouse', 'city' => 'Berlin'])->assertCreated();
        $this->getJson($path)->assertOk()->assertJsonPath('data.pagination.total', 2);

        $this->putJson($path.'/'.$id, [...$this->address(), 'house_number' => '12a'])
            ->assertOk()->assertJsonPath('data.house_number', '12a');
        $this->getJson($path.'/'.$id)->assertOk()->assertJsonPath('data.city', 'Hamburg');
        $this->postJson($path.'/'.$id.'/archive')->assertForbidden();
        $this->postJson($path.'/'.$id.'/restore')->assertForbidden();
    }

    public function test_service_address_validation_and_tenant_ownership_are_enforced(): void
    {
        $company = Company::factory()->create();
        $other = Company::factory()->create();
        $customer = Customer::factory()->for($company)->create();
        $foreign = Customer::factory()->for($other)->create();
        $this->signIn($company);
        $path = $this->path($company).'/'.$customer->public_id.'/addresses';

        $this->postJson($path, ['country_code' => 'DE'])->assertUnprocessable();
        $this->postJson($path, [...$this->address(), 'country_code' => 'DEU'])->assertUnprocessable();
        $this->postJson($path, [...$this->address(), 'country_code' => 'de', 'customer_id' => $foreign->getKey(), 'company_id' => $other->getKey()])
            ->assertCreated()->assertJsonPath('data.country_code', 'DE');

        $this->assertDatabaseHas('customer_addresses', [
            'customer_id' => $customer->getKey(),
            'company_id' => $company->getKey(),
        ]);
    }

    public function test_archiving_customer_preserves_addresses_and_blocks_writes_until_restored(): void
    {
        $company = Company::factory()->create();
        $customer = Customer::factory()->for($company)->create();
        $address = CustomerAddress::factory()->for($customer)->create();
        $this->signIn($company);
        $path = $this->path($company).'/'.$customer->public_id;

        $this->postJson($path.'/archive')->assertOk()->assertJsonPath('data.status', 'archived');
        $this->postJson($path.'/archive')->assertOk();
        $this->getJson($this->path($company))->assertOk()->assertJsonCount(0, 'data.items');
        $this->getJson($path.'/addresses')->assertOk()->assertJsonCount(1, 'data.items');
        $this->putJson($path, $this->person())->assertStatus(409);
        $this->postJson($path.'/addresses', $this->address())->assertStatus(409);
        $this->putJson($path.'/addresses/'.$address->public_id, $this->address())->assertStatus(409);
        $this->postJson($path.'/addresses/'.$address->public_id.'/archive')->assertStatus(409);

        $this->postJson($path.'/restore')->assertOk()->assertJsonPath('data.status', 'active');
        $this->getJson($path.'/addresses')->assertOk()->assertJsonCount(1, 'data.items');
        $this->putJson($path, $this->person())->assertOk();
    }

    public function test_individual_service_address_can_be_archived_and_restored_without_deletion(): void
    {
        $company = Company::factory()->create();
        $customer = Customer::factory()->for($company)->create();
        $address = CustomerAddress::factory()->for($customer)->create();
        $this->signIn($company);
        $list = $this->path($company).'/'.$customer->public_id.'/addresses';
        $path = $list.'/'.$address->public_id;

        $this->postJson($path.'/archive')->assertOk()->assertJsonPath('data.status', 'archived');
        $this->getJson($list)->assertOk()->assertJsonCount(0, 'data.items');
        $this->getJson($list.'?status=archived')->assertOk()->assertJsonCount(1, 'data.items');
        $this->putJson($path, $this->address())->assertStatus(409);
        $this->postJson($path.'/restore')->assertOk()->assertJsonPath('data.status', 'active');
        $this->assertDatabaseHas('customer_addresses', [
            'id' => $address->getKey(),
            'archived_at' => null,
        ]);
    }

    public function test_database_rejects_an_address_with_a_mismatched_customer_tenant(): void
    {
        $company = Company::factory()->create();
        $other = Company::factory()->create();
        $customer = Customer::factory()->for($company)->create();

        $this->expectException(QueryException::class);
        CustomerAddress::factory()->for($customer)->create(['company_id' => $other->getKey()]);
    }

    public function test_suspended_company_blocks_customer_operations(): void
    {
        $company = Company::factory()->create();
        $customer = Customer::factory()->for($company)->create();
        $this->signIn($company);
        $company->forceFill(['status' => CompanyStatus::Suspended])->save();

        $this->getJson($this->path($company))->assertNotFound();
        $this->putJson($this->path($company).'/'.$customer->public_id, $this->person())->assertNotFound();
        $this->postJson($this->path($company).'/'.$customer->public_id.'/addresses', $this->address())->assertNotFound();
    }

    private function path(Company $company): string
    {
        return '/api/v1/companies/'.$company->public_id.'/customers';
    }

    private function signIn(Company $company, CompanyRole $role = CompanyRole::CompanyAdmin): void
    {
        $user = User::factory()->create();
        $this->member($user, $company, $role);
        $this->actingAs($user, 'sanctum');
    }

    private function member(
        User $user,
        Company $company,
        CompanyRole $role,
        MembershipStatus $status = MembershipStatus::Active,
    ): void {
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
    private function person(): array
    {
        return [
            'type' => 'individual',
            'first_name' => 'Anna',
            'last_name' => 'Beispiel',
            'email' => 'ANNA@EXAMPLE.COM',
            'phone' => '+49 40 123456',
        ];
    }

    /** @return array<string, string> */
    private function address(): array
    {
        return [
            'label' => 'Home',
            'street' => 'Musterstraße',
            'house_number' => '10',
            'postal_code' => '20095',
            'city' => 'Hamburg',
            'country_code' => 'DE',
        ];
    }
}
