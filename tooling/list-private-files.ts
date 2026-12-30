/**
 * Writes `private-files.json`: which private files are in the page built last, and under what names. A build elsewhere fetches them by it.
 * With `--check` it writes nothing, and fails if the list would come out different.
 */
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { cutClothes } from './online-files.ts';
import { ROOT } from './part-builders.ts';
import { PUT_IT_ONLINE_ONCE, neededFiles, sumOf, type PrivateFile } from './private-files.ts';

const LIST = join(ROOT, 'tooling/private-files.json');
const BUILT = join(ROOT, 'dist');

const pathsBySum = await readBuiltPaths();
const list = `${JSON.stringify(await Promise.all((await neededFiles()).map(describe)), null, 2)}\n`;
const changed = list !== (await readFile(LIST, 'utf8'));

if (changed && process.argv.includes('--check')) {
  console.error(`\nNothing goes online: this build has other names for its private files than tooling/private-files.json, so the next one wouldn't find them.\n\n${PUT_IT_ONLINE_ONCE}`);
  process.exit(1);
}
if (changed) {
  await writeFile(LIST, list);
  console.log('\nThe heads or the clothes have changed. Commit tooling/private-files.json and merge it into main, or no other build will find them.');
}

/** Where the built page has what, by its sum. */
async function readBuiltPaths(): Promise<Map<string, string>> {
  const names = await readdir(join(BUILT, 'assets'));
  return new Map(await Promise.all(names.map(async (name): Promise<[string, string]> => [sumOf(await readFile(join(BUILT, 'assets', name))), `assets/${name}`])));
}

async function describe(file: string): Promise<PrivateFile> {
  const whole = await readFile(join(ROOT, file));
  const pieces = file.endsWith('.parts') ? cutClothes(whole) : [whole];
  return { file, online: pieces.map((piece) => pathOf(piece, file)), sha256: sumOf(whole) };
}

function pathOf(piece: Buffer, file: string): string {
  const path = pathsBySum.get(sumOf(piece));
  if (!path) throw new Error(`${file} isn't in dist/ as it is here: build the page again`);
  return path;
}
