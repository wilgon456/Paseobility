"""Orca CLI transport for authenticated hosts and existing workspaces."""
from concurrent.futures import ThreadPoolExecutor
import json
import os
import re
import shutil
import subprocess
import sys

import health
import orca_runs as runs

PLATFORMS = {'darwin': 'macos', 'win32': 'windows', 'linux': 'linux'}
ROUTE = {'status': ['environment'], 'host name': ['environment'],
         'worktree list': ['environment', 'limit']}
TERMINAL = {'terminal create': ['environment', 'worktree', 'command', 'title', 'keep-open'],
            'terminal show': ['environment', 'terminal'], 'terminal read': ['environment', 'terminal', 'limit', 'cursor'],
            'terminal send': ['environment', 'terminal', 'text', 'enter'], 'terminal close': ['environment', 'terminal']}


class Unavailable(ValueError):
    pass


class Pending(Exception):
    def __init__(self, result):
        self.result = result


class Orca:
    def __init__(self, cli):
        if os.name == 'nt' and os.path.splitext(shutil.which(cli) or cli)[1].lower() in ('.bat', '.cmd'):
            raise ValueError('Use a native Orca CLI executable on Windows; a batch launcher can reinterpret remote commands.')
        self.cli = cli
        self.env = {k: v for k, v in os.environ.items() if k not in
                    ('ORCA_ENVIRONMENT', 'ORCA_PAIRING_CODE', 'ORCA_REMOTE_PAIRING')}
        self.commands = {}
        schema = self.invoke('agent-context', [])
        for command in schema.get('commands', []):
            if isinstance(command.get('path'), list) and isinstance(command.get('flags'), list):
                self.commands[' '.join(command['path'])] = set(command['flags'])
        self.require({'agent-context': []})

    def require(self, required):
        for cmd, flags in required.items():
            missing = set(['json', *flags]) - self.commands.get(cmd, set())
            if missing:
                raise ValueError('Orca capability missing: '+cmd+' '+', '.join('--'+f for f in sorted(missing)))

    def invoke(self, cmd, args):
        try:
            p = subprocess.run([self.cli, *cmd.split(), *args, '--json'], env=self.env,
                               stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, encoding='utf-8', timeout=35)
        except subprocess.TimeoutExpired:
            raise ValueError('Orca '+cmd+' timed out; outcome unknown.') from None
        try:
            val = json.loads(p.stdout)
        except ValueError:
            raise ValueError('Orca '+cmd+' returned invalid JSON.') from None
        if p.returncode or not isinstance(val, dict) or val.get('ok') is False:
            code = val.get('error', {}).get('code', '') if isinstance(val, dict) else ''
            code = code if isinstance(code, str) and re.fullmatch('[a-z_]{1,80}', code) else 'unavailable'
            error = Unavailable if code in ('runtime_unavailable', 'runtime_timeout', 'remote_runtime_unavailable') else ValueError
            raise error('Orca '+cmd+' failed ('+code+').')
        if cmd == 'agent-context':
            return val
        result = val.get('result')
        if val.get('ok') is not True or not isinstance(result, dict):
            raise ValueError('Unsupported Orca '+cmd+' response.')
        return result

    def call(self, cmd, *args):
        self.require({cmd: [a[2:] for a in args if a.startswith('--')]})
        return self.invoke(cmd, args)

    def target(self, cmd, host, *args):
        return self.call(cmd, '--environment', host['environment'], *args)


def backend(via, config_given):
    if via == 'paseo' or (config_given and via is None):
        return None
    cli = os.environ.get('ORCA_CLI_COMMAND')
    if not cli and (sys.platform != 'linux' or os.environ.get('ORCA_TERMINAL_HANDLE')):
        cli = shutil.which('orca')
    if not cli:
        if via == 'orca':
            raise ValueError('Orca CLI unavailable; set ORCA_CLI_COMMAND.')
        return None
    api = Orca(cli)
    try:
        status = api.call('status', '--environment', 'local')
    except Unavailable:
        if via == 'orca' or os.environ.get('ORCA_AGENT_SESSION_ID'):
            raise
        return None
    reachable = status.get('runtime', {}).get('reachable')
    if not isinstance(reachable, bool):
        raise ValueError('Orca runtime reachability schema changed.')
    if not reachable:
        if via == 'orca' or os.environ.get('ORCA_AGENT_SESSION_ID'):
            raise ValueError('Local Orca runtime unreachable.')
        return None
    return api


