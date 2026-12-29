<?php

declare(strict_types=1);

namespace App\Demo;

use App\Models\User;
use App\Modules\Companies\Models\Company;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rule;

final class Sandbox
{
    public const ROLES = ['admin' => 'admin', 'dispatcher' => 'dispatch1', 'technician' => 'tech1'];

    public static function active(): bool
    {
        return config('sandbox.enabled') === true;
    }

    public static function check(): void
    {
        abort_unless(self::active(), 404);
        $name = app()->environment('testing') ? 'handwerkflow_test' : 'handwerkflow_demo';
        abort_unless(DB::connection()->getDriverName() === 'pgsql'
            && DB::connection()->getDatabaseName() === $name
            && DB::selectOne('SELECT current_database() AS name')?->name === $name
            && config('mail.default') === 'array', 503);
    }

    public function start(Request $request): JsonResponse
    {
        self::check();
        $request->validate(['role' => ['required', 'string', Rule::in(array_keys(self::ROLES))]]);
        $token = bin2hex(random_bytes(32));
        $clock = Carbon::getTestNow();
        $today = now('Europe/Berlin')->startOfDay();
        $expiry = now()->addMinutes(20);
        try {
            $id = DB::transaction(function () use ($token, $today, $expiry): string {
                abort_unless(DB::selectOne('SELECT pg_try_advisory_xact_lock(742901) AS ok')?->ok, 429);
                // Free hosts can sleep through scheduled purges. Reclaim up to two
                // expired slots before enforcing capacity, never an active visit.
                self::removeExpired(2);
                abort_if(DB::table('demo_visits')->count() >= 30, 429);
                Carbon::setTestNow($today->copy()->subDays(28)->utc());
                $hash = Hash::make(bin2hex(random_bytes(32)));
                $prefix = 'v'.bin2hex(random_bytes(10));
                $company = config('sandbox.batch')
                    ? VisitBatch::build($today, $hash, $prefix)
                    : (new SampleCompany)->shop(0, $today, $hash, $prefix);
                DB::table('demo_visits')->insert([
                    'digest' => hash('sha256', $token), 'company_id' => $company->getKey(), 'expires_at' => $expiry,
                ]);

                return (string) $company->public_id;
            });
        } finally {
            Carbon::setTestNow($clock);
        }

        return response()->json(['token' => $token, 'company' => $id, 'seconds' => max(0, $expiry->timestamp - time())], 201)
            ->header('Cache-Control', 'no-store');
    }

    public static function identity(Request $request): User
    {
        $token = (string) $request->header('X-Demo-Visit');
        $alias = self::ROLES[(string) $request->header('X-Demo-Role')] ?? null;
        abort_unless(strlen($token) === 64 && $alias !== null, 401);
        $company = DB::table('demo_visits as v')->join('companies as c', 'c.id', '=', 'v.company_id')
            ->where('v.digest', hash('sha256', $token))->where('v.expires_at', '>', now())
            ->select('c.id', 'c.slug', 'c.public_id')->first();
        abort_if($company === null, 401);
        $target = $request->route('company');
        if ($target instanceof Company) {
            $target = $target->public_id;
        }
        abort_if($target !== null && $target !== $company->public_id, 404);
        $user = User::query()->where('email', substr($company->slug, 5).'.'.$alias.'@demo.test')
            ->where('is_super_admin', false)->whereHas('memberships', fn ($q) => $q->where('company_id', $company->id)->where('status', 'active'))->first();
        abort_unless($user instanceof User, 401);

        return $user;
    }

    public static function purge(): void
    {
        self::check();
        self::removeExpired(30);
    }

    public static function cleanEndedVisit(string $digest): void
    {
        self::check();
        self::removeExpired(1, $digest);
    }

    private static function removeExpired(int $limit, ?string $digest = null): void
    {
        $expired = DB::table('demo_visits')->where('expires_at', '<=', now())
            ->when($digest !== null, fn ($query) => $query->where('digest', $digest))
            ->orderBy('expires_at')->orderBy('company_id')->limit($limit)->pluck('company_id');
        foreach ($expired as $id) {
            DB::transaction(function () use ($id): void {
                $visit = DB::table('demo_visits')->where('company_id', $id)->where('expires_at', '<=', now())->lockForUpdate()->first();
                if ($visit === null) {
                    return;
                }
                $shop = DB::table('companies')->where('id', $id)->lockForUpdate()->first();
                if (! $shop || ! preg_match('/^demo-v[a-f0-9]{20}$/D', $shop->slug)) {
                    throw new \RuntimeException('Unexpected demo company.');
                }
                $members = DB::table('company_memberships')->where('company_id', $id);
                $users = $members->pluck('user_id');
                DB::table('service_request_status_events')->whereIn('service_request_id', DB::table('service_requests')->where('company_id', $id)->select('id'))->delete();
                DB::table('company_membership_roles')->whereIn('company_membership_id', $members->pluck('id'))->delete();
                foreach (['workspace_notifications', 'work_report_events', 'work_reports', 'appointment_events', 'appointments',
                    'work_order_events', 'work_orders', 'service_requests', 'customer_addresses', 'customers',
                    'technician_unavailability_periods', 'technician_working_hours', 'technician_profiles', 'company_memberships', 'demo_visits'] as $table) {
                    DB::table($table)->where('company_id', $id)->delete();
                }
                DB::table('companies')->where('id', $id)->delete();
                DB::table('users')->whereIn('id', $users)->where('is_super_admin', false)
                    ->where('email', 'like', substr($shop->slug, 5).'.%@demo.test')->delete();
            });
        }
    }
}
