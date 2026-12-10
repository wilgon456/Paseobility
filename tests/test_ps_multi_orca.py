"""Synthetic Orca command/response fixtures. No live runtime or host registry."""
from pathlib import Path
import sys
import tempfile
import unittest
from types import SimpleNamespace
from unittest.mock import Mock, patch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT/'skills/cat-multi/scripts'))
import orca_backend as ob
import orca_runs as runs

ROWS = [
    dict(kind='local', id='local', name='this machine', selector='--host local', platform='darwin', machineName='example-a'),
    dict(kind='ssh', id='target-1', name='Build', selector='--host ssh:target-1', platform='linux', connected=True),
    dict(kind='environment', id='pair-2', name='Server', selector='--environment Server'),
]
COMMANDS = dict(ob.ROUTE, **ob.TERMINAL, **{'agent-context': [], 'host list': [], 'environment list': [],
                                             'environment status': ['environment']})
SCHEMA = {'commands': [{'path': k.split(), 'flags': ['json', *v]} for k, v in COMMANDS.items()]}


class Fixture(ob.Orca):
    def __init__(self, root):
        self.events = []
        self.code = 0
        self.complete = True
        self.truncated = False
        self.host_changed = False
        self.released = False
        self.guard_platform = 'Darwin'
        self.rows = [r.copy() for r in ROWS]
        self.store = runs.Store(root)
        self.runtime_id = 'authenticated-runtime'
        self.pinned_id = self.runtime_id
        self.workspaces = [dict(id='local-workspace', hostId='local', isArchived=False),
                           dict(id='ssh-workspace', hostId='ssh:target-1', isArchived=False)]
        super().__init__('fixture')

    def invoke(self, cmd, args):
        self.events.append((cmd, args))
        if cmd == 'agent-context':
            return SCHEMA
        if cmd == 'host list':
            return {'hosts': self.rows}
        if cmd == 'environment list':
            return {'environments': [dict(id='pair-2', runtimeId=self.pinned_id)]}
        if cmd == 'status':
            return {'runtime': dict(reachable=True, runtimeId=self.runtime_id)}
        if cmd == 'host name':
            return {'machineName': 'example-a', 'platform': 'darwin'}
        if cmd == 'worktree list':
            return {'worktrees': self.workspaces}
        if cmd == 'environment status':
            raise ValueError('Orca environment status failed (unmanaged).')
        if cmd == 'terminal create':
            self.rid = args[args.index('--title')+1][len('cat-multi-'):]
            self.terminal = dict(handle='fixture-handle', incarnationId='instance-3', worktreeId='local-workspace',
                                 executionHostId='local', hostPlatform='darwin')
            return dict(terminal=self.terminal)
        if cmd == 'terminal show':
            return dict(terminal=dict(self.terminal, executionHostId='different') if self.host_changed else self.terminal)
        if cmd == 'terminal send':
            self.released = True
            return {'send': {'handle': self.terminal['handle'], 'accepted': True}}
        if cmd == 'terminal read':
            tag = 'PS_MULTI_'+self.rid
            lines = [tag+'_ID '+self.guard_platform+' node.example']
            if self.released:
                lines += [tag+'_BEGIN', 'command output']
                if self.complete:
                    lines.append(tag+'_EXIT='+str(self.code))
            return {'terminal': dict(handle='fixture-handle', source='stream', tail=lines,
                                     truncated=self.truncated, limited=False)}
        if cmd == 'terminal close':
            assert self.store.read(self.rid, 'receipt')['result']['output'] == 'command output'
            return {'close': dict(handle='fixture-handle', ptyKilled=True)}
        raise AssertionError(cmd)


class OrcaTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.config = Path(self.tmp.name)/'missing-registry'
        self.api = Fixture(self.config.parent/'orca-runs')
        self.guard = Mock()
        self.registry = Mock(side_effect=AssertionError('Unexpected registry read'))
        self.args = dict(host='Server', action='exec', command='hostname', file=None, wait=0,
                         shell=None, keep_terminal=False, workspace=None)

    def op(self, **args):
        return ob.operate(self.api, SimpleNamespace(**dict(self.args, **args)), self.config, self.registry, self.guard)

    def events(self, cmd):
        return [args for name, args in self.api.events if name == cmd]

    def test_three_target_kinds_and_exact_routes(self):
        hosts = ob.targets(ROWS)
        self.assertEqual(ob.select(hosts, 'eXaMpLe-a')['kind'], 'local')
        self.assertEqual(ob.select(hosts, 'server')['environment'], 'pair-2')
        ssh = ob.resolve(self.api, ob.select(hosts, '--host ssh:target-1'))
        self.assertEqual((ssh['environment'], ssh['workspace']), ('local', 'ssh-workspace'))
        self.assertEqual(ob.select(hosts, 'environment:pair-2')['kind'], 'environment')
        with self.assertRaises(ValueError):
            ob.targets([dict(ROWS[1], selector='--host local')])
        with self.assertRaises(ValueError):
            ob.select(ob.targets([ROWS[0], ROWS[1], dict(ROWS[2], name='Build', selector='--environment Build')]), 'Build')

    def test_disconnected_or_workspace_mismatch_never_executes_locally(self):
        self.api.rows[1]['connected'] = False
        result = self.op(action='status', host='all')
        self.assertEqual([r['ok'] for r in result], [True, False, True])
        self.api.rows[1]['connected'] = True
        with self.assertRaisesRegex(ValueError, 'exact host'):
            self.op(host='Build', workspace='local-workspace')
        self.assertFalse(self.events('terminal create'))

    def test_fallback_is_only_reported(self):
        self.api.rows[1]['connected'] = False
        self.config.touch()
        self.registry.side_effect = None
        self.registry.return_value = [{'label': 'example', 'aliases': ['Build']}]
        with self.assertRaisesRegex(ValueError, 'select --via paseo'):
            self.op(host='Build')
        self.assertFalse(self.events('terminal create'))

    def test_schema_and_paired_identity_fail_before_create(self):
        self.api.commands['terminal close'].remove('terminal')
        with self.assertRaisesRegex(ValueError, 'capability missing'):
            self.op()
        self.api.commands['terminal close'].add('terminal')
        self.api.pinned_id = 'unexpected-runtime'
        with self.assertRaisesRegex(ValueError, 'saved pairing'):
            self.op()
        self.assertFalse(self.events('terminal create'))

    def test_hostname_guard_and_scoped_receipt_then_close_then_replay(self):
        first = self.op()
        self.assertEqual((first['output'], first['exitCode'], first['terminalState']), ('command output', 0, 'closed'))
        self.assertIn('node.example', self.guard.call_args.args[0]['aliases'])
        self.assertTrue(all(args[:2] == ('--environment', 'pair-2') for name,args in self.api.events if name.startswith('terminal ')))
        self.assertEqual(ob.replay_closed(self.config, first['runId']), first)
        replay = self.op(action='capture', run_id=first['runId'])
        self.assertEqual(first, replay)
        self.assertEqual(len(self.events('terminal close')), 1)

    def test_wrong_terminal_or_os_never_releases(self):
        self.api.host_changed = True
        with self.assertRaisesRegex(ValueError, 'identity'):
            self.op()
        self.api.host_changed = False
        self.api.guard_platform = 'Linux'
        with self.assertRaisesRegex(ValueError, 'OS identity'):
            self.op()
        self.assertFalse(self.events('terminal send'))

    def test_running_capture_and_failed_run_cleanup_receipt(self):
        self.api.complete = False
        pending = self.op()
        self.assertEqual(pending['status'], 'running')
        self.assertFalse(self.events('terminal close'))
        self.api.complete = True
        self.api.code = 7
        failed = self.op(action='capture', run_id=pending['runId'])
        self.assertEqual(failed['exitCode'], 7)
        self.assertFalse(self.events('terminal close'))
        closed = self.op(action='close', run_id=pending['runId'])
        self.assertEqual((closed['terminalState'], closed['exitCode']), ('closed', 7))

    def test_missing_early_output_or_saved_bytes_keeps_terminal(self):
        self.api.truncated = True
        with self.assertRaisesRegex(ValueError, 'Incomplete'):
            self.op()
        self.assertFalse(self.events('terminal close'))
        self.api.truncated = False
        publish = runs.Store.publish

        def fail_receipt(store, rid, suffix, value):
            if suffix == 'receipt':
                raise OSError('disk full')
            return publish(store, rid, suffix, value)
        with patch.object(runs.Store, 'publish', fail_receipt), self.assertRaisesRegex(ValueError, 'disk full'):
            self.op()
        self.assertFalse(self.events('terminal close'))

    def test_missing_schema_command_and_linux_cli_selection(self):
        self.api.commands.pop('host list')
        with self.assertRaisesRegex(ValueError, 'host list'):
            self.op()
        with patch.dict(ob.os.environ, {}, clear=True), patch.object(sys, 'platform', 'linux'), patch.object(ob.shutil, 'which') as which:
            self.assertIsNone(ob.backend(None, False))
            which.assert_not_called()
        with patch.object(ob, 'Orca') as cli:
            self.assertIsNone(ob.backend('paseo', False))
            self.assertIsNone(ob.backend(None, True))
            cli.assert_not_called()

    def test_keep_and_incomplete_agent_state_block_cleanup(self):
        result = self.op(keep_terminal=True)
        self.assertEqual(result['exitCode'], 0)
        host = ob.resolve(self.api, ob.select(ob.targets(ROWS), 'Server'))
        inv = ob.inventory(self.api, self.api.store, host)
        self.assertEqual(inv['processCleanupSafe'], False)
        self.assertEqual(inv['terminals'], [])
        self.assertIn(result['runId'], inv['protectedRuns'])
        self.assertFalse(self.events('terminal close'))

    def test_health_timeout_returns_a_run_id_and_no_apply(self):
        with patch.object(runs, 'execute', return_value=dict(status='running', runId='fixture-run')):
            result = self.op(action='cleanup', apply=True, port=None, pick=[], format='json')
        self.assertEqual(result['status'], 'running')
        self.assertIn('fixture-run', result['table'])
        self.assertFalse(self.events('terminal close'))

    def test_paged_output_requires_progress_and_complete_framing(self):
        run = dict(runId='id', host='fake', handle='handle')
        tag = 'PS_MULTI_id'
        def page(lines, limited, cursor):
            return {'terminal': dict(handle='handle', source='stream', limited=limited,
                                     truncated=False, nextCursor=cursor, tail=lines)}
        api = Mock()
        api.target.side_effect = [page([tag+'_BEGIN', '1'], True, '2'), page(['2', tag+'_EXIT=0'], False, '4')]
        result = runs.result_from(runs.terminal_output(api, run), run)
        self.assertEqual(result['output'], '1\n2')
        with self.assertRaisesRegex(ValueError, 'ambiguous'):
            runs.result_from([tag+'_BEGIN', tag+'_EXIT=0', 'later output'], run)
        api.target.side_effect = [page([tag+'_BEGIN'], True, '0')]
        with self.assertRaisesRegex(ValueError, 'page'):
            runs.terminal_output(api, run)

    def test_windows_receipt_wrapper_checks_os_before_release(self):
        import os
        import subprocess
        if os.name != 'nt':
            self.skipTest('Native Windows PowerShell')
        run = dict(runId='example-run', platform='windows', handle='handle', host='example')
        cmd = runs.wrapper(run, "Write-Output 'fixture executed'; exit 7", 'allow')
        args = ['powershell.exe', '-NoProfile', '-Command', cmd]
        p = subprocess.run(args, input='allow\n\n', text=True, capture_output=True, timeout=30)
        result = runs.result_from(p.stdout.splitlines(), run)
        self.assertEqual((result['status'], result['exitCode']), ('completed', 7), p.stdout)
        self.assertIn('fixture executed', result['output'])
        refused = subprocess.run(args, input='deny\n', text=True, capture_output=True, timeout=30)
        self.assertNotIn('fixture executed', refused.stdout)

    def test_deferred_diagnostic_replay_preserves_receipt(self):
        import base64
        import gzip
        token = 'a' * 32
        payload = base64.b64encode(gzip.compress(b'{"version":1}')).decode()
        receipt = dict(exitCode=0, output=f'PASEO_HEALTH_{token}_BEGIN\n{payload}\nPASEO_HEALTH_{token}_END')
        result = ob.diagnostic_result({'purpose': 'health'}, receipt)
        self.assertEqual(result['diagnostic'], {'version': 1})
        self.assertEqual(result['output'], receipt['output'])
        with self.assertRaisesRegex(ValueError, 'ambiguous'):
            ob.diagnostic_result({'purpose': 'health'}, dict(receipt, output='other output'))

    def test_guard_uses_observed_hostname_before_command_release(self):
        def guard(host, action, script):
            if 'node.example' in host['aliases']:
                raise ValueError('Protected bot host')
        self.guard.side_effect = guard
        with self.assertRaisesRegex(ValueError, 'Protected bot'):
            self.op()
        self.assertFalse(self.api.released)
