<?php

declare(strict_types=1);

namespace App\Demo;

use App\Modules\Companies\Models\Company;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use RuntimeException;

/**
 * Build fictional rows only, in a disposable per-request memory workspace.
 * PostgreSQL remains the source of IDs, constraints and durable storage.
 */
final class VisitBatch
{
    private const TABLES = [
        'users', 'companies', 'company_memberships', 'company_membership_roles',
        'technician_profiles', 'technician_working_hours', 'customers', 'customer_addresses',
        'service_requests', 'service_request_status_events', 'work_orders', 'work_order_events',
        'appointments', 'appointment_events', 'work_reports', 'work_report_events',
        'workspace_notifications',
    ];

    public static function build(Carbon $today, string $hash, string $prefix): Company
    {
        $original = DB::getDefaultConnection();
        $pg = DB::connection();
        if ($pg->getDriverName() !== 'pgsql' || $pg->transactionLevel() < 1 || ! Sandbox::active()) {
            throw new RuntimeException('Visit batching requires the sandbox transaction.');
        }

        $columns = $pg->table('information_schema.columns')
            ->where('table_schema', 'public')->whereIn('table_name', self::TABLES)
            ->orderBy('ordinal_position')->get(['table_name', 'column_name', 'data_type', 'column_default']);
        $definitions = [];
        foreach ($columns as $col) {
            $name = $col->column_name;
            if (! preg_match('/^[a-z_][a-z0-9_]*$/D', $name)) {
                throw new RuntimeException('Unexpected demo column.');
            }
            $type = match ($col->data_type) {
                'bigint', 'integer', 'smallint', 'boolean' => 'INTEGER',
                default => 'TEXT',
            };
            $default = match (true) {
                $name === 'id' => ' PRIMARY KEY',
                $col->data_type === 'boolean' => ' DEFAULT 0',
                $name === 'version' => ' DEFAULT 1',
                $name === 'total_minutes' => ' DEFAULT 0',
                default => '',
            };
            if ($name === 'status' && preg_match("/^'([a-z_]+)'/", (string) $col->column_default, $m)) {
                $default = " DEFAULT '{$m[1]}'";
            }
            $definitions[$col->table_name][] = '"'.$name.'" '.$type.$default;
        }

        $scratch = 'visit_memory';
        config(['database.connections.'.$scratch => ['driver' => 'sqlite', 'database' => ':memory:', 'prefix' => '']]);
        $rows = [];
        try {
            DB::setDefaultConnection($scratch);
            foreach (self::TABLES as $table) {
                if (empty($definitions[$table])) {
                    throw new RuntimeException('Missing demo table: '.$table);
                }
                DB::statement('CREATE TABLE "'.$table.'" ('.implode(',', $definitions[$table]).')');
            }
            (new SampleCompany)->shop(0, $today, $hash, $prefix);
            foreach (self::TABLES as $table) {
                $rows[$table] = DB::table($table)->orderBy('id')->get()->all();
            }
        } finally {
            DB::setDefaultConnection($original);
            DB::purge($scratch);
        }

        // Reserve real sequence values in one query. No assumption of consecutive IDs.
        $parts = [];
        foreach (self::TABLES as $table) {
            $parts[] = "SELECT '$table' AS t, n, nextval(pg_get_serial_sequence('public.$table','id')) AS v FROM generate_series(1,".count($rows[$table]).') AS g(n)';
        }
        $ids = [];
        foreach ($pg->select(implode(' UNION ALL ', $parts)) as $seq) {
            $local = $rows[$seq->t][$seq->n - 1]->id;
            $ids[$seq->t][$local] = $seq->v;
        }

        foreach (self::TABLES as $table) {
            $batch = [];
            foreach ($rows[$table] as $row) {
                $item = (array) $row;
                foreach ($item as $key => $value) {
                    if ($value === null || in_array($key, ['public_id', 'target_id'], true)) {
                        continue;
                    }
                    $target = match (true) {
                        $key === 'id' => $table,
                        $key === 'source_event_id' => match ($row->target_kind) {
                            'service_request' => 'service_request_status_events',
                            'work_order' => 'work_order_events',
                            'appointment' => 'appointment_events',
                            'work_report' => 'work_report_events',
                            default => throw new RuntimeException('Unknown event type.'),
                        },
                        $key === 'actor_id', str_ends_with($key, '_by') => 'users',
                        str_ends_with($key, 'membership_id') => 'company_memberships',
                        $key === 'company_id' => 'companies',
                        $key === 'customer_address_id' => 'customer_addresses',
                        str_ends_with($key, '_id') => substr($key, 0, -3).'s',
                        default => null,
                    };
                    if ($target !== null) {
                        $item[$key] = $ids[$target][$value] ?? throw new RuntimeException('Unmapped demo key: '.$table.'.'.$key);
                    }
                }
                $batch[] = $item;
            }
            if ($batch !== []) {
                $pg->table($table)->insert($batch);
            }
        }

        return Company::query()->where('slug', 'demo-'.$prefix)->firstOrFail();
    }
}
