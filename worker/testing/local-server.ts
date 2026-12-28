import { spawn } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { vi } from 'vitest';
import { ONLINE } from '../../src/online/wire.ts';

export interface LocalServer {
  stop: () => Promise<void>;
}

/** The real thing, as `wrangler dev` runs it, with a page of a single file that says which `build` it is. */
export async function startServer(port: number, build: string): Promise<LocalServer> {
  const served = await mkdtemp(join(tmpdir(), 'square-'));
  await writeFile(join(served, 'build.txt'), build);
  const server = spawn('npx', ['wrangler', 'dev', '--port', String(port), '--assets', served, '--persist-to', join(served, '.state'), '--show-interactive-dev-session=false'], { detached: true, env: { ...process.env, CI: '1', WRANGLER_SEND_METRICS: 'false' } });
  let said = '';
  for (const out of [server.stdout, server.stderr]) out.on('data', (text) => (said += text));
  await vi.waitFor(async () => {
    const isUp = await fetch(`http://localhost:${port}${ONLINE}`).then(({ status }) => status === 204, () => false);
    if (!isUp) throw new Error(`The server isn't up. It says: ${said}`);
  }, { timeout: 50_000, interval: 250 });
  return {
    stop: async () => {
      process.kill(-server.pid!);
      await rm(served, { recursive: true, force: true });
    },
  };
}
