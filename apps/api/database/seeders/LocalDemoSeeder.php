<?php

declare(strict_types=1);

namespace Database\Seeders;

use App\Demo\SampleCompany;
use App\Models\User;
use App\Modules\Companies\Models\Company;
use Illuminate\Database\Seeder;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use RuntimeException;

final class LocalDemoSeeder extends Seeder
{
    public function run(): void
    {
        $db = DB::connection();
        $local = app()->environment('local') && $db->getDatabaseName() === 'handwerkflow'
            && $db->getConfig('host') === '127.0.0.1' && (string) $db->getConfig('port') === '55433'
            && config('mail.default') === 'log' && getenv('HWF_LOCAL_DEMO') === 'yes';
        $test = app()->environment('testing') && $db->getDatabaseName() === 'handwerkflow_test';
        if (! app()->runningInConsole() || $db->getDriverName() !== 'pgsql' || (! $local && ! $test)) {
            throw new RuntimeException('Use only the isolated local demo checkout on port 55433.');
        }

        $clock = Carbon::getTestNow();
        $today = now('Europe/Berlin')->startOfDay();
        try {
            DB::transaction(function () use ($today): void {
                DB::statement('LOCK TABLE users, companies IN SHARE ROW EXCLUSIVE MODE');
                if (User::query()->exists() || Company::query()->exists()) {
                    throw new RuntimeException('Non-empty database: nothing changed.');
                }
                $password = bin2hex(random_bytes(16));
                $hash = Hash::make($password);
                Carbon::setTestNow($today->copy()->subDays(30)->utc());
                (new SampleCompany)->account('platform', 24, $hash, true);
                foreach ([0, 1, 2] as $index) {
                    Carbon::setTestNow($today->copy()->subDays(28)->utc());
                    (new SampleCompany)->shop($index, $today, $hash);
                }
                if (app()->environment('local')) {
                    $this->command?->line('Private local demo password (all demo users): '.$password);
                }
            });
        } finally {
            Carbon::setTestNow($clock);
        }
    }
}
