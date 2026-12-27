import { copyFile, mkdir, readFile, readdir, rm } from 'node:fs/promises';
import { homedir, userInfo } from 'node:os';
import { dirname, join, sep } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { FIGHTERS } from './fighters.ts';
import { LIKENESS } from './vite-plugins.ts';

/*
 * Lays out what goes online, in a folder of its own: exactly what the built page needs to run, and nothing the private likeness was made from.
 * Anything it doesn't know stops it. `--whole` also stops it when a head is missing.
 */

const PROJECT = join(import.meta.dirname, '..');
const [BUILT, LAID_OUT] = [join(PROJECT, 'dist'), join(PROJECT, 'dist-online')];
/** The most Cloudflare takes of one file, in bytes. */
const LARGEST = 25 * 2 ** 20;

/** What may go online, by its path. */
const HEADS = FIGHTERS.flatMap((fighter) => LIKENESS.map((file) => `local-assets/${fighter}/${file}`));
const PAGE = ['index.html', 'build.txt', 'robots.txt', '_headers', ...HEADS];
const MADE_FOR_IT = /^assets\/[\w.-]+-[\w-]{8}\.(js|css|woff2|jpg|webp|bin|flac|ogg|parts)$/;

/** What none of them may say: where they were made and by whom, and anything a camera or an editor writes down about a picture. */
const NEVER: readonly [string, string][] = [
  [homedir(), 'a path of this computer'], [`${sep}Users${sep}`, 'a path of some computer'], [userInfo().username, 'the name of whoever built it'],
  ['sourceMappingURL=', 'a source map'], ['Exif\0\0', 'what a camera noted down'], ['http://ns.adobe.com/xap', 'what an editor noted down'],
];

const files = (await readdir(BUILT, { recursive: true, withFileTypes: true })).filter((entry) => !entry.isDirectory());
const paths = files.map((file) => join(file.parentPath, file.name).slice(BUILT.length + 1).replaceAll(sep, '/')).sort();
const problems: string[] = files.filter((file) => !file.isFile()).map(({ name }) => `${name} is no file of its own`);
problems.push(...paths.filter((path) => !PAGE.includes(path) && !MADE_FOR_IT.test(path)).map((path) => `${path} is nothing the page is known to need`));

let total = 0;
for (const path of paths) {
  const content = await readFile(join(BUILT, path));
  total += content.length;
  console.log(`${(content.length / 1e6).toFixed(2).padStart(7)} MB  ${path}`);
  if (content.length > LARGEST) problems.push(`${path} is larger than 25 MiB`);
  const read = content[0] === 0x1f && content[1] === 0x8b && isWhole(path) ? gunzipSync(content) : content;
  for (const [never, what] of NEVER) if (read.includes(never)) problems.push(`${path} has ${what} in it`);
}
const missing = HEADS.filter((path) => !paths.includes(path));
console.log(`${(total / 1e6).toFixed(2).padStart(7)} MB  in ${paths.length} files`);
if (missing.length > 0) console.log(`\nNot in this copy: ${missing.join(', ')}`);
if (missing.length > 0 && process.argv.includes('--whole')) problems.push('Somebody would be without his head');

await rm(LAID_OUT, { recursive: true, force: true });
if (problems.length > 0) {
  console.error(`\nNothing goes online:\n${problems.map((problem) => `  ${problem}`).join('\n')}`);
  process.exit(1);
}
for (const path of paths) {
  await mkdir(dirname(join(LAID_OUT, path)), { recursive: true });
  await copyFile(join(BUILT, path), join(LAID_OUT, path));
}

/** One of several pieces can't be unpacked by itself. */
function isWhole(path: string): boolean {
  const name = /^assets\/(.+)-[\w-]{8}\.parts$/.exec(path)?.[1];
  return !name || paths.filter((other) => other.startsWith(`assets/${name}-`) && other.endsWith('.parts')).length === 1;
}
