"""One-shot HandwerkFlow demo migration using the locally tested image."""
import argparse
import getpass
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import sys

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
IMAGE = 'handwerkflow-portfolio:local-84'


def valid(host):
    return bool(re.fullmatch(r'ep-[a-z0-9-]+(?:\.[a-z0-9-]+)+\.neon\.tech', host)
                and '-pooler.' not in host)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('mode', choices=['check', 'apply'])
    mode = parser.parse_args().mode
    if not sys.stdin.isatty() or os.environ.get('DOCKER_HOST'):
        sys.exit('Use an interactive terminal and local Docker.')
    context = subprocess.check_output(['docker','context','inspect','--format','{{.Endpoints.docker.Host}}'], text=True)
    if not context.startswith('unix://'):
        sys.exit('Use local Docker.')
    files = sorted((ROOT/'apps/api/database/migrations').glob('*.php'))
    manifest = {f.name: hashlib.sha256(f.read_bytes()).hexdigest() for f in files}
    if len(files) != 21:
        sys.exit('Unexpected migration count.')
    command = ['docker','run','--rm','--pull=never','-i','--log-driver=none',
               '-e','PGSSLROOTCERT=/etc/ssl/certs/ca-certificates.crt',
               '-e','PGCONNECT_TIMEOUT=12','-e','LOG_CHANNEL=null',
               '--entrypoint','php',IMAGE,'-d','display_errors=0','-d','log_errors=0']
    src = (HERE/'migrate.php').read_text()
    subprocess.run(command+['-l'], input=src, text=True, check=True)
    host = input('Direct Neon hostname only: ').strip()
    if not valid(host):
        sys.exit('Expected direct Neon host. No scheme, port, pooler or connection string.')
    if mode == 'apply':
        print('Target:',host,'/ handwerkflow_demo as hwf_migrator')
        if input('Type MIGRATE handwerkflow_demo to create the tables: ') != 'MIGRATE handwerkflow_demo':
            sys.exit('Cancelled.')
    password = getpass.getpass('hwf_migrator password: ')
    if not password:
        sys.exit('Missing password.')
    payload = json.dumps([host,password,mode,manifest])
    result = subprocess.run(command+['-r',src.removeprefix('<?php')],input=payload,text=True)
    sys.exit(result.returncode)


if __name__ == '__main__':
    main()
