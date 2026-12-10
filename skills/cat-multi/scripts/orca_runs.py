"""Controller-local run ownership, terminal framing and verified result receipts."""
import base64
import gzip
import json
import os
from pathlib import Path
import re
import shlex
import stat
import time
import uuid


def private(path, directory=False):
    info = path.lstat()
    mode = info.st_mode
    if not (stat.S_ISDIR(mode) if directory else stat.S_ISREG(mode)) or (os.name != 'nt' and (mode & 0o077 or info.st_uid != os.getuid())):
        raise ValueError('Unsafe Orca run storage.')


class Store:
    def __init__(self, root):
        self.root = Path(root)

    def path(self, run_id, suffix):
        if str(uuid.UUID(run_id)) != run_id:
            raise ValueError('Invalid run ID.')
        return self.root / ('results' if suffix == 'receipt' else '') / (run_id + '.' + suffix)

    def read(self, run_id, suffix):
        p = self.path(run_id, suffix)
        private(self.root, True)
        private(p.parent, True)
        private(p)
        return json.loads(p.read_text(encoding='utf-8'))

    def publish(self, run_id, suffix, value):
        """Exclusive atomic publication and read-back before a remote side effect."""
        dest = self.path(run_id, suffix)
        self.root.mkdir(mode=0o700, parents=True, exist_ok=True)
        private(self.root, True)
        dest.parent.mkdir(mode=0o700, exist_ok=True)
        private(dest.parent, True)
        tmp = dest.with_name(uuid.uuid4().hex + '.tmp')
        with os.fdopen(os.open(tmp, os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600), 'w', encoding='utf-8') as f:
            try:
                json.dump(value, f, ensure_ascii=False)
                f.flush()
                os.fsync(f.fileno())
            except BaseException:
                f.close()
                tmp.unlink()
                raise
        try:
            try:
                os.link(tmp, dest)
                created = True
            except FileExistsError:
                created = False
            if os.name != 'nt':
                for directory in {dest.parent, self.root}:
                    fd = os.open(directory, os.O_RDONLY)
                    try:
                        os.fsync(fd)
                    finally:
                        os.close(fd)
            if self.read(run_id, suffix) != value:
                raise ValueError('Conflicting Orca run record; terminal retained.')
            return created
        finally:
            tmp.unlink()

    def runs(self):
        if not self.root.exists():
            return []
        private(self.root, True)
        return [self.read(p.stem, 'json') for p in sorted(self.root.glob('*.json'))]


def wrapper(run, script, gate):
    rid = run['runId']
    identity, begin, end = ['PS_MULTI_' + rid + s for s in ('_ID ', '_BEGIN', '_EXIT=')]
    if run['platform'] == 'windows':
        # Keep the child command line short even for the compressed health payload.
        packed = base64.b64encode(gzip.compress(("$ErrorActionPreference='Stop'\n" + script).encode())).decode()
        loader = ("$b=[Convert]::FromBase64String($env:PS_MULTI_SCRIPT); Remove-Item Env:PS_MULTI_SCRIPT;"
                  "$z=New-Object IO.Compression.GZipStream((New-Object IO.MemoryStream(,$b)),"
                  "[IO.Compression.CompressionMode]::Decompress);"
                  "$s=(New-Object IO.StreamReader($z)).ReadToEnd(); & ([scriptblock]::Create($s))")
        encoded = base64.b64encode(loader.encode('utf-16le')).decode()
        cmd = ("& { Write-Output ('" + identity + "'+[Environment]::OSVersion.Platform+' '+[Environment]::MachineName);"
               "if ((Read-Host) -ceq '" + gate + "') { Write-Output '" + begin + "';"
               "$env:PS_MULTI_SCRIPT='" + packed + "'; $env:PASEO_MULTI_SESSION='" + rid + "';"
               "& powershell.exe -NoProfile -EncodedCommand " + encoded + "; $rc=$LASTEXITCODE;"
               "Remove-Item Env:PS_MULTI_SCRIPT; Write-Output ('" + end + "'+$rc); Read-Host | Out-Null } }")
        if len(cmd) > 28000:
            raise ValueError('PowerShell script exceeds the command-line budget; stage a shorter script.')
        return cmd
    encoded = base64.b64encode(script.encode()).decode()
    decode = '-D' if run['platform'] == 'macos' else '-d'
    body = (f"printf '{identity}%s %s\\n' \"$(uname -s)\" \"$(hostname)\"; "
            f"IFS= read -r gate && [[ $gate == {gate} ]] || exit 1; "
            f"export PASEO_MULTI_SESSION={rid}; echo {begin}; "
            f"bash -c \"$(printf %s {shlex.quote(encoded)} | base64 {decode})\"; rc=$?; "
            f"printf '\\n{end}%s\\n' \"$rc\"; IFS= read -r hold")
    return 'bash -c ' + shlex.quote(body)


