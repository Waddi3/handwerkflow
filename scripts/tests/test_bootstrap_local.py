"""Offline regression tests for fresh-checkout setup and data safety."""

import base64
import importlib.util
import json
import socket
from pathlib import Path
import shutil
import tempfile
import unittest
from unittest.mock import patch


SCRIPT = Path(__file__).resolve().parents[1] / 'bootstrap-local.py'
SPEC = importlib.util.spec_from_file_location('bootstrap_local', SCRIPT)
setup = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(setup)


class BootstrapTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        for name in ('infrastructure/docker', 'apps/api', 'apps/web'):
            (self.root / name).mkdir(parents=True)
            shutil.copyfile(setup.ROOT / name / '.env.example', self.root / name / '.env.example')

    def parse(self, text):
        return dict(line.split('=', 1) for line in text.splitlines() if line and not line.startswith('#'))

    def test_generated_environment_is_isolated(self):
        files, passwords = setup.build_environments(self.root, 'hwf-smoke', 55432)
        docker = self.parse(files['infrastructure/docker/.env'])
        dev = self.parse(files['apps/api/.env'])
        test = self.parse(files['apps/api/.env.testing'])
        self.assertEqual(docker['COMPOSE_PROJECT_NAME'], 'hwf-smoke')
        self.assertEqual(docker['POSTGRES_PORT'], '55432')
        self.assertEqual(dev['DB_PORT'], test['DB_PORT'])
        self.assertEqual(dev['DB_PORT'], '55432')
        self.assertEqual(dev['DB_PASSWORD'], docker['POSTGRES_PASSWORD'])
        self.assertEqual(test['DB_PASSWORD'], docker['POSTGRES_TEST_PASSWORD'])
        self.assertEqual(passwords, (dev['DB_PASSWORD'], test['DB_PASSWORD']))
        self.assertNotEqual(dev['DB_PASSWORD'], test['DB_PASSWORD'])
        self.assertEqual(dev['DB_DATABASE'], 'handwerkflow')
        self.assertEqual(test['DB_DATABASE'], 'handwerkflow_test')
        self.assertEqual(test['DB_USERNAME'], 'handwerkflow_test')
        self.assertEqual(test['APP_ENV'], 'testing')
        self.assertEqual(test['DB_URL'], '')
        self.assertEqual(test['MAIL_MAILER'], 'array')
        self.assertEqual(dev['MAIL_MAILER'], 'log')
        self.assertEqual(dev['GOOGLE_CLIENT_SECRET'], '')
        self.assertEqual(test['GOOGLE_CLIENT_SECRET'], '')
        self.assertNotEqual(dev['APP_KEY'], test['APP_KEY'])
        self.assertEqual(len(base64.b64decode(dev['APP_KEY'].split(':')[1])), 32)

    def test_existing_environment_refuses_before_running_commands(self):
        path = self.root / 'apps/api/.env'
        path.write_text('MAIL_PASSWORD=existing-secret\n')
        with patch.object(setup, 'run') as run:
            with self.assertRaisesRegex(setup.SetupError, 'Fresh checkout required'):
                setup.bootstrap(self.root, 'handwerkflow', 5432)
            run.assert_not_called()
        self.assertEqual(path.read_text(), 'MAIL_PASSWORD=existing-secret\n')

    def test_existing_testing_or_local_override_refuses(self):
        for name in ('apps/api/.env.testing', 'apps/web/.env.local', 'infrastructure/docker/compose.override.yaml'):
            path = self.root / name
            path.touch()
            with self.assertRaises(setup.SetupError):
                setup.check_fresh(self.root)
            path.unlink()

    def test_existing_volume_refuses_before_any_mutation(self):
        with patch.object(setup, 'run', return_value='handwerkflow_postgres_data\n') as run:
            with self.assertRaisesRegex(setup.SetupError, 'Existing database volume'):
                setup.check_project_available('handwerkflow', 5432)
            self.assertEqual(run.call_count, 1)

    def test_existing_project_container_refuses(self):
        with patch.object(setup, 'run', side_effect=['', 'existing-container\n']):
            with self.assertRaisesRegex(setup.SetupError, 'Existing Docker project'):
                setup.check_project_available('handwerkflow', 5432)

    def test_occupied_port_refuses(self):
        with socket.socket() as sock:
            sock.bind(('127.0.0.1', 0))
            port = sock.getsockname()[1]
            with patch.object(setup, 'run', return_value=''):
                with self.assertRaisesRegex(setup.SetupError, 'unavailable'):
                    setup.check_project_available('hwf-smoke', port)

    def test_database_passwords_passed_via_stdin_not_arguments(self):
        with patch.object(setup, 'run') as run:
            setup.verify_database(55432, ('dev-secret', 'test-secret'), self.root)
        self.assertNotIn('dev-secret', str(run.call_args.args))
        self.assertNotIn('test-secret', str(run.call_args.args))
        data = json.loads(run.call_args.kwargs['input_text'])
        self.assertEqual(data['port'], 55432)
        self.assertEqual(data['accounts'][1]['name'], 'handwerkflow_test')
        self.assertEqual(data['accounts'][1]['password'], 'test-secret')

    def test_inherited_overrides_refuse_without_echoing_secret(self):
        with self.assertRaises(setup.SetupError) as error:
            setup.check_overrides({'DB_PASSWORD': 'secret-value', 'APP_ENV': 'production'})
        self.assertNotIn('secret-value', str(error.exception))
        self.assertIn('DB_PASSWORD', str(error.exception))
        setup.check_overrides({'COMPOSER_HOME': '/tmp/composer', 'PATH': '/usr/bin'})

    def test_desktop_session_manager_is_allowed(self):
        setup.check_overrides({'SESSION_MANAGER': 'desktop-session'})

        with self.assertRaises(setup.SetupError) as error:
            setup.check_overrides({
                'SESSION_MANAGER': 'desktop-session',
                'SESSION_DRIVER': 'database',
            })

        self.assertIn('SESSION_DRIVER', str(error.exception))
        self.assertNotIn('SESSION_MANAGER', str(error.exception))

    def test_environment_files_are_private_and_not_overwritten(self):
        files, _ = setup.build_environments(self.root, 'hwf-smoke', 55432)
        setup.write_environments(self.root, files)
        for name, content in files.items():
            path = self.root / name
            self.assertEqual(path.read_text(), content)
            self.assertEqual(path.stat().st_mode & 0o077, 0)
        with self.assertRaises(setup.SetupError):
            setup.write_environments(self.root, files)
        self.assertEqual((self.root / 'apps/api/.env').read_text(), files['apps/api/.env'])

    def test_partial_write_rolls_back_only_new_files(self):
        path = self.root / 'apps/api/.env'
        path.write_text('preserve me')
        files, _ = setup.build_environments(self.root, 'hwf-smoke', 55432)
        with self.assertRaises(setup.SetupError):
            setup.write_environments(self.root, files)
        self.assertEqual(path.read_text(), 'preserve me')
        self.assertFalse((self.root / 'infrastructure/docker/.env').exists())

    def test_invalid_options(self):
        for project, port in (('../other', 5432), ('Uppercase', 5432), ('ok', 0), ('ok', 65536)):
            with self.assertRaises(setup.SetupError):
                setup.validate_options(project, port)

    def test_database_verification_failure_prevents_migrations(self):
        with patch.object(setup, 'check_tools'), patch.object(setup, 'check_project_available'), \
             patch.object(setup, 'check_overrides'), patch.object(setup, 'run') as run, \
             patch.object(setup, 'verify_database', side_effect=setup.SetupError('unsafe')):
            with self.assertRaises(setup.SetupError):
                setup.bootstrap(self.root, 'hwf-smoke', 55432)
        self.assertEqual(run.call_count, 2)
        self.assertTrue((self.root / 'apps/api/.env').exists())

    def test_successful_setup_uses_only_non_destructive_migrations(self):
        with patch.object(setup, 'check_tools'), patch.object(setup, 'check_project_available'), \
             patch.object(setup, 'check_overrides'), patch.object(setup, 'run') as run, \
             patch.object(setup, 'verify_database') as verify:
            setup.bootstrap(self.root, 'hwf-smoke', 55432)
        verify.assert_called_once()
        commands = [call.args[0] for call in run.call_args_list]
        self.assertIn(['php', 'artisan', 'migrate', '--no-interaction'], commands)
        self.assertIn(['php', 'artisan', 'migrate', '--env=testing', '--no-interaction'], commands)
        self.assertIn(['npm', 'ci'], commands)
        self.assertFalse(any('migrate:fresh' in command or 'down' in command or 'db:seed' in command for command in commands))


if __name__ == '__main__':
    unittest.main()
