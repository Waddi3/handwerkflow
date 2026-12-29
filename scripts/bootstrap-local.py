#!/usr/bin/env python3
"""Initialize a fresh, native HandwerkFlow checkout with a local Docker database."""

import argparse
import base64
import json
import os
from pathlib import Path
import re
import secrets
import shutil
import socket
import subprocess
import sys


ROOT = Path(__file__).resolve().parents[1]
PREFIXES = (
    'APP_', 'DB_', 'POSTGRES_', 'COMPOSE_', 'MAIL_', 'GOOGLE_', 'SESSION_',
    'CACHE_', 'QUEUE_', 'VITE_', 'SANCTUM_', 'BROADCAST_', 'FILESYSTEM_',
    'LOG_', 'REDIS_', 'AWS_', 'MEMCACHED_', 'BCRYPT_', 'PG',
)
EXACT_OVERRIDES = {'FRONTEND_URL', 'API_PROXY_TARGET', 'DOCKER_HOST', 'DOCKER_CONTEXT'}


class SetupError(Exception):
    pass


def run(args, cwd=ROOT, capture=False, input_text=None):
    return subprocess.run(
        args, cwd=cwd, check=True, text=True, input=input_text,
        stdout=subprocess.PIPE if capture else None,
    ).stdout


def check_overrides(environ):
    # SESSION_MANAGER belongs to Linux desktop session management,
    # not Laravel's session configuration.
    conflicts = sorted(
        k for k in environ
        if k != 'SESSION_MANAGER'
        and (k.startswith(PREFIXES) or k in EXACT_OVERRIDES)
    )
    if conflicts:
        raise SetupError('Unset environment overrides before setup: ' + ', '.join(conflicts))


def check_fresh(root):
    conflicts = []
    for directory in ('infrastructure/docker', 'apps/api', 'apps/web'):
        for path in (root / directory).glob('.env*'):
            if not path.name.endswith('.example'):
                conflicts.append(str(path.relative_to(root)))
    for name in ('compose.override.yaml', 'compose.override.yml',
                 'docker-compose.override.yaml', 'docker-compose.override.yml'):
        if (root / 'infrastructure/docker' / name).exists():
            conflicts.append('infrastructure/docker/' + name)
    if (root / 'apps/api/bootstrap/cache/config.php').exists():
        conflicts.append('apps/api/bootstrap/cache/config.php')
    if conflicts:
        raise SetupError('Fresh checkout required. Existing configuration preserved: ' + ', '.join(conflicts))


def validate_options(project, port):
    if not re.fullmatch(r'[a-z0-9][a-z0-9_-]{0,47}', project):
        raise SetupError('Project name must be 1–48 lowercase letters, digits, hyphens or underscores; start with a letter or digit.')
    if not 1024 <= port <= 65535:
        raise SetupError('Database port must be between 1024 and 65535.')


def check_tools():
    for name in ('php', 'composer', 'node', 'npm', 'docker'):
        if not shutil.which(name):
            raise SetupError(f'Missing prerequisite: {name}')
    if run(['php', '-r', 'echo PHP_MAJOR_VERSION.".".PHP_MINOR_VERSION;'], capture=True) != '8.5':
        raise SetupError('PHP 8.5 required. On the existing Ubuntu setup, source scripts/activate.sh first.')
    missing = run(['php', '-r', 'foreach (["bcmath","ctype","curl","dom","fileinfo","intl","mbstring","openssl","PDO","pdo_pgsql","pgsql","tokenizer","xml","zip"] as $e) { if (!extension_loaded($e)) echo $e." "; }'], capture=True).strip()
    if missing:
        raise SetupError('Missing PHP extensions: ' + missing)
    if not run(['node', '--version'], capture=True).strip().startswith('v24.'):
        raise SetupError('Node.js 24 required.')
    if not re.search(r'Composer version 2\.', run(['composer', '--version', '--no-ansi'], capture=True)):
        raise SetupError('Composer 2 required.')
    run(['npm', '--version'])
    endpoint = run(['docker', 'context', 'inspect', '--format', '{{.Endpoints.docker.Host}}'], capture=True).strip()
    if not endpoint.startswith('unix://'):
        raise SetupError('Use a local Unix-socket Docker context, not a remote Docker host.')
    run(['docker', 'info', '--format', '{{.ServerVersion}}'])
    if '--wait-timeout' not in run(['docker', 'compose', 'up', '--help'], capture=True):
        raise SetupError('Docker Compose v2 with up --wait-timeout is required.')


