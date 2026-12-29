<?php

// One-shot CLI only, never included in the public web image.
declare(strict_types=1);

use Illuminate\Contracts\Console\Kernel;

function check85(bool $ok, string $step): void
{
    if (!$ok) {
        throw new RuntimeException($step);
    }
}

$stage = 'input';
try {
    [$host, $password, $mode, $manifest] = json_decode(stream_get_contents(STDIN), true, 512, JSON_THROW_ON_ERROR);
    check85(in_array($mode, ['check', 'apply'], true) && $password !== '', $stage);
    check85((bool) preg_match('/^ep-[a-z0-9-]+(?:\.[a-z0-9-]+)+\.neon\.tech$/D', $host)
        && !str_contains($host, '-pooler.'), $stage);
    $stage = 'migration manifest';
    $actual = [];
    foreach (glob('database/migrations/*.php') as $file) {
        $actual[basename($file)] = hash_file('sha256', $file);
    }
    ksort($actual);
    ksort($manifest);
    check85(count($actual) === 21 && $actual === $manifest, $stage);
    $stage = 'bootstrap';
    require 'vendor/autoload.php';
    $app = require 'bootstrap/app.php';
    $kernel = $app->make(Kernel::class);
    $kernel->bootstrap();
    $cfg = $app['config'];
    $cfg->set('app.key', 'base64:'.base64_encode(random_bytes(32)));
    $cfg->set('database.default', 'pgsql');
    $cfg->set('database.connections.pgsql', [
        'driver'=>'pgsql', 'host'=>$host, 'port'=>5432, 'database'=>'handwerkflow_demo',
        'username'=>'hwf_migrator', 'password'=>$password, 'sslmode'=>'verify-full',
        'sslrootcert'=>'/etc/ssl/certs/ca-certificates.crt', 'search_path'=>'public',
        'charset'=>'utf8', 'prefix'=>'',
    ]);
    $app['db']->purge('pgsql');
    $db = $app['db']->connection('pgsql');
    $stage = 'TLS or credentials';
    $db->beginTransaction();
    if ($mode === 'check') {
        $db->statement('SET TRANSACTION READ ONLY');
    }
    $stage = 'database identity, ownership or role permissions';
    $db->statement("SET LOCAL lock_timeout = '5s'");
    $db->statement("SET LOCAL statement_timeout = '45s'");
    $db->select('SELECT pg_advisory_xact_lock(852907)');
    check85((bool) $db->selectOne(<<<'SQL'
        SELECT 1 FROM pg_database d
        WHERE d.datname=current_database() AND current_database()='handwerkflow_demo'
        AND current_user='hwf_migrator' AND pg_get_userbyid(d.datdba)=current_user
        AND current_schema()='public'
        AND has_schema_privilege(current_user,'public','CREATE')
        AND has_database_privilege('hwf_runtime',current_database(),'CONNECT')
        AND has_schema_privilege('hwf_runtime','public','USAGE')
        AND NOT has_schema_privilege('hwf_runtime','public','CREATE')
        AND NOT has_database_privilege('hwf_runtime',current_database(),'CREATE')
        AND NOT pg_has_role('hwf_runtime','hwf_migrator','MEMBER')
        AND (SELECT count(*) FROM pg_roles WHERE rolname IN ('hwf_migrator','hwf_runtime')
             AND rolcanlogin AND NOT (rolsuper OR rolcreatedb OR rolcreaterole OR rolreplication OR rolbypassrls))=2
        SQL), $stage);
    $stage = 'public schema not empty';
    check85(!$db->selectOne("SELECT 1 FROM pg_class WHERE relnamespace='public'::regnamespace LIMIT 1"), $stage);
    if ($mode === 'check') {
        $db->rollBack();
        echo "PASS: verified TLS, owner, role separation, empty schema and 21 migration files. No changes.\n";
        exit(0);
    }
    $stage = 'Laravel migration';
    check85($kernel->call('migrate', ['--force'=>true, '--no-interaction'=>true]) === 0, $stage);
    $stage = 'schema verification';
    $names = array_map(fn ($name) => basename($name, '.php'), array_keys($actual));
    $ran = $db->table('migrations')->pluck('migration')->all();
    sort($ran);
    $tables = $db->select("SELECT tablename FROM pg_tables WHERE schemaname='public' AND tableowner=current_user");
    check85($ran === $names && count($tables) === 31 && $db->transactionLevel() === 1, $stage);
    $stage = 'commit; verify state before retrying';
    $db->commit();
    echo "PASS: 21 migrations committed, 31 tables including migrations. No seed data or runtime grants.\n";
} catch (Throwable $e) {
    fwrite(STDERR, 'STOP: '.$stage.' ['.$e->getCode()."].\n");
    exit(1);
}
