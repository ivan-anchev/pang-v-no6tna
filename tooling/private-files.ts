import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname, join, relative } from 'node:path';
import { CARRIES_KEY } from '../src/online/wire.ts';
import { KEPT, nameParts } from './bake-parts.ts';
import { FIGHTERS, HEAD_FILES } from './fighters.ts';
import { ROOT } from './part-builders.ts';

/*
 * What a build needs and the repository doesn't have: the heads, which are private, and the baked clothes, which take too long to make. The game that is
 * online has them all, so another build can take them from there. `private-files.json` says where, and nothing of what is in them but a sum.
 */

export interface PrivateFile {
  /** Where it belongs, from the project's folder. */
  file: string;
  /** Where the game online has it: one path, or those of its pieces in the order they belong together. */
  online: string[];
  /** Of the whole file. */
  sha256: string;
}

/** What to do whenever the list no longer fits what is online or what the code needs. */
export const PUT_IT_ONLINE_ONCE = 'Put the game online once from the Mac that has the heads and the clothes, with `pnpm put-online`, and merge the tooling/private-files.json it writes into main.';

export const sumOf = (content: Uint8Array): string => createHash('sha256').update(content).digest('hex');

/** Where every private file belongs that the code needs as it is now. The clothes are named after the code that makes them. */
export async function neededFiles(): Promise<string[]> {
  const heads = FIGHTERS.flatMap((fighter) => HEAD_FILES.map((file) => `local-assets/${fighter}/${file}`));
  const clothes = await Promise.all(FIGHTERS.map(async (fighter) => relative(ROOT, join(KEPT, await nameParts(fighter)))));
  return [...heads, ...clothes];
}

/** Puts a file where it belongs in `folder`, from the game that `link` opens, by the key in it. One that is there already is never overwritten: it may be the only copy of a new head. */
export async function fetchPrivateFile({ file, online, sha256 }: PrivateFile, link: URL, folder: string): Promise<void> {
  const place = join(folder, file);
  if (existsSync(place)) {
    if (sumOf(await readFile(place)) === sha256) return;
    throw new Error('there is another one here already, which was left alone');
  }
  const content = Buffer.concat(await Promise.all(online.map((path) => download(new URL(`/${path}`, link), link.searchParams.get(CARRIES_KEY)!))));
  if (sumOf(content) !== sha256) throw new Error(`what is online as ${online.join(' and ')} differs from what the list says`);
  await mkdir(dirname(place), { recursive: true });
  // Whoever finds the file has all of it.
  const unfinished = `${place}.${process.pid}`;
  await writeFile(unfinished, content);
  await rename(unfinished, place);
}

/** Never says the link, as whoever has it can see the men: what a build prints may be read by others. */
async function download(from: URL, key: string): Promise<Uint8Array> {
  const answer = await fetch(from, { headers: { Cookie: `${CARRIES_KEY}=${key}` } }).catch(() => { throw new Error(`nothing answers at GAME_ADDRESS, asked for ${from.pathname}`); });
  if (!answer.ok) throw new Error(`the game online has no ${from.pathname} (${answer.status})`);
  return answer.bytes();
}
