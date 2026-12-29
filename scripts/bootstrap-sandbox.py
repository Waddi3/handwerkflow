"""Fresh checkout only. Never reuse the main database or existing environment files."""
from pathlib import Path
import subprocess
import sys
import re

root = Path(__file__).resolve().parents[1]


def run(*args, cwd=root):
    subprocess.run(args, cwd=cwd, check=True)


def configure(path, options):
    text = path.read_text()
    for name, value in options.items():
        pattern = rf'^{name}=.*$'
        if re.search(pattern, text, flags=re.M):
            text = re.sub(pattern, f'{name}={value}', text, flags=re.M)
        else:
            text += f'\n{name}={value}\n'
    path.write_text(text)


if __name__ == '__main__':
    if (root / '.git').exists() or not root.name.startswith('handwerkflow-sandbox.'):
        sys.exit('Only run in a new handwerkflow-sandbox.* export, not the repository.')
    run(sys.executable, 'scripts/bootstrap-local.py', '--project-name', 'handwerkflow-sandbox', '--db-port', '55434')
    run('docker', 'compose', '--env-file', '.env', '-f', 'compose.yaml', '-p', 'handwerkflow-sandbox',
        'exec', '-T', 'postgres', 'createdb', '-U', 'handwerkflow', 'handwerkflow_demo',
        cwd=root / 'infrastructure/docker')
    api = root / 'apps/api'
    configure(api / '.env', {
        'APP_DEBUG': 'false', 'DB_DATABASE': 'handwerkflow_demo', 'HWF_SANDBOX': 'true',
        'APP_URL': 'http://127.0.0.1:8002', 'FRONTEND_URL': 'http://127.0.0.1:5175',
        'SANCTUM_STATEFUL_DOMAINS': '127.0.0.1:5175,127.0.0.1:8002',
        'MAIL_MAILER': 'array', 'SESSION_COOKIE': 'hwf_demo_session',
        'SESSION_LIFETIME': '20', 'QUEUE_CONNECTION': 'sync',
    })
    configure(root / 'apps/web/.env', {'VITE_HWF_SANDBOX': 'true','API_PROXY_TARGET':'http://127.0.0.1:8002'})
    run('php', 'artisan', 'migrate', '--no-interaction', cwd=api)
    print('Sandbox ready:', root)
    print('Start three terminals here: apps/api: php artisan serve --port=8002; apps/api: php artisan schedule:work; apps/web: npm run dev -- --port 5175')
