"""Run after portfolio-smoke.py. No external service or database needed."""
import http.client
import subprocess
import time

IMAGE = 'handwerkflow-portfolio:local-84'
HOST = 'handwerkflow-preview.onrender.com'
base = {'HWF_PREVIEW':'locked', 'RENDER_EXTERNAL_HOSTNAME':HOST, 'PORT':'10000'}


def args(values):
    return [a for k,v in values.items() for a in ('-e', k+'='+v)]


def run():
    context = subprocess.check_output(['docker','context','inspect','--format','{{.Endpoints.docker.Host}}'],text=True)
    import os
    if os.getenv('DOCKER_HOST') or not context.startswith('unix://'):
        raise SystemExit('Local Docker required')
    for command, extra, code in [('migrate',{},66), ('serve',{'HWF_PREVIEW':'open'},66),
                                 ('serve',{'RENDER_EXTERNAL_HOSTNAME':'invalid.test'},66),
                                 ('serve',{'APP_KEY':'dummy'},66),
                                 ('db-check',{'DB_HOST':'ep-example.test.neon.tech','DB_USERNAME':'hwf_runtime',
                                              'DB_PASSWORD':'dummy','DB_SSLMODE':'prefer'},65)]:
        result = subprocess.run(['docker','run','--rm','--network','none',*args({**base,**extra}),IMAGE,command],timeout=25)
        if result.returncode != code:
            raise RuntimeError('Preview guard failed: '+command)
    cid = subprocess.check_output(['docker','run','-d','-p','127.0.0.1::10000',*args(base),IMAGE],text=True).strip()
    try:
        port = int(subprocess.check_output(['docker','port',cid,'10000/tcp'],text=True).split(':')[-1])
        for method,path,status in [('GET','/readyz',200),('POST','/readyz',405),('GET','/',503),
                                   ('GET','/demo',503),('POST','/api/v1/public/demo',503),('GET','/.env',503)]:
            for attempt in range(20):
                conn = http.client.HTTPConnection('127.0.0.1',port,timeout=3)
                try:
                    conn.request(method,path,headers={'Host':HOST})
                    response = conn.getresponse()
                    if response.status != status or (status == 200 and response.read()!=b'locked'):
                        raise RuntimeError('Unexpected response: '+path)
                    break
                except OSError:
                    if attempt == 19:
                        raise
                    time.sleep(.25)
                finally:
                    conn.close()
        print('PASS: locked preview, readiness, route isolation and five configuration guards.')
    finally:
        subprocess.run(['docker','rm','-f',cid],check=True)


if __name__ == '__main__':
    run()
