<?php

declare(strict_types=1);

namespace Tests\Feature\Workflows;

use App\Models\User;
use App\Modules\Companies\Mail\CompanyInvitationMail;
use App\Modules\Companies\Models\Company;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class ServiceLifecycleTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->travelTo(Carbon::parse('2026-12-17 12:00:00', 'UTC'));
        Mail::fake();
        Storage::fake('work_report_attachments');
    }

    protected function tearDown(): void
    {
        $this->travelBack();
        parent::tearDown();
    }

    public function test_public_request_runs_through_onboarding_dispatch_field_work_and_closure(): void
    {
        // Only identities and an unrelated tenant are fixtures. All operational records
        // and memberships of the primary company are created through the public API.
        $platform = User::factory()->create(['is_super_admin' => true]);
        $admin = User::factory()->create(['email' => 'admin@example.test']);
        $dispatcher = User::factory()->create(['email' => 'dispatcher@example.test']);
        $technician = User::factory()->create(['email' => 'technician@example.test']);
        $other = Company::factory()->create();
        $slug = 'lifecycle-workshop';

        $company = $this->actingAs($platform, 'sanctum')->postJson('/api/v1/platform/companies', [
            'name' => 'Lifecycle Workshop', 'slug' => $slug, 'email' => 'office@example.test',
            'street' => 'Musterstraße', 'house_number' => '10', 'postal_code' => '20095',
            'city' => 'Hamburg', 'country_code' => 'DE', 'initial_admin_email' => $admin->email,
        ])->assertCreated()->json('data.company.id');
        $this->assertIsString($company);
        $base = '/api/v1/companies/'.$company;
        $this->getJson($base.'/service-requests')->assertNotFound();
        $this->acceptInvitation($admin, 'company_admin');
        $this->getJson('/api/v1/workspaces/'.$company)->assertOk();

        foreach ([[$dispatcher, 'dispatcher'], [$technician, 'technician']] as [$recipient, $role]) {
            $this->actingAs($admin, 'sanctum')->postJson($base.'/invitations', [
                'email' => $recipient->email, 'roles' => [$role],
            ])->assertCreated();
        }
        $this->acceptInvitation($dispatcher, 'dispatcher');
        $member = $this->acceptInvitation($technician, 'technician');
        $profile = $this->actingAs($admin, 'sanctum')->postJson($base.'/technicians', [
            'membership_id' => $member, 'timezone' => 'Europe/Berlin', 'skills' => [],
        ])->assertCreated()->json('data.id');
        $this->assertIsString($profile);
        $this->putJson($base.'/technicians/'.$profile.'/working-hours', [
            'working_hours' => [['weekday' => 1, 'starts_at' => '08:00', 'ends_at' => '17:00']],
        ])->assertOk();

        // A guest submits once, receives a tracking credential, and creates no master data.
        Auth::forgetGuards();
        $this->assertGuest('sanctum');
        $intake = [
            'submission_key' => bin2hex(random_bytes(32)), 'contact_name' => 'Anna Beispiel',
            'email' => 'customer@example.test', 'street' => 'Musterstraße', 'house_number' => '20',
            'postal_code' => '20095', 'city' => 'Hamburg', 'country_code' => 'DE',
            'subject' => 'Heating repair', 'description' => 'Private customer problem',
        ];
        $publicPath = '/api/v1/public/companies/'.$slug.'/service-requests';
        $receipt = $this->postJson($publicPath, $intake)->assertCreated();
        $reference = $receipt->json('data.reference');
        $link = $receipt->json('data.tracking_path');
        $this->assertIsString($reference);
        $this->assertIsString($link);
        $this->assertMatchesRegularExpression('/^\/track#token=[a-f0-9]{64}$/', $link);
        $token = substr($link, strlen('/track#token='));
        $this->postJson($publicPath, $intake)->assertOk()->assertJsonPath('data.reference', $reference);
        $this->assertDatabaseCount('customers', 0);
        $this->assertDatabaseCount('service_requests', 1);
        $this->track($token, 'new');

        // Dispatch creates master data and accepts the linked public request.
        $requestPath = $base.'/service-requests/'.$reference;
        $this->actingAs($dispatcher, 'sanctum')->getJson($base.'/notifications')->assertOk()
            ->assertJsonPath('data.items.0.type', 'request_received')->assertJsonPath('data.items.0.target_id', $reference);
        $this->getJson('/api/v1/companies/'.$other->public_id.'/service-requests/'.$reference)->assertNotFound();
        $this->postJson($requestPath.'/transitions/review')->assertOk();
        $this->postJson($requestPath.'/transitions/accept')->assertStatus(409);
        $customer = $this->postJson($base.'/customers', [
            'type' => 'individual', 'first_name' => 'Anna', 'last_name' => 'Beispiel', 'email' => $intake['email'],
        ])->assertCreated()->json('data.id');
        $this->assertIsString($customer);
        $address = $this->postJson($base.'/customers/'.$customer.'/addresses', [
            'label' => 'Home', 'street' => $intake['street'], 'house_number' => $intake['house_number'],
            'postal_code' => $intake['postal_code'], 'city' => $intake['city'], 'country_code' => 'DE',
        ])->assertCreated()->json('data.id');
        $this->assertIsString($address);
        $this->putJson($requestPath, [
            'customer_id' => $customer, 'customer_address_id' => $address,
            'subject' => $intake['subject'], 'description' => $intake['description'],
        ])->assertOk();
        $this->postJson($requestPath.'/transitions/accept')->assertOk()->assertJsonPath('data.status', 'accepted');
        $order = $this->postJson($base.'/work-orders', [
            'service_request_id' => $reference, 'title' => 'Heating repair', 'description' => 'Repair heater',
        ])->assertCreated()->json('data.id');
        $this->assertIsString($order);
        $orderPath = $base.'/work-orders/'.$order;
        $this->putJson($orderPath.'/assignment', ['membership_id' => $member])->assertOk();
        $appointment = $this->postJson($base.'/appointments', [
            'work_order_id' => $order, 'timezone' => 'Europe/Berlin',
            'starts_at' => '2027-01-04T09:00', 'ends_at' => '2027-01-04T10:00',
            'shared_with_customer' => true, 'notes' => 'Private appointment note',
        ])->assertCreated()->json('data.id');
        $this->assertIsString($appointment);
        $this->postJson('/api/v1/public/service-requests/track', ['token' => $token])->assertOk()
            ->assertJsonPath('data.status', 'accepted')->assertJsonCount(1, 'data.appointments')
            ->assertJsonPath('data.appointments.0.starts_at', '2027-01-04T08:00:00Z')
            ->assertDontSee('Private appointment note');
        $this->postJson($orderPath.'/transitions/start')->assertForbidden();

        // The technician starts the assigned work at the appointment and documents it.
        $this->travelTo(Carbon::parse('2027-01-04 08:00:00', 'UTC'));
        $this->actingAs($technician, 'sanctum')->getJson($base.'/notifications')->assertOk()
            ->assertJsonPath('data.items.0.type', 'appointment_scheduled')->assertJsonPath('data.items.0.target_id', $appointment);
        $this->getJson($base.'/appointments/'.$appointment)->assertOk();
        $this->postJson($orderPath.'/transitions/start')->assertOk()->assertJsonPath('data.status', 'in_progress');
        $this->track($token, 'in_progress');
        $this->travelTo(Carbon::parse('2027-01-04 09:15:00', 'UTC'));
        $reportInput = [
            'work_order_id' => $order, 'outcome' => 'completed', 'summary' => 'Heater repaired',
            'notes' => 'Private technician note',
            'time_entries' => [['date' => '2027-01-04', 'kind' => 'labor', 'minutes' => 60]],
            'materials' => [['description' => 'Copper pipe', 'quantity' => '2.500', 'unit' => 'm']],
        ];
        $report = $this->postJson($base.'/work-reports', $reportInput)->assertCreated()->json('data.id');
        $this->assertIsString($report);
        $reportPath = $base.'/work-reports/'.$report;
        $png = (string) base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a0c0AAAAASUVORK5CYII=', true);
        $attachment = $this->post($reportPath.'/attachments', [
            'version' => 1, 'category' => 'after', 'file' => UploadedFile::fake()->createWithContent('repair.png', $png),
        ], ['Accept' => 'application/json'])->assertCreated()->assertJsonPath('data.report_version', 2)->json('data.items.0.id');
        $this->assertIsString($attachment);
        $this->postJson($reportPath.'/transitions/submit', ['version' => 2])->assertOk()->assertJsonPath('data.status', 'submitted');
        $this->postJson($reportPath.'/transitions/approve', ['version' => 3])->assertForbidden();

        // A different actor reviews the report, including the uploaded evidence.
        $this->actingAs($admin, 'sanctum')->getJson($base.'/dashboard')->assertOk()
            ->assertJsonPath('data.metrics.reports_submitted', 1)->assertJsonPath('data.queues.submitted_reports.0.id', $report);
        $this->postJson($requestPath.'/transitions/resolve')->assertStatus(409);
        $download = $reportPath.'/attachments/'.$attachment.'/download';
        $response = $this->get($download)->assertOk()->assertDownload('repair.png');
        $this->assertSame($png, $response->streamedContent());
        $this->postJson($reportPath.'/transitions/approve', ['version' => 3])->assertOk()
            ->assertJsonPath('data.status', 'approved')->assertJsonPath('data.work_order_status', 'completed');
        $this->getJson($orderPath)->assertOk()->assertJsonPath('data.status', 'completed');
        $this->actingAs($dispatcher, 'sanctum')->postJson($requestPath.'/transitions/resolve')->assertOk()->assertJsonPath('data.status', 'resolved');
        $this->postJson($requestPath.'/transitions/close')->assertOk()->assertJsonPath('data.status', 'closed');
        $this->getJson($base.'/dashboard')->assertOk()->assertJsonPath('data.metrics.requests_open', 0)
            ->assertJsonPath('data.metrics.work_orders_completed', 1)->assertJsonPath('data.metrics.reports_submitted', 0);
        $this->actingAs($technician, 'sanctum')->getJson($base.'/notifications')->assertOk()
            ->assertJsonPath('data.items.0.type', 'report_approved')->assertJsonPath('data.items.0.target_id', $report);

        // A fresh guest sees the completed lifecycle, but never internal records or evidence.
        Auth::forgetGuards();
        $this->assertGuest('sanctum');
        $this->postJson('/api/v1/public/service-requests/track', ['token' => $token])->assertOk()
            ->assertJsonPath('data.reference', $reference)->assertJsonPath('data.status', 'closed')
            ->assertJsonCount(6, 'data.timeline')->assertJsonPath('data.timeline.5.status', 'closed')
            ->assertJsonMissingPath('data.customer_id')->assertJsonMissingPath('data.history')
            ->assertDontSee('Private customer problem')->assertDontSee('Private technician note')
            ->assertDontSee('Private appointment note')->assertDontSee('repair.png');
        $this->getJson($download)->assertUnauthorized();
    }

    private function acceptInvitation(User $recipient, string $role): string
    {
        $token = null;
        Mail::assertSent(CompanyInvitationMail::class, function (CompanyInvitationMail $mail) use ($recipient, &$token): bool {
            if (! $mail->hasTo($recipient->email)) {
                return false;
            }
            $fragment = parse_url($mail->acceptanceUrl, PHP_URL_FRAGMENT);
            $this->assertIsString($fragment);
            parse_str($fragment, $values);
            $token = $values['token'] ?? null;

            return is_string($token);
        });
        $this->assertIsString($token);
        $member = $this->actingAs($recipient, 'sanctum')->postJson('/api/v1/invitations/accept', ['token' => $token])
            ->assertCreated()->assertJsonPath('data.roles', [$role])->json('data.membership_id');
        $this->assertIsString($member);

        return $member;
    }

    private function track(string $token, string $status): void
    {
        $this->postJson('/api/v1/public/service-requests/track', ['token' => $token])->assertOk()
            ->assertJsonPath('data.status', $status)->assertJsonMissingPath('data.history');
    }
}
