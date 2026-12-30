import { existsSync } from 'node:fs';
import { mkdir, readdir, rename, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { Worker } from 'node:worker_threads';
import { readPack } from '../src/character/pack-file.ts';
import { writeParts } from '../src/character/build/parts-file.ts';
import { ROOT, bundleBuilders } from './part-builders.ts';
import { WORKERS } from './workers.ts';

/** Where the parts are kept, one file for each fighter, named after what makes them come out as they do. They are part of the repository, so nobody has to make them again. */
const KEPT = join(ROOT, 'baked-clothes');
/** Where they are made. What is left here of a bake that was stopped can't be committed. */
const MAKING = join(ROOT, 'node_modules/.cache/pang-v');
const fileOf = (fighter: string, key: string) => `${fighter}-${key}.parts`;

export interface BakedParts {
  name: string;
  file: string;
  /** Every source file that has a say in them. */
  sources: string[];
}

/** All the geometry a fighter and his clothes are built from, as the code makes it now. Making it takes minutes of work for every core there is, so nothing does that unasked. */
export async function findParts(fighter: string): Promise<BakedParts> {
  const kept = process.env['PANG_V_KEEP_PARTS'] && (await keptOf(fighter))[0];
  const { key, sources } = await bundleBuilders(fighter);
  const name = kept || fileOf(fighter, key);
  const file = join(KEPT, name);
  if (!existsSync(file)) throw new Error(`The code makes other clothes for ${fighter} than the ones in baked-clothes/, or there are none: ${name} is missing. Run \`pnpm bake\`, which takes up to 45 minutes, and commit what it changes in baked-clothes/.`);
  return { name, file, sources };
}

/** Makes them, unless code that does the same has done so before, and removes the ones they replace. Returns the name of their file. */
export async function bakeParts(fighter: string): Promise<string> {
  const { code, key } = await bundleBuilders(fighter);
  const name = fileOf(fighter, key);
  if (!existsSync(join(KEPT, name))) await makeAll(code, fighter, key);
  const replaced = (await keptOf(fighter)).filter((other) => other !== name);
  await Promise.all(replaced.map((other) => rm(join(KEPT, other))));
  return name;
}

/** Names the file his parts would be in, and makes nothing. */
export async function nameParts(fighter: string): Promise<string> {
  return fileOf(fighter, (await bundleBuilders(fighter)).key);
}

/** Names the parts that are kept for him, whatever code made them: good enough while his moves are being worked on. */
async function keptOf(fighter: string): Promise<string[]> {
  if (!existsSync(KEPT)) return [];
  return (await readdir(KEPT)).filter((name) => name.startsWith(`${fighter}-`) && name.endsWith('.parts'));
}

async function makeAll(code: string, fighter: string, key: string): Promise<void> {
  for (const folder of [KEPT, MAKING]) await mkdir(folder, { recursive: true });
  const script = join(MAKING, `${fighter}-${key}.mjs`);
  await writeFile(script, code);
  const started = performance.now();
  console.error(`Making the clothes of ${fighter} on ${WORKERS} cores`);
  const made = await makeInWorkers(script, null, sayHowFar(fighter));
  const parts = { ...made, ...(await makeInWorkers(script, made, sayHowFar(`${fighter} from afar`))) };
  const name = fileOf(fighter, key);
  // Whoever finds the file has all of it.
  const unfinished = join(MAKING, `${name}.${process.pid}`);
  await writeFile(unfinished, await writeParts(parts));
  await rename(unfinished, join(KEPT, name));
  await rm(script);
  console.error(`Tailored the clothes of ${fighter} in ${((performance.now() - started) / 1000).toFixed(1)} s`);
}

/** Hears of every part that is made how many there are by now, and how many there will be. */
type HowFar = (made: number, of: number) => void;

/** It goes on for a long time with nothing else to see, so every tenth of the way is said. */
const sayHowFar = (what: string): HowFar => (made, of) => {
  const tenths = (count: number) => Math.floor((count / of) * 10);
  if (tenths(made) > tenths(made - 1)) console.error(`  ${what}: ${tenths(made)}0%`);
};

/** The drapes take longest, so they go first and never wait behind quick parts. */
const slowestFirst = (names: readonly string[]) => [...names].sort((a, b) => slowness(b) - slowness(a));
const slowness = (name: string) => (/^(jacket|trousers|shirt|shorts)/.test(name) ? 1 : 0) + (/^hand/.test(name) ? 2 : 0);

/** Makes the parts that need no others, or, once those are `made`, the ones that do. */
async function makeInWorkers(script: string, made: Record<string, unknown> | null, howFar: HowFar): Promise<Record<string, unknown>> {
  const parts: Record<string, unknown> = {};
  let of = 0;
  let queue: string[] | undefined;
  const run = () => new Promise<void>((resolve, reject) => {
    const worker = new Worker(script, { workerData: made });
    let making: string | undefined;
    worker.on('message', (message: string[] | Uint8Array<ArrayBuffer>) => {
      if (Array.isArray(message)) {
        queue ??= slowestFirst(message);
        of = message.length;
      } else {
        parts[making!] = readPack(message.buffer);
        howFar(Object.keys(parts).length, of);
      }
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