def targets(rows):
    if not isinstance(rows, list):
        raise ValueError('Missing Orca host list.')
    hosts, seen = [], set()
    for row in rows:
        if not isinstance(row, dict):
            raise ValueError('Malformed Orca host.')
        kind, ident, name = (row.get(k) for k in ('kind', 'id', 'name'))
        if kind not in ('local', 'ssh', 'environment') or not all(isinstance(v, str) and v and
                not v.startswith('-') and not any(ord(c)<32 for c in v) for v in (ident, name)):
            raise ValueError('Unsupported Orca host identity.')
        if (kind == 'local' and ident != 'local') or (kind != 'local' and ident.casefold() == 'local'):
            raise ValueError('Invalid local Orca identity.')
        selector = row.get('selector')
        host_id = 'ssh:'+ident if kind == 'ssh' else 'local'
        allowed = (['--environment '+name, '--environment '+ident] if kind == 'environment' else ['--host '+host_id])
        if selector not in allowed:
            raise ValueError('Unsupported Orca host selector.')
        target = 'environment:'+ident if kind == 'environment' else host_id
        if target in seen:
            raise ValueError('Duplicate Orca target identity.')
        seen.add(target)
        aliases = [target, selector]
        if kind == 'local' and isinstance(row.get('machineName'), str):
            aliases.append(row['machineName'])
        hosts.append(dict(target=target, label=name, aliases=aliases, kind=kind, hostId=host_id,
                          environment=ident if kind == 'environment' else 'local',
                          rawPlatform=row.get('platform'), connected=row.get('connected')))
    return hosts


def select(hosts, name):
    exact = [h for h in hosts if h['target'] == name]
    if exact:
        return exact[0]
    matches = [h for h in hosts if name.strip().casefold() in
               [s.casefold() for s in [h['label'], *h['aliases']]]]
    if len(matches) != 1:
        raise ValueError('Select one exact Orca name or qualified target ID; name missing or ambiguous.')
    return matches[0]


def resolve(api, host, workspace=None):
    if host['kind'] == 'ssh' and host['connected'] is not True:
        raise ValueError('Saved SSH target is disconnected.')
    api.require(ROUTE)
    runtime = api.target('status', host).get('runtime', {})
    if runtime.get('reachable') is not True or not isinstance(runtime.get('runtimeId'), str) or not runtime['runtimeId']:
        raise ValueError('Cannot establish an authenticated Orca runtime identity.')
    if host['kind'] == 'environment':
        pairings = api.call('environment list').get('environments')
        if not isinstance(pairings, list) or not all(isinstance(p, dict) for p in pairings):
            raise ValueError('Unsupported Orca pairing inventory.')
        pinned = [p.get('runtimeId') for p in pairings if p.get('id') == host['environment']]
        if pinned != [runtime['runtimeId']]:
            raise ValueError('Live Orca runtime identity differs from the saved pairing.')
    raw = host['rawPlatform']
    aliases = list(host['aliases'])
    if host['kind'] != 'ssh':
        identity = api.target('host name', host)
        if not isinstance(identity.get('machineName'), str) or not identity['machineName'] or (raw and raw != identity.get('platform')):
            raise ValueError('Orca runtime machine identity changed.')
        aliases.append(identity['machineName'])
        raw = identity.get('platform')
    if raw not in PLATFORMS:
        raise ValueError('Unknown target platform.')
    listing = api.target('worktree list', host, '--limit', '1000')
    rows = listing.get('worktrees')
    if not isinstance(rows, list):
        raise ValueError('Unsupported Orca workspace list.')
    matches = [w['id'] for w in rows if w.get('hostId') == host['hostId'] and w.get('isArchived') is False
               and isinstance(w.get('id'), str) and w['id'] and (workspace is None or w['id'] == workspace)]
    if not matches:
        raise ValueError('No matching existing workspace on this exact host in the returned page.')
    return dict(host, runtimeId=runtime['runtimeId'], version=runtime.get('appVersion'), workspace=matches[0],
                aliases=aliases, platform=PLATFORMS[raw], rawPlatform=raw)