def terminal_output(api, run):
    args = ['--terminal', run['handle'], '--limit', '1000']
    lines, cursor = [], '0'
    for _ in range(100):
        page = api.target('terminal read', run, *args, '--cursor', cursor)
        term = page.get('terminal', {})
        if term.get('handle') != run['handle'] or not isinstance(term.get('tail'), list):
            raise ValueError('Terminal read identity or schema changed.')
        if term.get('source') != 'stream' or term.get('truncated') is not False or not isinstance(term.get('limited'), bool):
            raise ValueError('Incomplete Orca terminal output; terminal retained.')
        if not all(isinstance(line, str) for line in term['tail']):
            raise ValueError('Malformed Orca terminal output.')
        lines.extend(line.rstrip('\r') for line in term['tail'])
        if not term['limited']:
            return lines
        nxt = term.get('nextCursor')
        if not str(nxt).isdigit() or int(nxt) <= int(cursor):
            break
        cursor = str(nxt)
    raise ValueError('Cannot page complete terminal output; terminal retained.')


def identity(lines, run):
    prefix = 'PS_MULTI_' + run['runId'] + '_ID '
    observed = [line[len(prefix):] for line in lines if line.startswith(prefix)]
    if not observed:
        return None
    platform = {'macos': 'Darwin', 'linux': 'Linux', 'windows': 'Win32NT'}[run['platform']]
    if len(observed) != 1 or not observed[0].startswith(platform + ' '):
        raise ValueError('OS identity differs from the authenticated target.')
    name = observed[0][len(platform) + 1:]
    if not name or len(name) > 255 or any(ord(ch) < 32 for ch in name):
        raise ValueError('Incomplete OS hostname.')
    return name


def result_from(lines, run):
    tag = 'PS_MULTI_' + run['runId']
    begins = [i for i, line in enumerate(lines) if line == tag + '_BEGIN']
    ends = [(i, int(l.split('=')[-1])) for i, l in enumerate(lines)
            if re.fullmatch(re.escape(tag) + r'_EXIT=-?\d{1,10}', l)]
    result = dict(host=run['host'], runId=run['runId'], terminalId=run['handle'], status='running')
    if not ends and len(begins) <= 1:
        return result
    if len(begins) != 1 or len(ends) != 1 or begins[0] >= ends[0][0] or any(l.strip() for l in lines[ends[0][0]+1:]):
        raise ValueError('Incomplete or ambiguous completion markers; terminal retained.')
    output = '\n'.join(lines[begins[0]+1:ends[0][0]])
    output = re.sub(r"""(?:orca://pair\?[^\s"']+|https://[^\s"']*#offer=[^\s"']+)""", '[pairing offer redacted]', output)
    return dict(result, status='completed', exitCode=ends[0][1], output=output)


def verify_terminal(term, run):
    if (term.get('worktreeId') != run['workspace'] or term.get('executionHostId') != run['hostId']
            or not term.get('handle') or not term.get('incarnationId')
            or any(term[k] != run[k] for k in ('handle', 'incarnationId') if k in run)):
        raise ValueError('Terminal identity or execution host differs; terminal retained.')


def owned(api, run):
    verify_terminal(api.target('terminal show', run, '--terminal', run['handle']).get('terminal', {}), run)


def finish(api, store, run, result, close=False, saved=False):
    rid = run['runId']
    receipt = dict(version=1, runtimeId=run['runtimeId'], target=run['target'],
                   incarnationId=run['incarnationId'], result=result)
    if not saved:
        store.publish(rid, 'receipt', receipt)
    if store.path(rid, 'closed').exists():
        if store.read(rid, 'closed') != {'handle': run['handle']}:
            raise ValueError('Closed terminal identity changed.')
        return dict(result, resultSaved=True, terminalState='closed')
    if not close:
        return dict(result, resultSaved=True, terminalState='retained')
    if store.path(rid, 'close-attempt').exists():
        return dict(result, resultSaved=True, terminalState='close-unconfirmed')
    owned(api, run)
    if result_from(terminal_output(api, run), run) != result:
        raise ValueError('Terminal output changed after the receipt was saved; terminal retained.')
    if not store.publish(rid, 'close-attempt', {'handle': run['handle']}):
        return dict(result, resultSaved=True, terminalState='close-unconfirmed')
    reply = api.target('terminal close', run, '--terminal', run['handle']).get('close', {})
    if reply.get('handle') != run['handle'] or reply.get('ptyKilled') is not True:
        raise ValueError('Terminal close unconfirmed; receipt saved.')
    store.publish(rid, 'closed', {'handle': run['handle']})
    return dict(result, resultSaved=True, terminalState='closed')


