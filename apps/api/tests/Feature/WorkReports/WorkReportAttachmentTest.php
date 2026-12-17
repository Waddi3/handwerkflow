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
use App\Modules\WorkReports\Models\WorkReportAttachment;
use Illuminate\Database\QueryException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Storage;
use Illuminate\Testing\TestResponse;
use Tests\TestCase;

class WorkReportAttachmentTest extends TestCase
{
    use RefreshDatabase;

    private const DISK = 'work_report_attachments';

    private const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a0c0AAAAASUVORK5CYII=';

    /** @var list<string> */
    private array $tempFiles = [];

    protected function setUp(): void
    {
        parent::setUp();
        $this->travelTo(Carbon::parse('2026-12-17 12:00:00', 'UTC'));
        Storage::fake(self::DISK);
    }

    protected function tearDown(): void
    {
        foreach ($this->tempFiles as $path) {
            if (is_file($path)) {
                unlink($path);
            }
        }
        $this->travelBack();
        parent::tearDown();
    }

    public function test_author_uploads_real_image_to_private_storage_and_increments_version(): void
    {
        [$company, , $technician, , $report] = $this->scenario();
        $path = $this->path($company, $report);
        $this->actingAs($technician, 'sanctum')->getJson($path)->assertOk()
            ->assertJsonPath('data.report_version', 1)->assertJsonPath('data.editable', true)->assertJsonCount(0, 'data.items');
        $this->upload($path, 1, 'before', 'Heater before.png')->assertCreated()
            ->assertJsonPath('data.report_version', 2)
            ->assertJsonPath('data.items.0.category', 'before')
            ->assertJsonPath('data.items.0.name', 'Heater before.png')
            ->assertJsonPath('data.items.0.mime_type', 'image/png')
            ->assertJsonPath('data.items.0.added_version', 2)
            ->assertJsonMissingPath('data.items.0.storage_key')
            ->assertJsonMissingPath('data.items.0.sha256')
            ->assertJsonMissingPath('data.items.0.company_id');
        $attachment = WorkReportAttachment::query()->sole();
        Storage::disk(self::DISK)->assertExists($attachment->storage_key);
        $this->assertSame(hash('sha256', $this->image()), $attachment->sha256);
        $this->assertSame($this->image(), Storage::disk(self::DISK)->get($attachment->storage_key));
        $this->getJson($this->reportPath($company, $report))->assertOk()
            ->assertJsonPath('data.version', 2)
            ->assertJsonPath('data.history.1.action', 'update')
            ->assertJsonPath('data.history.1.previous.version', 1)
            ->assertJsonPath('data.history.1.current.version', 2);
    }

    public function test_managers_and_author_download_but_unrelated_technician_and_platform_admin_cannot(): void
    {
        [$company, $manager, $technician, , $report] = $this->scenario();
        $path = $this->path($company, $report);
        $this->upload($path, 1)->assertCreated();
        $file = WorkReportAttachment::query()->sole();
        $download = $path.'/'.$file->public_id.'/download';
        $response = $this->get($download)->assertOk()->assertDownload($file->original_name)
            ->assertHeader('Content-Type', 'image/png')->assertHeader('X-Content-Type-Options', 'nosniff');
        $this->assertSame($this->image(), $response->streamedContent());

        $this->actingAs($manager, 'sanctum')->getJson($path)->assertOk()->assertJsonPath('data.editable', false);
        $this->get($download)->assertOk()->assertDownload($file->original_name);
        $this->upload($path, 2)->assertForbidden();
        $this->deleteJson($path.'/'.$file->public_id, ['version' => 2])->assertForbidden();

        $other = User::factory()->create();
        $this->member($company, $other, CompanyRole::Technician);
        $this->actingAs($other, 'sanctum')->getJson($path)->assertNotFound();
        $this->getJson($download)->assertNotFound();
        $platform = User::factory()->create(['is_super_admin' => true]);
        $this->actingAs($platform, 'sanctum')->getJson($download)->assertNotFound();

        $this->actingAs($technician, 'sanctum');
        $company->forceFill(['status' => CompanyStatus::Suspended])->save();
        $this->getJson($download)->assertNotFound();
    }

    public function test_authentication_verification_and_active_membership_are_required(): void
    {
        $guestCompany = Company::factory()->create();
        $this->getJson($this->path($guestCompany, '01m00000000000000000000000'))->assertUnauthorized();
        [$company, , $technician, $membership, $report] = $this->scenario();
        $path = $this->path($company, $report);
        $unverified = User::factory()->unverified()->create();
        $this->member($company, $unverified, CompanyRole::CompanyAdmin);
        $this->actingAs($unverified, 'sanctum')->getJson($path)->assertForbidden();

        $this->actingAs($technician, 'sanctum');
        $membership->forceFill(['status' => 'inactive'])->save();
        $this->getJson($path)->assertNotFound();
    }

