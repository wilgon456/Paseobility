import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { setTimeout } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';

const backoff = [15_000, 45_000];

export async function retry(command, args, wait = setTimeout) {
  // setup-node installs npm beside node.exe. Run its JS entry directly so
  // Windows needs neither Bash nor a command shell to parse npm arguments.
  const windowsNpm = process.platform === 'win32' && command === 'npm';
  const executable = windowsNpm ? process.execPath : command;
  const argv = windowsNpm
    ? [join(dirname(process.execPath), 'node_modules', 'npm', 'bin', 'npm-cli.js'), ...args]
    : args;
  const maxAttempts = backoff.length + 1;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    console.log(`[ci-retry] ${command} attempt ${attempt}/${maxAttempts}`);
    const { status, error, signal } = spawnSync(executable, argv, { stdio: 'inherit' });
    if (status === null) {
      console.error(`[ci-retry] ${error?.message ?? `terminated by ${signal}`}`);
      return 1;
    }
    if (status === 0 || attempt === maxAttempts) return status;

    const delay = backoff[attempt - 1];
    console.log(`[ci-retry] exit ${status}, retrying in ${delay / 1_000}s`);
    await wait(delay);
  }
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const [command, ...args] = process.argv.slice(2);
  if (!command) {
    console.error('Usage: node scripts/ci-retry.mjs COMMAND [ARG ...]');
    process.exitCode = 2;
  } else {
    process.exitCode = await retry(command, args);
  }
}
