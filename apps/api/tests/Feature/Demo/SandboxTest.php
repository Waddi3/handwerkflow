<?php

declare(strict_types=1);

namespace Tests\Feature\Demo;

use App\Demo\Sandbox;
use Illuminate\Database\Events\QueryExecuted;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;
use Tests\TestCase;

final class SandboxTest extends TestCase
{
    use RefreshDatabase;

    public function test_batched_visits_preserve_links_and_bound_postgres_queries(): void
    {
        if (! extension_loaded('pdo_sqlite')) {
            $this->markTestSkipped('Batch mode requires pdo_sqlite; enforced in the portfolio image.');
        }
        config(['sandbox.enabled' => true, 'sandbox.batch' => true, 'mail.default' => 'array']);
        $db = DB::connection();
        $url = '/api/v1/public/demo';
        $a = $this->postJson($url, ['role' => 'admin'])->assertCreated()->json();
        $count = 0;
        $db->listen(function (QueryExecuted $event) use (&$count, $db): void {
            if ($event->connection === $db) {
                $count++;
            }
        });
        $b = $this->postJson($url, ['role' => 'admin'])->assertCreated()->json();
        $this->assertLessThan(55, $count);
        $this->assertNotSame($a['company'], $b['company']);
        $this->assertDatabaseCount('users', 16);
        $this->assertDatabaseCount('customers', 20);
        $this->assertDatabaseCount('service_requests', 34);
        $this->assertDatabaseCount('work_orders', 28);
        $this->assertDatabaseCount('work_reports', 16);
        $this->assertGreaterThan(0, $db->table('workspace_notifications')->count());
        foreach (array_keys(Sandbox::ROLES) as $role) {
            $this->withHeaders(['X-Demo-Visit' => $b['token'], 'X-Demo-Role' => $role])
                ->getJson('/api/v1/companies/'.$b['company'].'/dashboard')->assertOk();
        }
        $this->getJson('/api/v1/companies/'.$a['company'].'/dashboard')->assertNotFound();
        $this->travel(21)->minutes();
        Sandbox::purge();
        $this->assertDatabaseCount('users', 0);
        $this->assertDatabaseCount('companies', 0);
    }

    public function test_private_exit_removes_only_the_ended_company(): void
    {
        config(['sandbox.enabled' => true, 'sandbox.cleanup_on_exit' => true, 'mail.default' => 'array']);
        $url = '/api/v1/public/demo';
        $a = $this->postJson($url, ['role' => 'admin'])->assertCreated()->json();
        $b = $this->postJson($url, ['role' => 'technician'])->assertCreated()->json();
        $this->withHeaders(['X-Demo-Visit' => $a['token'], 'X-Demo-Role' => 'admin'])
            ->postJson($url.'/exit')->assertOk();
        $this->assertDatabaseCount('users', 8);
        $this->assertDatabaseMissing('companies', ['public_id' => $a['company']]);
        $this->assertDatabaseHas('companies', ['public_id' => $b['company']]);
    }

    public function test_reclamation_is_bounded_and_purge_preserves_the_new_visit(): void
    {
        config(['sandbox.enabled' => true, 'mail.default' => 'array']);
        $url = '/api/v1/public/demo';
        foreach (array_keys(Sandbox::ROLES) as $role) {
            $this->postJson($url, ['role' => $role])->assertCreated();
        }
        $this->travel(21)->minutes();
        $live = $this->postJson($url, ['role' => 'admin'])->assertCreated()->json();
        $this->assertDatabaseCount('demo_visits', 2);
        $this->assertDatabaseCount('companies', 2);
        Sandbox::purge();
        Sandbox::purge();
        $this->assertDatabaseCount('demo_visits', 1);
        $this->assertDatabaseCount('companies', 1);
        $this->assertDatabaseCount('users', 8);
        $this->withHeaders(['X-Demo-Visit' => $live['token'], 'X-Demo-Role' => 'admin'])
            ->getJson('/api/v1/companies/'.$live['company'].'/dashboard')->assertOk();
    }