    public function test_file_type_is_detected_from_bytes_and_before_after_require_images(): void
    {
        [$company, , , , $report] = $this->scenario();
        $path = $this->path($company, $report);
        $this->post($path, ['version' => 1, 'category' => 'before', 'file' => $this->file('fake.png', '<html>not an image</html>')], ['Accept' => 'application/json'])
            ->assertUnprocessable()->assertJsonValidationErrors('file');
        $this->post($path, ['version' => 1, 'category' => 'other', 'file' => $this->file('script.svg', '<svg xmlns="http://www.w3.org/2000/svg"></svg>')], ['Accept' => 'application/json'])
            ->assertUnprocessable()->assertJsonValidationErrors('file');
        $pdf = "%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF\n";
        $this->post($path, ['version' => 1, 'category' => 'after', 'file' => $this->file('invoice.pdf', $pdf)], ['Accept' => 'application/json'])
            ->assertUnprocessable()->assertJsonValidationErrors('file');
        $this->post($path, ['version' => 1, 'category' => 'document', 'file' => $this->file('invoice.pdf', $pdf)], ['Accept' => 'application/json'])
            ->assertCreated()->assertJsonPath('data.items.0.mime_type', 'application/pdf');
        $this->assertDatabaseCount('work_report_attachments', 1);
    }

    public function test_oversized_and_invalid_uploads_leave_report_and_storage_unchanged(): void
    {
        [$company, , , , $report] = $this->scenario();
        $path = $this->path($company, $report);
        $this->post($path, [
            'version' => 1, 'category' => 'before', 'file' => UploadedFile::fake()->create('oversized.png', 10241, 'image/png'),
        ], ['Accept' => 'application/json'])->assertUnprocessable()->assertJsonValidationErrors('file');
        $this->post($path, ['version' => 1, 'category' => 'invalid'], ['Accept' => 'application/json'])
            ->assertUnprocessable()->assertJsonValidationErrors(['category', 'file']);
        $this->assertDatabaseCount('work_report_attachments', 0);
        $this->assertSame([], Storage::disk(self::DISK)->allFiles());
        $this->getJson($path)->assertOk()->assertJsonPath('data.report_version', 1);
    }

    public function test_version_conflicts_and_removal_preserve_audit_metadata_and_hide_file(): void
    {
        [$company, , , , $report] = $this->scenario();
        $path = $this->path($company, $report);
        $this->upload($path, 1)->assertCreated();
        $file = WorkReportAttachment::query()->sole();
        $this->upload($path, 1)->assertStatus(409);
        $this->deleteJson($path.'/'.$file->public_id, ['version' => 1])->assertStatus(409);
        $this->deleteJson($path.'/'.$file->public_id, ['version' => 2])->assertOk()
            ->assertJsonPath('data.report_version', 3)->assertJsonCount(0, 'data.items');
        $this->assertSame(3, $file->refresh()->removed_version);
        $this->assertNotNull($file->removed_at);
        Storage::disk(self::DISK)->assertExists($file->storage_key);
        $this->getJson($path.'/'.$file->public_id.'/download')->assertNotFound();
        $this->deleteJson($path.'/'.$file->public_id, ['version' => 3])->assertNotFound();
        $this->getJson($this->reportPath($company, $report))->assertOk()
            ->assertJsonPath('data.version', 3)->assertJsonPath('data.history.2.current.version', 3);
    }

    public function test_submission_locks_attachments_and_requested_changes_reopen_them(): void
    {
        [$company, $manager, $technician, , $report] = $this->scenario();
        $path = $this->path($company, $report);
        $reportPath = $this->reportPath($company, $report);
        $this->upload($path, 1)->assertCreated();
        $file = WorkReportAttachment::query()->sole();
        $this->postJson($reportPath.'/transitions/submit', ['version' => 1])->assertStatus(409);
        $this->postJson($reportPath.'/transitions/submit', ['version' => 2])->assertOk();
        $this->getJson($path)->assertOk()->assertJsonPath('data.editable', false);
        $this->upload($path, 3)->assertStatus(409);
        $this->deleteJson($path.'/'.$file->public_id, ['version' => 3])->assertStatus(409);

        $this->actingAs($manager, 'sanctum')->postJson($reportPath.'/transitions/request_changes', ['version' => 3, 'reason' => 'Add the after photo'])->assertOk();
        $this->actingAs($technician, 'sanctum');
        $this->upload($path, 4, 'after')->assertCreated()->assertJsonPath('data.report_version', 5);
        $this->postJson($reportPath.'/transitions/submit', ['version' => 5])->assertOk();
        $this->actingAs($manager, 'sanctum')->postJson($reportPath.'/transitions/approve', ['version' => 6])->assertOk();
        $this->actingAs($technician, 'sanctum')->getJson($path)->assertOk()->assertJsonPath('data.editable', false);
        $this->upload($path, 7)->assertStatus(409);
    }

