<?php

declare(strict_types=1);

namespace Tests\Feature\Companies;

use App\Models\User;
use App\Modules\Companies\Enums\CompanyRole;
use App\Modules\Companies\Enums\CompanyStatus;
use App\Modules\Companies\Enums\MembershipStatus;
use App\Modules\Companies\Mail\CompanyInvitationMail;
use App\Modules\Companies\Models\Company;
use App\Modules\Companies\Models\CompanyMembership;
use App\Modules\Companies\Models\CompanyMembershipRole;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use RuntimeException;
use Tests\TestCase;

class CompanyOnboardingTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        Mail::fake();
    }

    public function test_only_verified_platform_administrators_can_create_companies(): void
    {
        $this->postJson('/api/v1/platform/companies', $this->companyInput())->assertUnauthorized();

        $this->actingAs(User::factory()->create(), 'sanctum')
            ->postJson('/api/v1/platform/companies', $this->companyInput())
            ->assertForbidden();

        $unverified = User::factory()->unverified()->create(['is_super_admin' => true]);

        $this->actingAs($unverified, 'sanctum')
            ->postJson('/api/v1/platform/companies', $this->companyInput())
            ->assertForbidden();

        $this->assertDatabaseCount('companies', 0);
        Mail::assertNothingSent();
    }

    public function test_platform_creation_issues_a_hashed_invitation_without_granting_membership(): void
    {
        $admin = $this->platformAdmin();
        $input = $this->companyInput();

        $response = $this->actingAs($admin, 'sanctum')
            ->postJson('/api/v1/platform/companies', $input)
            ->assertCreated()
            ->assertJsonPath('data.company.slug', $input['slug'])
            ->assertJsonPath('data.company.status', 'active')
            ->assertJsonPath('data.invitation.roles', ['company_admin'])
            ->assertJsonPath('data.invitation.status', 'pending')
            ->assertJsonPath('data.invitation.notification_status', 'requested')
            ->assertJsonMissingPath('data.invitation.token')
            ->assertJsonMissingPath('data.invitation.token_hash');

        $id = $response->json('data.company.id');
        $this->assertIsString($id);

        Mail::assertSent(CompanyInvitationMail::class, fn (CompanyInvitationMail $mail): bool => $mail->recipientLocale === null);

        $token = $this->sentToken('administrator@example.com');

        $this->assertDatabaseHas('company_invitations', [
            'email' => 'administrator@example.com',
            'token_hash' => hash('sha256', $token),
        ]);

        $this->assertDatabaseCount('company_memberships', 0);

        $this->getJson('/api/v1/workspaces')->assertOk()->assertJsonCount(0, 'data.items');
        $this->getJson('/api/v1/platform/companies')->assertOk()->assertJsonCount(1, 'data.items');
        $this->getJson('/api/v1/workspaces/'.$id)->assertNotFound();
    }

    public function test_initial_invitation_requires_the_intended_verified_identity_and_is_single_use(): void
    {
        $admin = $this->platformAdmin();
        $intended = User::factory()->create(['email' => 'administrator@example.com']);
        $intended->forceFill(['preferred_locale' => 'en'])->save();
        $other = User::factory()->create();

        $this->actingAs($admin, 'sanctum')
            ->postJson('/api/v1/platform/companies', $this->companyInput())
            ->assertCreated();

        Mail::assertSent(CompanyInvitationMail::class, fn (CompanyInvitationMail $mail): bool => $mail->recipientLocale === 'en');

        $token = $this->sentToken($intended->email);

        $this->actingAs($other, 'sanctum')
            ->postJson('/api/v1/invitations/accept', ['token' => $token])
            ->assertNotFound();

        $intended->forceFill(['email_verified_at' => null])->save();

        $this->actingAs($intended, 'sanctum')
            ->postJson('/api/v1/invitations/accept', ['token' => $token])
            ->assertForbidden();

        $intended->forceFill(['email_verified_at' => now()])->save();

        $this->actingAs($intended, 'sanctum')
            ->postJson('/api/v1/invitations/accept', ['token' => $token])
            ->assertCreated()
            ->assertJsonPath('data.roles', ['company_admin']);

        $this->postJson('/api/v1/invitations/accept', ['token' => $token])->assertNotFound();
        $this->getJson('/api/v1/workspaces')->assertOk()->assertJsonCount(1, 'data.items');
        $this->assertDatabaseCount('company_memberships', 1);
        $this->assertDatabaseCount('company_membership_roles', 1);
    }

    public function test_platform_can_replace_a_revoked_initial_invitation_before_onboarding(): void
    {
        $response = $this->actingAs($this->platformAdmin(), 'sanctum')
            ->postJson('/api/v1/platform/companies', $this->companyInput())
            ->assertCreated();

        $companyId = $response->json('data.company.id');
        $invitationId = $response->json('data.invitation.id');
        $this->assertIsString($companyId);
        $this->assertIsString($invitationId);

        $path = '/api/v1/platform/companies/'.$companyId.'/invitations';

        $this->getJson($path)->assertOk()->assertJsonCount(1, 'data.items');

        $this->postJson($path, ['email' => 'replacement@example.com'])->assertStatus(409);
        $this->postJson($path.'/'.$invitationId.'/revoke')
            ->assertOk()->assertJsonPath('data.status', 'revoked');

        $this->postJson($path, ['email' => 'replacement@example.com'])
            ->assertCreated()->assertJsonPath('data.roles', ['company_admin']);
    }

    public function test_suspended_company_invitation_is_not_acceptable(): void
    {
        $recipient = User::factory()->create(['email' => 'administrator@example.com']);

        $response = $this->actingAs($this->platformAdmin(), 'sanctum')
            ->postJson('/api/v1/platform/companies', $this->companyInput())
            ->assertCreated();

        $companyId = $response->json('data.company.id');
        $this->assertIsString($companyId);
        $token = $this->sentToken($recipient->email);

        $this->postJson('/api/v1/platform/companies/'.$companyId.'/suspend', ['reason' => 'Test reason'])
            ->assertOk();

        $this->actingAs($recipient, 'sanctum')
            ->postJson('/api/v1/invitations/accept', ['token' => $token])
            ->assertNotFound();

        $this->assertDatabaseCount('company_memberships', 0);
    }

    public function test_company_admin_can_invite_multiple_roles_but_not_access_another_company(): void
    {
        $company = Company::factory()->create();
        $otherCompany = Company::factory()->create();
        $admin = User::factory()->create();
        $recipient = User::factory()->create(['email' => 'worker@example.com']);

        $this->membership($admin, $company, [CompanyRole::CompanyAdmin]);

        $this->actingAs($admin, 'sanctum')
            ->postJson('/api/v1/companies/'.$otherCompany->public_id.'/invitations', [
                'email' => $recipient->email,
                'roles' => ['technician'],
            ])->assertNotFound();

        $this->postJson('/api/v1/companies/'.$company->public_id.'/invitations', [
            'email' => $recipient->email,
            'roles' => ['super_admin'],
        ])->assertUnprocessable();

        $this->postJson('/api/v1/companies/'.$company->public_id.'/invitations', [
            'email' => $recipient->email,
            'roles' => ['dispatcher', 'technician'],
        ])->assertCreated()->assertJsonPath('data.roles', ['dispatcher', 'technician']);

        $this->postJson('/api/v1/companies/'.$company->public_id.'/invitations', [
            'email' => $recipient->email,
            'roles' => ['technician'],
        ])->assertStatus(409);

        $token = $this->sentToken($recipient->email);

        $this->actingAs($recipient, 'sanctum')
            ->postJson('/api/v1/invitations/accept', ['token' => $token])
            ->assertCreated()
            ->assertJsonPath('data.roles', ['dispatcher', 'technician']);

        $this->getJson('/api/v1/workspaces/'.$company->public_id)->assertOk();
        $this->getJson('/api/v1/workspaces/'.$otherCompany->public_id)->assertNotFound();
        $this->getJson('/api/v1/companies/'.$company->public_id.'/invitations')->assertForbidden();
        $this->getJson('/api/v1/platform/companies')->assertForbidden();
    }

    public function test_resend_rotates_token_and_revocation_prevents_acceptance(): void
    {
        $company = Company::factory()->create();
        $admin = User::factory()->create();
        $recipient = User::factory()->create(['email' => 'worker@example.com']);
        $this->membership($admin, $company, [CompanyRole::CompanyAdmin]);

        $path = '/api/v1/companies/'.$company->public_id.'/invitations';

        $response = $this->actingAs($admin, 'sanctum')
            ->postJson($path, ['email' => $recipient->email, 'roles' => ['technician']])
            ->assertCreated();

        $id = $response->json('data.id');
        $this->assertIsString($id);
        $old = $this->sentToken($recipient->email);

        $this->postJson($path.'/'.$id.'/resend')->assertStatus(429);

        $this->travel(2)->minutes();
        Mail::fake();

        $this->postJson($path.'/'.$id.'/resend')->assertOk();

        $new = $this->sentToken($recipient->email);

        $this->assertNotSame($old, $new);

        $this->actingAs($recipient, 'sanctum')
            ->postJson('/api/v1/invitations/accept', ['token' => $old])
            ->assertNotFound();

        $this->actingAs($admin, 'sanctum')
            ->postJson($path.'/'.$id.'/revoke')
            ->assertOk()->assertJsonPath('data.status', 'revoked');

        $this->actingAs($recipient, 'sanctum')
            ->postJson('/api/v1/invitations/accept', ['token' => $new])
            ->assertNotFound();

        $this->assertDatabaseMissing('company_memberships', [
            'company_id' => $company->getKey(),
            'user_id' => $recipient->getKey(),
        ]);
    }

    public function test_expired_invitation_cannot_be_accepted(): void
    {
        $recipient = User::factory()->create(['email' => 'administrator@example.com']);

        $this->actingAs($this->platformAdmin(), 'sanctum')
            ->postJson('/api/v1/platform/companies', $this->companyInput())
            ->assertCreated();

        $token = $this->sentToken($recipient->email);
        $this->travel(8)->days();

        $this->actingAs($recipient, 'sanctum')
            ->postJson('/api/v1/invitations/accept', ['token' => $token])
            ->assertNotFound();
    }

    public function test_workspace_access_excludes_inactive_memberships_and_suspended_companies(): void
    {
        $active = Company::factory()->create();
        $inactive = Company::factory()->create();
        $suspended = Company::factory()->create();
        $suspended->forceFill(['status' => CompanyStatus::Suspended])->save();

        $user = User::factory()->create();

        $this->membership($user, $active, [CompanyRole::Technician]);
        $membership = $this->membership($user, $inactive, [CompanyRole::CompanyAdmin]);
        $membership->forceFill(['status' => MembershipStatus::Inactive])->save();
        $this->membership($user, $suspended, [CompanyRole::CompanyAdmin]);

        $this->actingAs($user, 'sanctum')
            ->getJson('/api/v1/workspaces')
            ->assertOk()
            ->assertJsonCount(1, 'data.items')
            ->assertJsonPath('data.items.0.company.id', $active->public_id);

        $this->getJson('/api/v1/workspaces/'.$inactive->public_id)->assertNotFound();
        $this->getJson('/api/v1/workspaces/'.$suspended->public_id)->assertNotFound();
        $this->getJson('/api/v1/companies/'.$suspended->public_id.'/invitations')->assertNotFound();
    }

    public function test_suspension_and_reactivation_only_affect_the_selected_company(): void
    {
        $platform = $this->platformAdmin();
        $user = User::factory()->create();
        $one = Company::factory()->create();
        $two = Company::factory()->create();

        $this->membership($user, $one, [CompanyRole::Technician]);
        $this->membership($user, $two, [CompanyRole::Dispatcher]);

        $this->actingAs($platform, 'sanctum')
            ->postJson('/api/v1/platform/companies/'.$one->public_id.'/suspend', ['reason' => 'Test reason'])
            ->assertOk()->assertJsonPath('data.status', 'suspended');

        $this->actingAs($user, 'sanctum')->getJson('/api/v1/workspaces')
            ->assertOk()->assertJsonCount(1, 'data.items')
            ->assertJsonPath('data.items.0.company.id', $two->public_id);

        $this->actingAs($platform, 'sanctum')
            ->postJson('/api/v1/platform/companies/'.$one->public_id.'/reactivate')
            ->assertOk()->assertJsonPath('data.status', 'active');

        $this->actingAs($user, 'sanctum')->getJson('/api/v1/workspaces')
            ->assertOk()->assertJsonCount(2, 'data.items');
    }

    public function test_mail_failure_preserves_company_and_invitation_for_resending(): void
    {
        Mail::shouldReceive('to')->once()->andThrow(new RuntimeException('Mailer unavailable'));

        $this->actingAs($this->platformAdmin(), 'sanctum')
            ->postJson('/api/v1/platform/companies', $this->companyInput())
            ->assertCreated()
            ->assertJsonPath('data.invitation.notification_status', 'failed');

        $this->assertDatabaseCount('companies', 1);
        $this->assertDatabaseHas('company_invitations', [
            'email' => 'administrator@example.com',
            'notification_status' => 'failed',
        ]);

        $this->assertDatabaseCount('company_memberships', 0);
    }

    public function test_platform_administrator_cannot_manage_internal_company_invitations_without_membership(): void
    {
        $platform = $this->platformAdmin();
        $company = Company::factory()->create();

        $this->actingAs($platform, 'sanctum')
            ->getJson('/api/v1/companies/'.$company->public_id.'/invitations')
            ->assertNotFound();

        $this->getJson('/api/v1/workspaces/'.$company->public_id)->assertNotFound();
    }

    public function test_invitation_ids_are_scoped_to_the_company(): void
    {
        $user = User::factory()->create();
        $one = Company::factory()->create();
        $two = Company::factory()->create();

        $this->membership($user, $one, [CompanyRole::CompanyAdmin]);
        $this->membership($user, $two, [CompanyRole::CompanyAdmin]);

        $response = $this->actingAs($user, 'sanctum')
            ->postJson('/api/v1/companies/'.$one->public_id.'/invitations', [
                'email' => 'worker@example.com',
                'roles' => ['technician'],
            ])->assertCreated();

        $id = $response->json('data.id');
        $this->assertIsString($id);

        $this->postJson('/api/v1/companies/'.$two->public_id.'/invitations/'.$id.'/revoke')
            ->assertNotFound();

        $this->assertDatabaseHas('company_invitations', [
            'public_id' => $id,
            'revoked_at' => null,
        ]);
    }

    /** @return array<string, string> */
    private function companyInput(): array
    {
        return [
            'name' => 'Beispiel Handwerksbetrieb',
            'slug' => 'beispiel-handwerk',
            'email' => 'office@example.com',
            'street' => 'Beispielstraße',
            'house_number' => '10',
            'postal_code' => '20095',
            'city' => 'Hamburg',
            'country_code' => 'DE',
            'initial_admin_email' => 'administrator@example.com',
        ];
    }

    private function platformAdmin(): User
    {
        return User::factory()->create(['is_super_admin' => true]);
    }

    /** @param list<CompanyRole> $roles */
    private function membership(User $user, Company $company, array $roles): CompanyMembership
    {
        $membership = new CompanyMembership;
        $membership->forceFill([
            'company_id' => $company->getKey(),
            'user_id' => $user->getKey(),
            'status' => MembershipStatus::Active,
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

    private function sentToken(string $email): string
    {
        $token = null;

        Mail::assertSent(CompanyInvitationMail::class, function (CompanyInvitationMail $mail) use ($email, &$token): bool {
            if (! $mail->hasTo($email)) {
                return false;
            }

            $this->assertNull(parse_url($mail->acceptanceUrl, PHP_URL_QUERY));
            $fragment = parse_url($mail->acceptanceUrl, PHP_URL_FRAGMENT);

            if (! is_string($fragment)) {
                return false;
            }

            parse_str($fragment, $values);
            $token = $values['token'] ?? null;

            return is_string($token);
        });

        $this->assertIsString($token);

        return $token;
    }
}
