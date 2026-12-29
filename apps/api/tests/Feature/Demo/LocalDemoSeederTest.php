<?php

declare(strict_types=1);

namespace Tests\Feature\Demo;

use App\Models\User;
use Database\Seeders\LocalDemoSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;
use RuntimeException;
use Tests\TestCase;

final class LocalDemoSeederTest extends TestCase
{
    use RefreshDatabase;

    public function test_local_demo_has_consistent_tenants_and_cannot_be_duplicated(): void
    {
        Mail::fake();
        $this->seed(LocalDemoSeeder::class);
        $this->assertDatabaseCount('users', 25);
        $this->assertDatabaseCount('companies', 3);
        foreach (DB::table('companies')->pluck('id') as $id) {
            foreach (['company_memberships' => 8, 'technician_profiles' => 5, 'customers' => 30,
                'service_requests' => 50, 'work_orders' => 40, 'appointments' => 37, 'work_reports' => 27] as $table => $count) {
                $this->assertSame($count, DB::table($table)->where('company_id', $id)->count());
            }
            $this->assertSame(15, DB::table('service_requests')->where('company_id', $id)->where('status', 'closed')->count());
            $this->assertSame(20, DB::table('work_orders')->where('company_id', $id)->where('status', 'completed')->count());
            $this->assertTrue(DB::table('workspace_notifications')->where('company_id', $id)->exists());
        }
        $this->assertFalse(DB::table('work_reports as r')->join('work_orders as w', 'r.work_order_id', '=', 'w.id')
            ->whereColumn('r.company_id', '<>', 'w.company_id')->exists());
        Mail::assertNothingSent();
        Mail::assertNothingQueued();
        try {
            (new LocalDemoSeeder)->run();
            $this->fail('Second run should refuse a populated database.');
        } catch (RuntimeException $error) {
            $this->assertStringContainsString('Non-empty', $error->getMessage());
        }
        $this->assertDatabaseCount('users', 25);
    }

    public function test_existing_identity_is_preserved(): void
    {
        $user = User::factory()->create();
        try {
            (new LocalDemoSeeder)->run();
            $this->fail('Existing accounts must block setup.');
        } catch (RuntimeException $error) {
            $this->assertStringContainsString('Non-empty', $error->getMessage());
        }
        $this->assertModelExists($user);
        $this->assertDatabaseCount('companies', 0);
    }
}
