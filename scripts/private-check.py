"""Test the Render proxy boundary on loopback only. No Neon secrets."""
import base64
import http.client
import os
import secrets
import subprocess as sp
import time

IMAGE = 'handwerkflow-portfolio:local-84'
HOST = 'handwerkflow-preview.onrender.com'


def run():
    context = sp.check_output(['docker','context','inspect','--format','{{.Endpoints.docker.Host}}'],text=True)
    if os.getenv('DOCKER_HOST') or not context.startswith('unix://'):
        raise SystemExit('Local Docker required')
    env = {'HWF_PREVIEW':'private','RENDER_EXTERNAL_HOSTNAME':HOST,'PORT':'10000',
           'APP_KEY':'base64:'+base64.b64encode(secrets.token_bytes(32)).decode()}
    for override in ({}, {'HWF_GATE_PASSWORD':'short'}, {'HWF_GATE_PASSWORD':'x'*40,'APP_DEBUG':'true'}):
        values = {**env, **override}
        result = sp.run(['docker','run','--rm','--network','none',
                         *[v for k in values for v in ('-e',k)], IMAGE,'serve'],
                        env={**os.environ,**values}, timeout=15)
        if result.returncode not in (65,66):
            raise RuntimeError('Private startup guard failed')
    # Exercise the actual template with a disposable password and no PHP upstream.
    password = secrets.token_hex(24)
    script = """
set -eu
umask 077
printf 'preview:' >/tmp/hwf-users
printf '%s\n' "$TEST_PASSWORD" | openssl passwd -6 -stdin >>/tmp/hwf-users
sed -e 's/__HOST__/handwerkflow-preview.onrender.com/g' -e 's/__PORT__/10000/g' /etc/hwf-private.conf >/tmp/server.conf
exec nginx -c /tmp/server.conf -g 'daemon off;'
"""
    cid = sp.check_output(['docker','run','-d','-p','127.0.0.1::10000','-e','TEST_PASSWORD',
                           '--entrypoint','/bin/bash',IMAGE,'-c',script],text=True,
                          env={**os.environ,'TEST_PASSWORD':password}).strip()
    try:
        port = int(sp.check_output(['docker','port',cid,'10000/tcp'],text=True).split(':')[-1])
        auth = 'Basic '+base64.b64encode(('preview:'+password).encode()).decode()
        assets = sp.check_output(['docker','exec',cid,'ls','/srv/web/assets'],text=True).splitlines()
        bundle = '/assets/' + next(name for name in assets if name.startswith('index-') and name.endswith('.js'))
        for path,host,proto,credential,status in [
            (bundle,HOST,'https','',401),(bundle,HOST,'https',auth,200),
            ('/assets/missing-12345678.js',HOST,'https',auth,404),
            ('/readyz',HOST,'','',200),('/',HOST,'https','',401),
            ('/api/v1/public/demo',HOST,'https','',401),('/demo',HOST,'https','Basic dTpw',401),
            ('/',HOST,'http',auth,403),('/','invalid.test','https',auth,421),
            ('/.env',HOST,'https',auth,404),('/',HOST,'https',auth,200),
            ('/app/workspaces/example',HOST,'https',auth,200)]:
            for attempt in range(25):
                conn = http.client.HTTPConnection('127.0.0.1',port,timeout=4)
                try:
                    headers = {'Accept-Encoding':'gzip','Host':host,'X-Forwarded-Proto':proto}
                    if credential:
                        headers['Authorization'] = credential
                    conn.request('GET',path,headers=headers)
                    response = conn.getresponse()
                    if response.status != status:
                        raise RuntimeError(f'{path}: expected {status}, got {response.status}')
                    cache = response.getheader('Cache-Control', '')
                    if path == bundle and status == 200:
                        if cache != 'private, max-age=3600, immutable' or response.getheader('Content-Encoding') != 'gzip':
                            raise RuntimeError('Expected private compressed JS')
                    elif cache != 'no-store':
                        raise RuntimeError(f'{path}: unexpected cache policy: {cache}')
                    if not response.getheader('Content-Security-Policy'):
                        raise RuntimeError('Missing CSP')
                    response.read()
                    break
                except OSError:
                    if attempt == 24:
                        raise
                    time.sleep(.2)
                finally:
                    conn.close()
        print('PASS: private startup guards, password gate, Host, HTTPS forwarding and SPA.')
    finally:
        sp.run(['docker','rm','-f',cid],check=True,stdout=sp.DEVNULL)


if __name__ == '__main__':
    run()