    public function test_default_installation_never_issues_visits(): void
    {
        config(['sandbox.enabled' => false]);
        $this->postJson('/api/v1/public/demo', ['role' => 'admin'])->assertNotFound();
        $this->assertDatabaseCount('users', 0);
    }

    public function test_new_visit_reclaims_expired_workspace_without_a_scheduler(): void
    {
        config(['sandbox.enabled' => true, 'mail.default' => 'array']);
        $url = '/api/v1/public/demo';
        $old = $this->postJson($url, ['role' => 'admin'])->assertCreated()->json();
        $this->travel(10)->minutes();
        $live = $this->postJson($url, ['role' => 'technician'])->assertCreated()->json();
        $this->travel(11)->minutes();
        $this->assertDatabaseCount('demo_visits', 2);
        $new = $this->postJson($url, ['role' => 'dispatcher'])->assertCreated()->json();

        $this->assertDatabaseCount('demo_visits', 2);
        $this->assertDatabaseCount('users', 16);
        $this->assertDatabaseMissing('companies', ['public_id' => $old['company']]);
        $this->assertDatabaseHas('companies', ['public_id' => $live['company']]);
        $this->assertDatabaseHas('companies', ['public_id' => $new['company']]);
        $this->withHeaders(['X-Demo-Visit' => $live['token'], 'X-Demo-Role' => 'technician'])
            ->getJson('/api/v1/auth/me')->assertOk();
        $this->withHeader('X-Demo-Visit', $old['token'])->getJson('/api/v1/auth/me')->assertUnauthorized();
    }

    public function test_isolation_role_limits_expiry_and_targeted_cleanup(): void
    {
        config(['sandbox.enabled' => true, 'mail.default' => 'array']);
        Mail::fake();
        $url = '/api/v1/public/demo';
        $this->postJson($url, ['role' => 'platform'])->assertUnprocessable();
        $a = $this->postJson($url, ['role' => 'admin'])->assertCreated()->json();
        $b = $this->postJson($url, ['role' => 'dispatcher'])->assertCreated()->json();
        $this->assertNotSame($a['company'], $b['company']);
        $base = '/api/v1/companies/'.$a['company'];
        $this->withHeaders(['X-Demo-Visit' => $a['token'], 'X-Demo-Role' => 'admin']);
        $this->getJson('/api/v1/auth/me')->assertOk();
        $this->getJson($base.'/dashboard')->assertOk();
        $this->getJson($base.'/customers')->assertOk();
        $this->getJson('/api/v1/companies/'.$b['company'].'/customers')->assertNotFound();
        $this->postJson($base.'/invitations')->assertForbidden();
        $this->getJson('/api/v1/platform/dashboard')->assertForbidden();
        $this->postJson('/api/v1/auth/register')->assertForbidden();
        $this->getJson('/auth/google/redirect')->assertForbidden();
        $this->withHeader('X-Demo-Role', 'technician')->getJson($base.'/work-orders')->assertOk();
        $this->withHeader('X-Demo-Role', 'platform')->getJson('/api/v1/auth/me')->assertUnauthorized();
        $this->withHeader('X-Demo-Role', 'dispatcher')->postJson($url.'/exit')->assertOk();
        $this->getJson('/api/v1/auth/me')->assertUnauthorized();
        Sandbox::purge();
        $this->assertDatabaseCount('companies', 1);
        $this->assertDatabaseCount('users', 8);
        $this->withHeader('X-Demo-Visit', $b['token'])->getJson('/api/v1/auth/me')->assertOk();
        $this->travel(21)->minutes();
        $this->getJson('/api/v1/auth/me')->assertUnauthorized();
        Sandbox::purge();
        $this->assertDatabaseCount('users', 0);
        $this->assertDatabaseCount('demo_visits', 0);
        Mail::assertNothingSent();
        Mail::assertNothingQueued();
    }
}
