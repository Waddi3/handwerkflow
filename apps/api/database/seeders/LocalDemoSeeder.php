<?php

declare(strict_types=1);

namespace Database\Seeders;

use App\Models\User;
use App\Modules\Companies\Models\Company;
use App\Modules\Companies\Models\CompanyMembership;
use App\Modules\Companies\Models\CompanyMembershipRole;
use App\Modules\Customers\Models\Customer;
use App\Modules\Customers\Models\CustomerAddress;
use App\Modules\Scheduling\Models\Appointment;
use App\Modules\Scheduling\Support\AppointmentHistory;
use App\Modules\ServiceRequests\Actions\ServiceRequestWorkflow as Intake;
use App\Modules\ServiceRequests\Models\ServiceRequest;
use App\Modules\Technicians\Models\TechnicianProfile;
use App\Modules\Technicians\Models\TechnicianWorkingHour;
use App\Modules\WorkOrders\Actions\WorkOrderWorkflow as Orders;
use App\Modules\WorkOrders\Models\WorkOrder;
use App\Modules\WorkReports\Actions\WorkReportWorkflow as Reports;
use Illuminate\Database\Seeder;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use RuntimeException;

final class LocalDemoSeeder extends Seeder
{
    private const SHOPS = [
        ['Elbquell Wärme GmbH', 'Hamburg', '20095', 'Heizung', 'Thermostatventil', 'Heizkörper bleibt kalt', 'Druckverlust im Heizkreis', 'Wartung der Heizungsanlage'],
        ['Lichtbogen Mitte GmbH', 'Berlin', '10115', 'Elektrotechnik', 'Schalter', 'Flurlicht fällt aus', 'Steckdose ohne Funktion', 'Bewegungsmelder prüfen'],
        ['Isarwerk Bad GmbH', 'München', '80331', 'Sanitär', 'Dichtung', 'Armatur tropft', 'Abfluss läuft langsam ab', 'Spülkasten läuft nach'],
    ];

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
                $this->account('platform', 24, $hash, true);
                foreach (self::SHOPS as $index => $shop) {
                    Carbon::setTestNow($today->copy()->subDays(28)->utc());
                    $this->shop($index, $today, $hash);
                }
                if (app()->environment('local')) {
                    $this->command?->line('Private local demo password (all demo users): '.$password);
                }
            });
        } finally {
            Carbon::setTestNow($clock);
        }
    }

    private function account(string $alias, int $i, string $hash, bool $platform = false): User
    {
        return User::query()->forceCreate([
            'first_name' => ['Mira', 'Jan', 'Leonie', 'Deniz', 'Alex', 'Nora', 'Felix', 'Emil'][$i % 8],
            'last_name' => ['Winter', 'Scholz', 'Kaya', 'Lindner'][intdiv($i, 8)],
            'email' => $alias.'@demo.test', 'password' => $hash, 'email_verified_at' => now(),
            'is_super_admin' => $platform,
        ]);
    }

    private function shop(int $index, Carbon $today, string $hash): void
    {
        [$name, $city, $zip, $trade] = self::SHOPS[$index];
        $prefix = ['elbe', 'mitte', 'isar'][$index];
        $location = ['city' => $city, 'postal_code' => $zip, 'country_code' => 'DE'];
        $company = Company::query()->forceCreate([
            ...$location, 'name' => $name, 'slug' => 'demo-'.$prefix, 'email' => $prefix.'@demo.test',
            'street' => 'Musterhof', 'house_number' => '8', 'status' => 'active',
        ]);
        $tenant = ['company_id' => $company->getKey()];
        $people = $members = $profiles = [];
        foreach (['admin', 'dispatch1', 'dispatch2', 'tech1', 'tech2', 'tech3', 'tech4', 'tech5'] as $i => $alias) {
            $people[$i] = $this->account($prefix.'.'.$alias, 8 * $index + $i, $hash);
            $members[$i] = CompanyMembership::query()->forceCreate([
                ...$tenant, 'user_id' => $people[$i]->getKey(), 'status' => 'active',
            ]);
            $membership = ['company_membership_id' => $members[$i]->getKey()];
            CompanyMembershipRole::query()->forceCreate([
                ...$membership, 'role' => match ($i) {
                    0 => 'company_admin', 1, 2 => 'dispatcher', default => 'technician',
                },
            ]);
            if ($i < 3) {
                continue;
            }
            $profiles[$i] = TechnicianProfile::query()->forceCreate([
                ...$tenant, ...$membership, 'created_by' => $people[0]->getKey(),
                'specialization' => $trade, 'skills' => [$trade, 'Wartung'],
                'timezone' => 'Europe/Berlin',
            ]);
            foreach (range(1, 5) as $day) {
                TechnicianWorkingHour::query()->forceCreate([
                    ...$tenant, 'technician_profile_id' => $profiles[$i]->getKey(),
                    'weekday' => $day, 'starts_at' => '08:00', 'ends_at' => '17:00',
                ]);
            }
        }

        $contacts = $links = [];
        for ($i = 0; $i < 30; $i++) {
            $customer = Customer::query()->forceCreate([
                ...$tenant, 'type' => 'individual',
                'first_name' => ['Anna', 'Jonas', 'Mia', 'Simon', 'Aylin', 'Max'][$i % 6],
                'last_name' => ['Bauer', 'Schmidt', 'Vogel', 'Peters', 'Fischer'][intdiv($i, 6)],
                'email' => $prefix.'.kunde'.($i + 1).'@demo.test',
            ]);
            $site = [...$location, 'street' => ['Lindenweg', 'Parkallee', 'Gartenring'][$i % 3], 'house_number' => (string) ($i + 1)];
            $address = CustomerAddress::query()->forceCreate([...$tenant, ...$site, 'customer_id' => $customer->getKey()]);
            $contacts[] = [...$tenant, ...$site, 'contact_name' => $customer->displayName(), 'email' => $customer->email];
            $links[] = ['customer_id' => $customer->getKey(), 'customer_address_id' => $address->getKey()];
        }

        for ($i = 0; $i < 50; $i++) {
            $tech = 3 + $i % 5;
            $dispatcher = $people[1 + $i % 2];
            $slot = $today->copy()->addWeekdays(intdiv($i, 5) - 6 + ($i >= 30 ? 1 : 0))->setTime(9 + $i % 5, 0);
            $opened = $i < 30 ? $slot->copy()->subDays(2) : $today->copy()->subDays(1)->setTime(8, $i);
            Carbon::setTestNow($opened->utc());
            $contact = $contacts[$i % 30];
            $title = self::SHOPS[$index][5 + $i % 3];
            $public = $i >= 45;
            $source = $public ? [
                'source' => 'public', 'tracking_token_hash' => bin2hex(random_bytes(32)),
                'submission_key_hash' => bin2hex(random_bytes(32)), 'submission_fingerprint' => bin2hex(random_bytes(32)),
            ] : [...$links[$i % 30], 'source' => 'internal', 'created_by' => $dispatcher->getKey()];
            $ticket = ServiceRequest::query()->forceCreate([
                ...$contact, ...$source, 'status' => 'new', 'subject' => $title,
                'description' => $title.'. Bitte vor der Anfahrt den Termin bestätigen.',
            ]);
            Intake::created($ticket, $public ? null : $dispatcher);
            if ($i >= 48) {
                continue;
            }
            Intake::transition($ticket, $dispatcher, new Request, 'review');
            if ($public) {
                continue;
            }
            Intake::transition($ticket, $dispatcher, new Request, 'accept');
            if ($i >= 40) {
                continue;
            }
            $order = WorkOrder::query()->forceCreate([
                ...$contact, 'service_request_id' => $ticket->getKey(), 'created_by' => $dispatcher->getKey(),
                'title' => $title, 'description' => 'Ursache prüfen, Arbeit dokumentieren und Funktion testen.',
            ]);
            Orders::created($order, $dispatcher);
            if ($i >= 37) {
                continue;
            }
            Orders::assigned($order, $dispatcher, $members[$tech], null);
            $end = $slot->copy()->addMinutes(90);
            $visit = Appointment::query()->forceCreate([
                ...$tenant, 'created_by' => $dispatcher->getKey(), 'work_order_id' => $order->getKey(),
                'technician_profile_id' => $profiles[$tech]->getKey(), 'timezone' => 'Europe/Berlin',
                'starts_at' => $slot->copy()->utc()->toDateTimeString(), 'ends_at' => $end->copy()->utc()->toDateTimeString(),
                'local_starts_at' => $slot->toDateTimeString(), 'local_ends_at' => $end->toDateTimeString(),
            ]);
            AppointmentHistory::record($visit->refresh(), $dispatcher, 'create', null, null);
            if ($i >= 30) {
                continue;
            }
            Carbon::setTestNow($slot->copy()->utc());
            Orders::transition($order, $members[$tech], $people[$tech], new Request, 'start');
            Carbon::setTestNow($end->copy()->addMinutes(15)->utc());
            if ($i >= 27) {
                Orders::transition($order, $members[$tech], $people[$tech], new Request(['reason' => 'Ersatzteil bestellt.']), 'hold');

                continue;
            }
            $report = Reports::create($order, $members[$tech], $people[$tech], new Request([
                'outcome' => 'completed', 'summary' => $title.': Fehler behoben und Funktion geprüft.',
                'time_entries' => [['date' => $slot->toDateString(), 'kind' => 'labor', 'minutes' => 60 + 15 * ($i % 3)]],
                'materials' => [['description' => self::SHOPS[$index][4], 'quantity' => '1', 'unit' => 'Stk']],
            ]));
            if ($i >= 25) {
                continue;
            }
            Reports::transition($report, $members[$tech], $people[$tech], new Request(['version' => 1]), 'submit');
            if ($i >= 22) {
                continue;
            }
            Reports::transition($report, $members[0], $people[0], new Request([
                'version' => 2, 'reason' => $i >= 20 ? 'Bitte Materialmenge prüfen.' : null,
            ]), $i >= 20 ? 'request_changes' : 'approve');
            if ($i < 18) {
                Intake::transition($ticket->refresh(), $dispatcher, new Request, 'resolve');
                if ($i < 15) {
                    Intake::transition($ticket, $dispatcher, new Request, 'close');
                }
            }
        }
    }
}
