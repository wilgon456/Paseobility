import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {createRequire} from 'node:module';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

export async function createDaemonProbe(runtime, version, home) {
  const resolve = createRequire(path.join(runtime, 'package.json')).resolve;
  async function load(specifier) {
    try {
      return await import(pathToFileURL(resolve(specifier)).href);
    } catch (cause) {
      throw new Error(`Paseo ${version} live probe could not load ${specifier}: ${cause.message}`, {cause});
    }
  }
  const {createHostClient} = await load('@getpaseo/client/node');
  const {createPaseoApi} = await load('@getpaseo/client');
  const {waitForDaemonReady, readLocalCredentialForTarget} = await load('@getpaseo/server/daemon-control');
  for (const [name, fn] of Object.entries({createHostClient, createPaseoApi, waitForDaemonReady, readLocalCredentialForTarget})) {
    assert.equal(typeof fn, 'function', `Paseo ${version} live probe requires the exported ${name} function`);
  }

  const timeout = 15000;
  const {listen} = await waitForDaemonReady(home, {timeoutMs: timeout});
  const client = createHostClient(listen, {
    clientId: randomUUID(),
    clientType: 'cli',
    appVersion: version,
    localCredential: () => readLocalCredentialForTarget(home, listen) ?? undefined,
    connectTimeoutMs: timeout,
    reconnect: {enabled: false},
  });
  return {client, api: createPaseoApi(client)};
}
