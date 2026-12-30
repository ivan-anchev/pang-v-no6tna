/**
 * Puts what is laid out online, together with the key at the end of its link, and prints that link. The key is made once and kept in `online-key.local`,
 * which git ignores. With `--new-key` it is made anew, and the old link opens nothing any more.
 */
import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { CARRIES_KEY } from '../src/online/wire.ts';
import { ROOT } from './part-builders.ts';

/** The Worker's secrets, as Wrangler reads them. */
const KEY_FILE = join(ROOT, 'online-key.local');

const wantsNewKey = process.argv.includes('--new-key');
const key = wantsNewKey || !existsSync(KEY_FILE) ? await makeKey() : await readKey();
const address = await deploy();
console.log(`\nThis is the link to send, all of it. Without the end of it nobody gets in, so it belongs in no public place:\n\n  ${address}/?${CARRIES_KEY}=${key}\n`);
if (wantsNewKey) console.log('The old link opens nothing any more. If Cloudflare builds the game, enter this one there as GAME_ADDRESS.\n');

async function readKey(): Promise<string> {
  return (JSON.parse(await readFile(KEY_FILE, 'utf8')) as { KEY: string }).KEY;
}

async function makeKey(): Promise<string> {
  if (!wantsNewKey && isKeyOnline()) stop('The game online has a key already, and online-key.local isn’t here. Copy it from the folder the game was put online from, or make a new link with `pnpm change-link`.');
  const made = randomBytes(16).toString('hex');
  await writeFile(KEY_FILE, JSON.stringify({ KEY: made }), { mode: 0o600 });
  return made;
}

/** Whoever has the link would lose it if another folder of this project just made a key of its own. */
function isKeyOnline(): boolean {
  const { status, stdout, stderr } = spawnSync('wrangler', ['secret', 'list', '--format', 'json'], { encoding: 'utf8' });
  if (status === 0) return stdout.includes('"KEY"');
  if (/Worker ".*" not found/.test(stdout + stderr)) return false;
  return stop(`Can’t find out whether the game is online already:\n${stdout}${stderr}`);
}

/** The key goes up in the same step as the files, so they are never there without it. Returns the address Cloudflare gives them. */
async function deploy(): Promise<string> {
  const folder = await mkdtemp(join(tmpdir(), 'put-online-'));
  const report = join(folder, 'report.ndjson');
  const { status } = spawnSync('wrangler', ['deploy', '--secrets-file', KEY_FILE], { stdio: 'inherit', env: { ...process.env, WRANGLER_OUTPUT_FILE_PATH: report } });
  if (status !== 0) process.exit(1);
  const said = await readFile(report, 'utf8');
  await rm(folder, { recursive: true });
  return /https:\/\/[\w.-]+\.workers\.dev/.exec(said)![0];
}

function stop(why: string): never {
  console.error(`\nNothing went online. ${why}`);
  process.exit(1);
}
