"""One-shot localhost-only portfolio container acceptance test (standard library)."""
import base64
import http.cookiejar
import json
import os
from pathlib import Path
import secrets
import shutil
import socket
import ssl
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.parse
import urllib.request

ROOT = Path(__file__).resolve().parents[1]
BASE = 'https://127.0.0.1:18082'
IMAGE = 'handwerkflow-portfolio:local-84'
ZONE = 'hwf83-' + secrets.token_hex(6)
FOLDER = 'infrastructure/portfolio'


def docker(*args, env=None, capture=False, check=True):
    proc = subprocess.run(['docker', *args], cwd=ROOT, check=check, text=True,
                          env={**os.environ, **(env or {})},
                          stdout=subprocess.PIPE if capture else None)
    return (proc.stdout or '').strip()


def build(image=IMAGE):
    # Only export versioned inputs, never local env, cache, storage or dependency trees.
    tracked = subprocess.check_output(['git', 'ls-files', '-z', 'apps/api', 'apps/web'], cwd=ROOT).decode().split('\0')
    with tempfile.TemporaryDirectory() as tmp:
        for name in tracked + [FOLDER + '/' + x for x in ('Dockerfile','Dockerfile.dockerignore','start.sh','nginx.conf','private.conf')]:
            if not name:
                continue
            path = ROOT / name
            if (path.is_symlink() or not path.is_file() or path.name.startswith('.env')
                    or path.suffix in ('.key','.pem') or 'storage' in Path(name).parts):
                continue
            dest = Path(tmp) / name
            dest.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(path, dest)
        docker('build', '-t', image, '-f', str(Path(tmp) / FOLDER / 'Dockerfile'), tmp)


def env_args(values):
    return [arg for key in values for arg in ('--env', key)]


def guards(web):
    for override in ({}, {'APP_DEBUG':'true'}, {'SESSION_SECURE_COOKIE':'false'},
                     {'SESSION_DOMAIN':'example.test'}, {'MAIL_MAILER':'smtp'},
                     {'DB_HOST':'external'}, {'SANCTUM_STATEFUL_DOMAINS':'*'}):
        values = {**web, **override}
        result = subprocess.run(['docker','run','--rm','--network','none',
                                 *env_args(values), IMAGE, 'check'], env={**os.environ, **values})
        if result.returncode != (66 if 'DB_HOST' in override else 65 if override else 0):
            raise RuntimeError('Unexpected startup guard result: '+str(list(override)))
    print('PASS: startup configuration and six unsafe overrides.')