def check_project_available(project, port):
    volumes = run(['docker', 'volume', 'ls', '--format', '{{.Name}}'], capture=True).splitlines()
    if f'{project}_postgres_data' in volumes:
        raise SetupError('Existing database volume detected. Choose a new --project-name; no volume was changed.')
    for kind in ('container', 'volume', 'network'):
        ids = run(['docker', kind, 'ls', '-q', '--filter', f'label=com.docker.compose.project={project}'] + (['-a'] if kind == 'container' else []), capture=True)
        if ids.strip():
            raise SetupError('Existing Docker project detected. Choose a new --project-name; no resources were changed.')
    try:
        with socket.socket() as sock:
            sock.bind(('127.0.0.1', port))
    except OSError:
        raise SetupError(f'Local database port {port} is unavailable. Choose a different --db-port.') from None


def replace_env(template, values):
    lines = template.splitlines()
    remaining = dict(values)
    for i, line in enumerate(lines):
        key = line.partition('=')[0]
        if key in remaining:
            lines[i] = f'{key}={remaining.pop(key)}'
    lines.extend(f'{key}={value}' for key, value in remaining.items())
    return '\n'.join(lines) + '\n'


def app_key():
    return 'base64:' + base64.b64encode(secrets.token_bytes(32)).decode('ascii')


def build_environments(root, project, port):
    dev_password, test_password = secrets.token_hex(24), secrets.token_hex(24)
    docker = replace_env((root / 'infrastructure/docker/.env.example').read_text(), {
        'COMPOSE_PROJECT_NAME': project, 'POSTGRES_PORT': port,
        'POSTGRES_PASSWORD': dev_password, 'POSTGRES_TEST_PASSWORD': test_password,
    })
    template = (root / 'apps/api/.env.example').read_text()
    common = {'DB_HOST': '127.0.0.1', 'DB_PORT': port, 'DB_URL': ''}
    dev = replace_env(template, {**common, 'APP_KEY': app_key(), 'DB_PASSWORD': dev_password})
    test = replace_env(template, {
        **common, 'APP_KEY': app_key(), 'APP_ENV': 'testing', 'APP_DEBUG': 'false',
        'DB_DATABASE': 'handwerkflow_test', 'DB_USERNAME': 'handwerkflow_test',
        'DB_PASSWORD': test_password, 'CACHE_STORE': 'array', 'SESSION_DRIVER': 'array',
        'QUEUE_CONNECTION': 'sync', 'MAIL_MAILER': 'array', 'BCRYPT_ROUNDS': '4',
    })
    return {
        'infrastructure/docker/.env': docker, 'apps/api/.env': dev,
        'apps/api/.env.testing': test, 'apps/web/.env': (root / 'apps/web/.env.example').read_text(),
    }, (dev_password, test_password)


def write_environments(root, files):
    # Exclusive creation; never replace an existing environment or follow a symlink.
    created = []
    try:
        for name, content in files.items():
            path = root / name
            with os.fdopen(os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600), 'w') as stream:
                created.append(path)
                stream.write(content)
    except OSError:
        for path in created:
            path.unlink()
        raise SetupError('Could not create fresh environment files. Existing files were not overwritten.') from None