def alternative(host, config, load_hosts):
    if not config.is_file():
        return ''
    try:
        names = {host['label'].casefold(), *(n.casefold() for n in host['aliases'])}
        for h in load_hosts(config):
            if names.intersection(s.casefold() for s in [h['label'], *h.get('aliases', [])]):
                return ' A matching Paseo registry entry exists; select --via paseo to use it.'
    except (ValueError, OSError):
        pass
    return ''


def binding(store, record):
    try:
        bound = store.read(record['runId'], 'binding')
    except FileNotFoundError:
        raise ValueError('Terminal creation or identity unconfirmed; script withheld. Inspect the recorded run.') from None
    if not isinstance(bound, dict) or set(bound) != {'handle', 'incarnationId'}:
        raise ValueError('Invalid Orca terminal binding.')
    return dict(record, **bound)


def inventory(api, store, host):
    terminals, ended, protected, report = [], [], [], []
    for record in store.runs():
        if record.get('target') != host['target'] or record.get('runtimeId') != host['runtimeId']:
            continue
        rid = record['runId']
        if store.path(rid, 'closed').exists():
            ended.append(rid)
            continue
        try:
            run = binding(store, record)
            runs.owned(api, run)
            res = runs.result_from(runs.terminal_output(api, run), run)
            if res['status'] == 'completed' and not run['keepTerminal']:
                terminals.append(dict(id='terminal:'+rid, kind='terminal', tier='AUTO', runId=rid,
                                      reason='Owned terminal with complete output'))
                ended.append(rid)
            else:
                protected.append(rid)
            state = res['status']
        except (OSError, ValueError):
            protected.append(rid)
            state = 'unknown'
        report.append(dict(name='cat-multi-'+rid, status=state))
    # No machine-wide agent inventory. Keep every Orca/SSH process tree protected.
    return dict(daemonPid=0, processCleanupSafe=False, warning='Agent idle state unverified; process termination deferred.',
                terminals=terminals, terminalReport=report, endedRuns=ended, protectedRuns=protected)