def probe(app, all_roles=False):
    for _ in range(30):
        cert = docker('exec', app, 'sh', '-c',
                      'test -s /tmp/server.conf && cat /tmp/portfolio.crt', capture=True, check=False)
        if cert:
            break
        time.sleep(1)
    else:
        raise RuntimeError('TLS certificate unavailable')
    ctx = ssl.SSLContext(ssl.PROTOCOL_TLS_CLIENT)
    ctx.load_verify_locations(cadata=cert)
    jar = http.cookiejar.CookieJar()
    opener = urllib.request.build_opener(urllib.request.HTTPSHandler(context=ctx), urllib.request.ProxyHandler({}), urllib.request.HTTPCookieProcessor(jar))

    def call(path, expected, data=None, headers=None):
        h = {'Origin': BASE, 'Referer': BASE+'/', 'Accept':'application/json', **(headers or {})}
        if data is not None:
            h['Content-Type'] = 'application/json'
            h['X-XSRF-TOKEN'] = urllib.parse.unquote(next(c.value for c in jar if c.name=='XSRF-TOKEN'))
        req = urllib.request.Request(BASE+path, headers=h, data=None if data is None else json.dumps(data).encode())
        try:
            response = opener.open(req,timeout=120 if all_roles else 45)
        except urllib.error.HTTPError as error:
            response = error
        with response:
            if response.status != expected:
                raise RuntimeError(f'{path}: expected HTTP {expected}, got {response.status}')
            if path == '/demo' and "frame-ancestors 'none'" not in response.headers.get('Content-Security-Policy',''):
                raise RuntimeError('Missing demo CSP')
            return response.read()

    for _ in range(40):
        try:
            if json.loads(call('/api/v1/health',200))['data']['checks']['database']=='up':
                break
        except (OSError, RuntimeError, ValueError, KeyError):
            pass
        time.sleep(1)
    else:
        raise RuntimeError('Database health check timed out')
    for path in ('/', '/demo', '/app/workspaces/example'):
        if b'id="root"' not in call(path,200):
            raise RuntimeError('SPA fallback missing: '+path)
    call('/',421,headers={'Host':'invalid.test'})
    call('/.env',404)
    call('/sanctum/csrf-cookie',204)
    cookies = {c.name:c for c in jar}
    for name in ('hwf_portfolio','XSRF-TOKEN'):
        if name not in cookies or not cookies[name].secure or cookies[name].domain_specified:
            raise RuntimeError('Missing or unsafe cookie: '+name)
    if not any(k.lower() == 'httponly' for k in cookies['hwf_portfolio']._rest):
        raise RuntimeError('Session lacks HttpOnly')
    print('PASS: verified HTTPS, Host rejection, CSP and secure host-only cookies.')
    started = time.monotonic()
    try:
        visit = json.loads(call('/api/v1/public/demo',201,{'role':'admin'}))
    finally:
        print(f'Demo POST elapsed: {time.monotonic()-started:.2f}s')
    h = {'X-Demo-Visit':visit['token'],'X-Demo-Role':'admin'}
    try:
        for role in (('admin','dispatcher','technician') if all_roles else ('admin',)):
            call('/api/v1/companies/'+visit['company']+'/dashboard',200,
                 headers={**h,'X-Demo-Role':role})
            print('PASS: dashboard:',role)
        call('/api/v1/platform/dashboard',403,headers=h)
    finally:
        call('/api/v1/public/demo/exit',200,{},h)
    call('/api/v1/auth/me',401,headers=h)
    print('PASS: SPA, database, CSRF, visit, dashboard, platform denial and exit.')


def smoke():
    with socket.socket() as sock:
        sock.bind(('127.0.0.1',18082))
    if os.getenv('DOCKER_HOST') or not docker('context','inspect','--format','{{.Endpoints.docker.Host}}',capture=True).startswith('unix://'):
        sys.exit('Use a local Docker Unix socket.')
    build()
    db = {'POSTGRES_PASSWORD':secrets.token_hex(24),'POSTGRES_DB':'handwerkflow_demo','POSTGRES_USER':'hwf82'}
    web = {'APP_KEY':'base64:'+base64.b64encode(secrets.token_bytes(32)).decode(),
           'APP_URL':BASE,'FRONTEND_URL':BASE,'SANCTUM_STATEFUL_DOMAINS':'127.0.0.1:18082',
           'DB_HOST':'pg','DB_USERNAME':'hwf82','DB_PASSWORD':db['POSTGRES_PASSWORD'],
           'SESSION_SECURE_COOKIE':'true','HWF_LOCAL_SMOKE':'1','PORT':'8080'}
    guards(web)
    network = docker('network','create',ZONE,capture=True)
    ids = []
    try:
        pg = docker('run','-d','--network',ZONE,'--network-alias','pg',*env_args(db),'postgres:18-alpine',env=db,capture=True)
        ids.append(pg)
        for _ in range(60):
            if docker('exec',pg,'pg_isready','-h','127.0.0.1','-U','hwf82','-d','handwerkflow_demo',check=False,capture=True).endswith('accepting connections'):
                break
            time.sleep(1)
        else:
            raise RuntimeError('Temporary PostgreSQL did not start.')
        docker('run','--rm','--network',ZONE,*env_args(web),IMAGE,'migrate',env=web)
        app = docker('run','-d','--network',ZONE,'-p','127.0.0.1:18082:8080',*env_args(web),IMAGE,env=web,capture=True)
        ids.append(app)
        try:
            probe(app)
        except Exception:
            docker('logs','--tail','25',app,check=False)
            raise
    finally:
        for container in reversed(ids):
            docker('rm','-fv',container,check=False,capture=True)
        docker('network','rm',network,check=False,capture=True)


if __name__ == '__main__':
    smoke()
