"""Loopback HTTPS rehearsal against a dedicated Neon demo DB, never a public server."""
import base64
import getpass
import os
from pathlib import Path
import runpy
import secrets
import socket
import subprocess
import sys
import time

from migrate import valid

smoke = runpy.run_path(str(Path(__file__).resolve().parents[1] / 'portfolio-smoke.py'))
docker = smoke['docker']
IMAGE = 'handwerkflow-portfolio:neon-85'


def main():
    if not sys.stdin.isatty() or os.getenv('DOCKER_HOST') or not docker(
            'context', 'inspect', '--format', '{{.Endpoints.docker.Host}}',
            capture=True).startswith('unix://'):
        sys.exit('Use a terminal with local Docker.')
    with socket.socket() as sock:
        sock.bind(('127.0.0.1', 18082))
    smoke['build'](IMAGE)
    host = input('Direct Neon hostname only: ').strip()
    if not valid(host):
        sys.exit('Expected direct Neon hostname only.')
    print('Target:',host,'handwerkflow_demo. Creates sample records and may purge expired visits.')
    if input('Type DEMO to proceed: ') != 'DEMO':
        sys.exit('Cancelled.')
    password = getpass.getpass('hwf_runtime password: ')
    if not password or any(c in password for c in '\r\n\0'):
        sys.exit('Invalid password input.')
    values = dict(HWF_LOCAL_SMOKE='1', DB_HOST=host, DB_USERNAME='hwf_runtime',
                  DB_SSLMODE='verify-full', APP_URL=smoke['BASE'], FRONTEND_URL=smoke['BASE'],
                  SANCTUM_STATEFUL_DOMAINS='127.0.0.1:18082', LOG_CHANNEL='null')
    boot = ('set -eu; IFS= read -r DB_PASSWORD; IFS= read -r APP_KEY; '
            'export DB_PASSWORD APP_KEY; exec /usr/local/bin/hwf-start neon-smoke')
    cid = docker('create','--pull=never','-i','--log-driver=none',
                 '-p','127.0.0.1:18082:8080',*smoke['env_args'](values),
                 '--entrypoint','/bin/bash',IMAGE,'-c',boot,env=values,capture=True)
    proc = None
    try:
        proc = subprocess.Popen(['docker','start','-ai',cid], stdin=subprocess.PIPE, text=True)
        proc.stdin.write(password+'\nbase64:'+base64.b64encode(secrets.token_bytes(32)).decode()+'\n')
        proc.stdin.close()
        for _ in range(45):
            if proc.poll() is not None:
                sys.exit('Startup stopped: '+str(proc.returncode))
            if docker('inspect','-f','{{.State.Running}}',cid,capture=True)=='true':
                break
            time.sleep(1)
        else:
            sys.exit('Container failed to start.')
        smoke['probe'](cid, all_roles=True)
        print('PASS: Neon runtime rehearsal.')
    finally:
        docker('rm','-fv',cid,capture=True)
        if proc is not None:
            proc.wait(timeout=15)


if __name__ == '__main__':
    main()