def operate(api, args, config, load_hosts, guard):
    store = runs.Store(config.parent / 'orca-runs')
    if args.action == 'runs':
        return store.runs()
    if args.action not in ('hosts', 'status', 'health', 'cleanup', 'exec', 'capture', 'close'):
        raise ValueError('This operation uses the Paseo backend; select --via paseo.')
    hosts = targets(api.call('host list').get('hosts'))
    if args.action == 'hosts':
        return [dict(label=h['label'], target=h['target'], kind=h['kind'], connected=h['connected'],
                     platform=PLATFORMS.get(h['rawPlatform'], 'unknown')) for h in hosts]
    if args.action in ('capture', 'close'):
        rec = binding(store, store.read(args.run_id, 'json'))
        if rec['runId'] != args.run_id:
            raise ValueError('Recorded run identity differs.')
        if not (store.path(args.run_id, 'closed').exists() and store.path(args.run_id, 'receipt').exists()):
            target = resolve(api, select(hosts, rec['target']), rec['workspace'])
            if any(rec[k] != target[k] for k in ('runtimeId', 'hostId', 'environment', 'platform')):
                raise ValueError('Recorded target identity differs.')
        result = runs.capture(api, store, rec, explicit_close=args.action=='close', interrupt=getattr(args, 'interrupt', False))
        return diagnostic_result(rec, result) if args.action == 'capture' else result

    def one(h):
        try:
            host = resolve(api, h, getattr(args, 'workspace', None))
        except ValueError as e:
            raise ValueError(str(e)+alternative(h, config, load_hosts)) from None
        if args.action == 'status':
            info = {k: host[k] for k in ('label', 'target', 'kind', 'platform', 'version')}
            info['reachable'] = True
            if h['kind'] == 'environment':
                api.require({'environment status': ['environment']})
                try:
                    managed = api.target('environment status', h)
                    info['managedStatusAvailable'] = bool(managed)
                    for key in ('version', 'activeVersion', 'terminalCount', 'pendingCount'):
                        if isinstance(managed.get(key), (str, int)):
                            info[key] = managed[key]
                except ValueError as e:
                    info['managedStatusWarning'] = str(e)
            return info
        api.require(TERMINAL)
        if host['platform'] == 'windows' and host['kind'] != 'ssh':
            api.require({'terminal create': ['shell']})

        def rpc(req):
            if req['action'] == 'inventory':
                return inventory(api, store, host)
            if req['action'] == 'cleanup-terminal':
                rec = binding(store, store.read(req['runId'], 'json'))
                if rec['target'] != host['target'] or rec['runtimeId'] != host['runtimeId'] or rec['keepTerminal']:
                    raise ValueError('Cleanup ownership or retention changed.')
                res = runs.capture(api, store, rec, explicit_close=True)
                return dict(id='terminal:'+rec['runId'], status=res['terminalState'])
            if req['action'] != 'exec':
                raise ValueError('Unsupported Orca request.')
            guard(host, 'exec', req['script'])
            result = runs.execute(api, store, host, req['script'], req['wait'], req.get('keepTerminal', False), guard, args.action)
            if args.action in ('health', 'cleanup') and result['status'] == 'running':
                raise Pending(result)
            return result

        if args.action == 'exec':
            shell = 'powershell' if host['platform'] == 'windows' else 'bash'
            if args.shell and args.shell != shell:
                raise ValueError('Selected shell differs from the verified Orca target platform.')
            script = args.command if args.command is not None else args.file.read_text(encoding='utf-8')
            return rpc(dict(action='exec', script=script, wait=args.wait, keepTerminal=args.keep_terminal))
        base = dict(host=host)
        try:
            if args.action == 'health':
                return health.report(rpc, base)
            picks = [p for group in args.pick for p in group.split(',') if p]
            return health.cleanup(rpc, base, args.apply, args.port, picks)
        except Pending as pending:
            return pending.result

    if args.action in ('status', 'health') and args.host.casefold() == 'all':
        def attempt(h):
            try:
                return dict(ok=True, result=one(h))
            except (ValueError, OSError) as e:
                return dict(ok=False, host=h['label'], target=h['target'], error=str(e))
        with ThreadPoolExecutor(max_workers=8) as pool:
            reports = list(pool.map(attempt, hosts))
        if args.action == 'status':
            return reports
        rendered = '\n\n'.join(health_table(r['result']) if r['ok'] else health.table([r]) for r in reports)
        return dict(reports=reports, table=rendered) if args.format == 'json' else rendered
    result = one(select(hosts, args.host))
    if args.action in ('health', 'cleanup'):
        return dict(result, table=health_table(result)) if args.format == 'json' else health_table(result)
    return result


def health_table(result):
    if result.get('status') == 'running':
        return 'Diagnostic still running. Capture ' + result['runId'] + ' before retrying.'
    return health.table(result)


def replay_closed(config, rid):
    store = runs.Store(config.parent / 'orca-runs')
    if store.path(rid, 'closed').exists() and store.path(rid, 'receipt').exists():
        record = binding(store, store.read(rid, 'json'))
        if record.get('runId') != rid:
            raise ValueError('Recorded run identity differs.')
        return diagnostic_result(record, runs.capture(None, store, record))
    return None


def diagnostic_result(record, result):
    if record.get('purpose') in ('health', 'cleanup') and result.get('exitCode') == 0:
        # Interpret a completed diagnostic receipt only. Capture never resumes an apply.
        tokens = re.findall(r'^PASEO_HEALTH_([0-9a-f]{32})_BEGIN\r?$', result['output'], re.M)
        if len(tokens) != 1:
            raise ValueError('Missing or ambiguous diagnostic output in the receipt.')
        return dict(result, diagnostic=health.decode_output(result['output'], tokens[0]))
    return result
