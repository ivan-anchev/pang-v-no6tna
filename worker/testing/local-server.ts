import { spawn } from 'node:child_process';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { vi } from 'vitest';
import { CARRIES_KEY } from '../../src/online/wire.ts';

/** What the page of these servers is opened with. */
export const KEY = 'let-me-in';

/** How far from its own port each server is debugged. Left to look for a free one, two that start at once take the same. */
const INSPECTED_AT = 1000;

export interface LocalServer {
  stop: () => Promise<void>;
}

/** The real thing, as `wrangler dev` runs it, with a page that says which `build` it is and has whatever `files` it is given besides. */
export async function startServer(port: number, build: string, { files = {}, key = KEY }: { files?: Record<string, string>; key?: string | null } = {}): Promise<LocalServer> {
  const served = await mkdtemp(join(tmpdir(), 'square-'));
  for (const [name, content] of Object.entries({ 'build.txt': build, ...files })) {
    await mkdir(dirname(join(served, name)), { recursive: true });
    await writeFile(join(served, name), content);
  }
  const server = spawn('npx', ['wrangler', 'dev', '--port', String(port), '--inspector-port', String(port + INSPECTED_AT), '--assets', served, '--persist-to', join(served, '.state'), '--show-interactive-dev-session=false', ...(key === null ? [] : ['--var', `KEY:${key}`])], { detached: true, env: { ...process.env, CI: '1', WRANGLER_SEND_METRICS: 'false' } });
  let said = '';
  for (const out of [server.stdout, server.stderr]) out.on('data', (text) => (said += text));
  await vi.waitFor(async () => {
    const isUp = await fetch(`http://localhost:${port}`).then(() => true, () => false);
    if (!isUp) throw new Error(`The server isn't up. It says: ${said}`);
  }, { timeout: 50_000, interval: 250 });
  return {
    stop: async () => {
      process.kill(-server.pid!);
      await rm(served, { recursive: true, force: true });
    },
  };
}

/** Has every call of a page in this process show the key, as a browser does with its cookie. */
export function bringKey(): void {
  vi.stubGlobal('WebSocket', class extends WebSocket {
    constructor(address: URL | string) {
      const withKey = new URL(address);
      withKey.searchParams.set(CARRIES_KEY, KEY);
      super(withKey);
    }
  });
}