    public function test_attachment_identifiers_are_scoped_to_report_and_company_even_for_managers_of_both(): void
    {
        [$first, $manager, , , $firstReport] = $this->scenario();
        $firstPath = $this->path($first, $firstReport);
        $this->upload($firstPath, 1)->assertCreated();
        $file = WorkReportAttachment::query()->sole();
        [$second, , $technician, , $secondReport] = $this->scenario();
        $secondPath = $this->path($second, $secondReport);
        $this->member($second, $manager, CompanyRole::CompanyAdmin);
        $this->actingAs($manager, 'sanctum')->getJson($secondPath.'/'.$file->public_id.'/download')->assertNotFound();
        $this->getJson($this->path($second, $firstReport).'/'.$file->public_id.'/download')->assertNotFound();
        $this->actingAs($technician, 'sanctum')->deleteJson($secondPath.'/'.$file->public_id, ['version' => 1])->assertNotFound();
        $this->assertNull($file->refresh()->removed_at);
    }

    public function test_active_file_limit_is_enforced_without_changing_report_version(): void
    {
        [$company, , , , $report] = $this->scenario();
        $path = $this->path($company, $report);
        for ($version = 1; $version <= 10; $version++) {
            $this->upload($path, $version)->assertCreated();
        }
        $this->upload($path, 11)->assertStatus(409);
        $this->getJson($path)->assertOk()->assertJsonCount(10, 'data.items')->assertJsonPath('data.report_version', 11);
        $this->assertCount(10, Storage::disk(self::DISK)->allFiles());
    }

    public function test_database_rejects_mismatched_report_tenant(): void
    {
        [$company, , , , $report] = $this->scenario();
        $this->upload($this->path($company, $report), 1)->assertCreated();
        $file = WorkReportAttachment::query()->sole();
        $foreign = Company::factory()->create();
        $this->expectException(QueryException::class);
        $file->forceFill(['company_id' => $foreign->getKey()])->save();
    }

    /** @return array{Company, User, User, CompanyMembership, string} */
    private function scenario(): array
    {
        $company = Company::factory()->create();
        $manager = User::factory()->create();
        $this->member($company, $manager, CompanyRole::CompanyAdmin);
        $technician = User::factory()->create();
        $member = $this->member($company, $technician, CompanyRole::Technician);
        $base = '/api/v1/companies/'.$company->public_id;
        $this->actingAs($manager, 'sanctum');
        $this->postJson($base.'/technicians', [
            'membership_id' => $member->public_id, 'timezone' => 'Europe/Berlin', 'skills' => [],
        ])->assertCreated();

        $customer = Customer::factory()->for($company)->create();
        $address = CustomerAddress::factory()->for($customer)->create(['company_id' => $company->getKey()]);
        $parent = $this->postJson($base.'/service-requests', [
            'customer_id' => $customer->public_id, 'customer_address_id' => $address->public_id, 'subject' => 'Heating', 'description' => 'Repair heating',
        ])->assertCreated()->json('data.id');
        $this->assertIsString($parent);
        $this->postJson($base.'/service-requests/'.$parent.'/transitions/review')->assertOk();
        $this->postJson($base.'/service-requests/'.$parent.'/transitions/accept')->assertOk();
        $order = $this->postJson($base.'/work-orders', [
            'service_request_id' => $parent, 'title' => 'Heating repair', 'description' => 'Repair heating',
        ])->assertCreated()->json('data.id');
        $this->assertIsString($order);
        $this->putJson($base.'/work-orders/'.$order.'/assignment', ['membership_id' => $member->public_id])->assertOk();
        $this->actingAs($technician, 'sanctum')->postJson($base.'/work-orders/'.$order.'/transitions/start')->assertOk();
        $report = $this->postJson($base.'/work-reports', [
            'work_order_id' => $order, 'outcome' => 'progress', 'summary' => 'Heater checked',
            'time_entries' => [['date' => '2026-12-17', 'kind' => 'labor', 'minutes' => 60]], 'materials' => [],
        ])->assertCreated()->json('data.id');
        $this->assertIsString($report);

        return [$company, $manager, $technician, $member, $report];
    }

    private function member(Company $company, User $user, CompanyRole $role): CompanyMembership
    {
        $member = new CompanyMembership;
        $member->forceFill(['company_id' => $company->getKey(), 'user_id' => $user->getKey()])->save();
        $entry = new CompanyMembershipRole;
        $entry->forceFill(['company_membership_id' => $member->getKey(), 'role' => $role])->save();

        return $member;
    }

    private function reportPath(Company $company, string $report): string
    {
        return '/api/v1/companies/'.$company->public_id.'/work-reports/'.$report;
    }

    private function path(Company $company, string $report): string
    {
        return $this->reportPath($company, $report).'/attachments';
    }

    private function image(): string
    {
        return (string) base64_decode(self::PNG, true);
    }

    private function file(string $name, string $contents): UploadedFile
    {
        $path = tempnam(sys_get_temp_dir(), 'report-file-');
        $this->assertIsString($path);
        $this->tempFiles[] = $path;
        file_put_contents($path, $contents);

        return new UploadedFile($path, $name, null, null, true);
    }

    private function upload(string $path, int $version, string $category = 'before', string $name = 'photo.png'): TestResponse
    {
        return $this->post($path, [
            'version' => $version, 'category' => $category, 'file' => $this->file($name, $this->image()),
        ], ['Accept' => 'application/json']);
    }
}