def capture(api, store, run, wait=0, explicit_close=False, interrupt=False):
    rid = run['runId']
    if store.path(rid, 'receipt').exists():
        saved = store.read(rid, 'receipt')
        if not isinstance(saved, dict) or not isinstance(saved.get('result'), dict):
            raise ValueError('Malformed saved Orca result.')
        res = saved['result']
        if (saved.get('version') != 1 or saved.get('runtimeId') != run['runtimeId']
                or saved.get('target') != run['target'] or saved.get('incarnationId') != run['incarnationId']
                or res.get('terminalId') != run['handle'] or res.get('runId') != rid or res.get('host') != run['host']
                or res.get('status') != 'completed' or type(res.get('exitCode')) != int or not isinstance(res.get('output'), str)):
            raise ValueError('Saved result identity or schema changed.')
        return finish(api, store, run, res, explicit_close or (not run['keepTerminal'] and res['exitCode'] == 0), saved=True)
    owned(api, run)
    deadline = time.monotonic() + wait
    while True:
        res = result_from(terminal_output(api, run), run)
        if res['status'] == 'completed':
            if explicit_close or (not run['keepTerminal'] and res['exitCode'] == 0):
                return finish(api, store, run, res, True)
            return res
        if time.monotonic() >= deadline:
            break
        time.sleep(min(.45, max(0, deadline - time.monotonic())))
    if explicit_close:
        if not interrupt:
            raise ValueError('Command still running; close requires explicit interruption.')
        owned(api, run)
        reply = api.target('terminal close', run, '--terminal', run['handle']).get('close', {})
        if reply.get('handle') != run['handle'] or reply.get('ptyKilled') is not True:
            raise ValueError('Interrupt close unconfirmed.')
        store.publish(rid, 'closed', {'handle': run['handle']})
        return dict(res, terminalState='closed', status='interrupted')
    return res


def execute(api, store, host, script, wait, keep, guard, purpose='exec'):
    rid, gate = str(uuid.uuid4()), uuid.uuid4().hex
    run = dict(runId=rid, host=host['label'], target=host['target'], environment=host['environment'],
               hostId=host['hostId'], runtimeId=host['runtimeId'], platform=host['platform'],
               workspace=host['workspace'], keepTerminal=keep, purpose=purpose)
    cmd = wrapper(run, script, gate)
    store.publish(rid, 'json', run)
    try:
        opts = []
        if run['platform'] == 'windows':
            if host['kind'] == 'ssh':
                # SSH terminals own their login shell. Start PowerShell explicitly.
                cmd = 'powershell.exe -NoProfile -EncodedCommand ' + base64.b64encode(cmd.encode('utf-16le')).decode()
                if len(cmd) > 28000:
                    raise ValueError('PowerShell SSH command exceeds the Windows command-line budget.')
            else:
                opts = ['--shell', 'powershell.exe']
        term = api.target('terminal create', run, '--worktree', 'id:'+run['workspace'],
                          '--title', 'cat-multi-'+rid, '--keep-open', *opts, '--command', cmd).get('terminal', {})
        verify_terminal(term, run)
        if term.get('hostPlatform') != host['rawPlatform']:
            raise ValueError('Terminal platform differs from the target.')
        binding = {k: term[k] for k in ('handle', 'incarnationId')}
        store.publish(rid, 'binding', binding)
        run.update(binding)
        deadline = time.monotonic() + 15
        while True:
            name = identity(terminal_output(api, run), run)
            if name:
                break
            if time.monotonic() >= deadline:
                raise ValueError('OS identity timed out; command withheld.')
            time.sleep(.3)
        guard(dict(host, aliases=[*host['aliases'], name]), 'exec', script)
        store.publish(rid, 'identity', {'hostname': name, 'platform': run['platform']})
        owned(api, run)
        sent = api.target('terminal send', run, '--terminal', run['handle'], '--text', gate, '--enter').get('send', {})
        if sent.get('handle') != run['handle'] or sent.get('accepted') is not True:
            raise ValueError('Command release unconfirmed.')
        return capture(api, store, run, wait)
    except (OSError, ValueError, TimeoutError) as exc:
        raise ValueError(f'{exc} Run {rid} is recorded; inspect before retrying.') from None