PDO_CHECK = r'''
$settings = json_decode(stream_get_contents(STDIN), true, 512, JSON_THROW_ON_ERROR);
try {
    foreach ($settings['accounts'] as $account) {
        $name = $account['name'];
        $pdo = new PDO('pgsql:host=127.0.0.1;port='.$settings['port'].';dbname='.$name,
            $name, $account['password'], [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
        $row = $pdo->query("SELECT current_database() AS db, current_user AS usr, session_user AS sess,
            CASE WHEN rolsuper OR rolcreatedb OR rolcreaterole OR rolreplication OR rolbypassrls
                 OR has_database_privilege(current_user, 'handwerkflow', 'CONNECT')
                 OR pg_has_role(current_user, 'handwerkflow', 'MEMBER') THEN 1 ELSE 0 END AS unsafe,
            (SELECT pg_get_userbyid(datdba) FROM pg_database WHERE datname = current_database()) AS owner
            FROM pg_roles WHERE rolname = current_user")->fetch(PDO::FETCH_ASSOC);
        if (!$row || $row['db'] !== $name || $row['usr'] !== $name || $row['sess'] !== $name
            || ($name === 'handwerkflow_test' && ((int) $row['unsafe'] !== 0 || $row['owner'] !== $name))) {
            throw new RuntimeException('Unexpected database identity or privileges');
        }
        echo "Verified database identity: $name\n";
    }
} catch (Throwable $e) {
    fwrite(STDERR, "Database connection or isolation verification failed. Check local configuration.\n");
    exit(1);
}
'''


def verify_database(port, passwords, root):
    run(['php', '-r', PDO_CHECK], cwd=root / 'apps/api', input_text=json.dumps({
        'port': port, 'accounts': [
            {'name': 'handwerkflow', 'password': passwords[0]},
            {'name': 'handwerkflow_test', 'password': passwords[1]},
        ],
    }))


def bootstrap(root, project, port):
    validate_options(project, port)
    check_fresh(root)
    check_overrides(os.environ)
    check_tools()
    check_project_available(project, port)
    files, passwords = build_environments(root, project, port)
    write_environments(root, files)
    docker_dir = root / 'infrastructure/docker'
    api_dir = root / 'apps/api'
    compose = ['docker', 'compose', '--env-file', '.env', '-f', 'compose.yaml', '-p', project]
    print('Starting isolated local PostgreSQL...', flush=True)
    run(compose + ['config', '--quiet'], cwd=docker_dir)
    run(compose + ['up', '-d', '--wait', '--wait-timeout', '120'], cwd=docker_dir)
    verify_database(port, passwords, root)
    print('Installing locked backend dependencies...', flush=True)
    run(['composer', 'install', '--no-interaction', '--prefer-dist'], cwd=api_dir)
    run(['composer', 'check-platform-reqs'], cwd=api_dir)
    run(['php', 'artisan', 'migrate', '--no-interaction'], cwd=api_dir)
    run(['php', 'artisan', 'migrate', '--env=testing', '--no-interaction'], cwd=api_dir)
    print('Installing locked frontend dependencies...', flush=True)
    run(['npm', 'ci'], cwd=root / 'apps/web')
    print('Local setup complete. No seed data or real SMTP credentials were added.')
    print('Start in separate terminals: cd apps/api && composer dev; cd apps/web && npm run dev')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--project-name', default='handwerkflow')
    parser.add_argument('--db-port', type=int, default=5432)
    args = parser.parse_args()
    try:
        bootstrap(ROOT, args.project_name, args.db_port)
    except SetupError as exc:
        print(f'Setup stopped: {exc}', file=sys.stderr)
        return 1
    except (subprocess.CalledProcessError, OSError) as exc:
        # Do not print command input or environment secrets. Keep resources for diagnosis.
        print(f'Setup stopped ({type(exc).__name__}). Existing files and database resources are preserved. See docs/development/local-setup.md for recovery.', file=sys.stderr)
        return 1
    return 0


if __name__ == '__main__':
    sys.exit(main())
