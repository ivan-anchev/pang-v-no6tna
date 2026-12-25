import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readdir, rename, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { Worker } from 'node:worker_threads';
import { build, type Rolldown } from 'vite';
import { readPack } from '../src/character/pack-file.ts';
import { writeSmallPack } from '../src/character/small-pack.ts';
import { WORKERS } from './workers.ts';

const ROOT = join(import.meta.dirname, '..');
const CACHE = join(ROOT, 'node_modules/.cache/pang-v');

export interface BakedParts {
  /** Changes whenever the code that makes the parts does. */
  hash: string;
  file: string;
  /** Every source file that has a say in them. */
  sources: string[];
}

let lastBake: Promise<unknown> = Promise.resolve();

/**
 * Makes all the geometry a fighter and his clothes are built from and keeps it in one file, unless the same code has done so before.
 * One bake waits for another, or two fighters would take twice the workers. Each reads the code when its turn comes, so edits made meanwhile are baked once.
 */
export function bakeParts(fighter: string): Promise<BakedParts> {
  const bake = lastBake.then(() => bakeNow(fighter));
  lastBake = bake.catch(() => undefined);
  return bake;
}

async function bakeNow(fighter: string): Promise<BakedParts> {
  const { code, sources } = await bundleBuilders(fighter);
  const hash = (process.env['PANG_V_KEEP_PARTS'] && (await lastMade(fighter))) || createHash('sha256').update(code).digest('hex').slice(0, 16);
  const file = join(CACHE, `${fighter}-${hash}.parts`);
  if (!existsSync(file)) await makeAll(code, fighter, hash, file);
  return { hash, file, sources };
}

/** Names the parts that were made for him last, whatever code made them: good enough while his moves are being worked on. */
async function lastMade(fighter: string): Promise<string | undefined> {
  if (!existsSync(CACHE)) return undefined;
  return (await readdir(CACHE)).find((name) => name.startsWith(`${fighter}-`) && name.endsWith('.parts'))?.slice(fighter.length + 1, -'.parts'.length);
}

/** The builders and everything they need as one script for Node. */
async function bundleBuilders(fighter: string): Promise<{ code: string; sources: string[] }> {
  const { output } = await build({
    root: ROOT, configFile: false, logLevel: 'warn',
    resolve: { alias: { 'virtual:part-builders': join(ROOT, 'src/fighters', fighter, 'parts.ts') } },
    ssr: { noExternal: true },
    build: { ssr: join(import.meta.dirname, 'part-worker.ts'), write: false, minify: false, rolldownOptions: { output: { codeSplitting: false } } },
  }) as Rolldown.RolldownOutput;
  const [chunk] = output;
  return { code: chunk.code, sources: chunk.moduleIds.filter((id) => id.startsWith(join(ROOT, 'src'))) };
}

async function makeAll(code: string, fighter: string, hash: string, file: string): Promise<void> {
  await mkdir(CACHE, { recursive: true });
  const script = join(CACHE, `${fighter}-${hash}.mjs`);
  await writeFile(script, code);
  const started = performance.now();
  const parts = await makeInWorkers(script);
  // Another server may be baking the same parts: whoever finishes last just puts the same file there again.
  const unfinished = `${file}.${process.pid}`;
  await writeFile(unfinished, await writeSmallPack(parts));
  await rename(unfinished, file);
  await forgetOthers(fighter, hash);
  console.log(`Tailored the clothes of ${fighter} in ${((performance.now() - started) / 1000).toFixed(1)} s; they are kept in node_modules/.cache/pang-v`);
}

/** Clears out what earlier code made for him: nothing asks for it again, and it would only pile up. */
async function forgetOthers(fighter: string, hash: string): Promise<void> {
  const old = (await readdir(CACHE)).filter((name) => name.startsWith(`${fighter}-`) && !name.includes(hash));
  await Promise.all(old.map((name) => rm(join(CACHE, name), { force: true })));
}

/** The drapes take longest, so they go first and never wait behind quick parts. */
const slowestFirst = (names: readonly string[]) => [...names].sort((a, b) => slowness(b) - slowness(a));
const slowness = (name: string) => (/^(jacket|trousers|shirt|shorts)/.test(name) ? 1 : 0) + (/^hand/.test(name) ? 2 : 0);

async function makeInWorkers(script: string): Promise<Record<string, unknown>> {
  const parts: Record<string, unknown> = {};
  let queue: string[] | undefined;
  const run = () => new Promise<void>((resolve, reject) => {
    const worker = new Worker(script);
    let making: string | undefined;
    worker.on('message', (message: string[] | Uint8Array<ArrayBuffer>) => {
      if (Array.isArray(message)) queue ??= slowestFirst(message);
      else parts[making!] = readPack(message.buffer);
      making = queue!.shift();
      if (making !== undefined) return worker.postMessage(making);
      void worker.terminate();
      resolve();
    });
    worker.on('error', (error: Error) => reject(new Error(`Could not make ${making ?? 'any part'}: ${error.message}`, { cause: error })));
  });
  await Promise.all(Array.from({ length: WORKERS }, run));
  return parts;
}
