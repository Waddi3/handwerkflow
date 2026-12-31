"""Loopback-only test of the public gateway. Run after portfolio-smoke.py."""
import base64
import http.client
import os
import secrets
import subprocess as sp
import time

image = 'handwerkflow-portfolio:local-84'
host = 'handwerkflow-preview.onrender.com'
context = sp.check_output(['docker','context','inspect','--format','{{.Endpoints.docker.Host}}'],text=True)
if os.getenv('DOCKER_HOST') or not context.startswith('unix://'):
    raise SystemExit('Local Docker required')
# Stop the disposable test copy before connecting to Neon. No secrets or PHP.
script = r"""
set -eu
sed '/^    HWF_PREVIEW=locked .* db-check$/,$d' /usr/local/bin/hwf-start >/tmp/test-start
grep -q '^    nginx -t -c /tmp/server.conf$' /tmp/test-start
cat >>/tmp/test-start <<'END'
    exec nginx -c /tmp/server.conf -g 'daemon off;'
fi
exit 1
END
exec bash /tmp/test-start serve
"""
args = ['docker','run','-d','-p','127.0.0.1::10000','-e','PORT=10000',
        '-e','HWF_PREVIEW=public-demo','-e','RENDER_EXTERNAL_HOSTNAME='+host,
        '-e','APP_KEY=base64:'+base64.b64encode(secrets.token_bytes(32)).decode(),
        '--entrypoint','/bin/bash',image,'-c',script]
cid = sp.check_output(args,text=True).strip()
try:
    port = int(sp.check_output(['docker','port',cid,'10000/tcp'],text=True).split(':')[-1])
    def check(path, expected, proto='https'):
        conn = http.client.HTTPConnection('127.0.0.1',port,timeout=4)
        try:
            conn.request('GET',path,headers={'Host':host,'X-Forwarded-Proto':proto})
            response = conn.getresponse()
            body = response.read()
            if response.status != expected or response.getheader('WWW-Authenticate'):
                raise RuntimeError(f'{path}: unexpected {response.status} or password challenge')
            if path == '/readyz' and body != b'public-demo':
                raise RuntimeError('Wrong mode')
        finally:
            conn.close()
    for attempt in range(30):
        try:
            check('/readyz',200)
            break
        except OSError:
            if attempt == 29:
                raise
            time.sleep(.2)
    check('/',200)
    check('/demo',200)
    check('/',403,'http')
    check('/.env',404)
    print('PASS: public demo SPA without a password, readiness, HTTPS and hidden files')
finally:
    sp.run(['docker','rm','-f',cid],check=True,stdout=sp.DEVNULL)
