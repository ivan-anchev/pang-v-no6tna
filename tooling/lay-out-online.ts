import { copyFile, mkdir, readFile, readdir, rm } from 'node:fs/promises';
import { homedir, userInfo } from 'node:os';
import { dirname, join, sep } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { FIGHTERS, HEAD_FILES } from './fighters.ts';

/*
 * Lays out what goes online, in a folder of its own: exactly what the built page needs to run, and nothing the private likeness was made from.
 * Anything it doesn't know stops it. `--whole` also stops it when a head is missing.
 */

const PROJECT = join(import.meta.dirname, '..');
const [BUILT, LAID_OUT] = [join(PROJECT, 'dist'), join(PROJECT, 'dist-online')];
/** The most Cloudflare takes of one file, in bytes. */
const LARGEST = 25 * 2 ** 20;

/** What may go online, by its path. */
const PAGE = ['index.html', 'build.txt', 'robots.txt', '_headers', 'licences.txt'];
const MADE_FOR_IT = /^assets\/[\w.-]+-[\w-]{8}\.(js|css|woff2|avif|webp|bin|flac|ogg|parts)$/;
const OF_A_HEAD = new RegExp(`^assets/(${FIGHTERS.join('|')})-(${HEAD_FILES.map((file) => file.replace('.', '-[\\w-]{8}\\.')).join('|')})$`);

/** What an account is called on computers that are nobody's in particular. These words are in any code. */
const NOBODYS_NAMES = ['admin', 'node', 'root', 'runner', 'ubuntu', 'user'];

/** What none of them may say: where they were made and by whom, and anything a camera or an editor writes down about a picture. */
const NEVER: readonly [string, string][] = [
  [`${sep}Users${sep}`, 'a path of some computer'], ...whoeverBuiltIt(),
  ['sourceMappingURL=', 'a source map'], ['Exif\0\0', 'what a camera noted down'], ['http://ns.adobe.com/xap', 'what an editor noted down'],
];

const files = (await readdir(BUILT, { recursive: true, withFileTypes: true })).filter((entry) => !entry.isDirectory());
const paths = files.map((file) => join(file.parentPath, file.name).slice(BUILT.length + 1).replaceAll(sep, '/')).sort();
const problems: string[] = files.filter((file) => !file.isFile()).map(({ name }) => `${name} is no file of its own`);
problems.push(...paths.filter((path) => !PAGE.includes(path) && !MADE_FOR_IT.test(path) && !OF_A_HEAD.test(path)).map((path) => `${path} is nothing the page is known to need`));

let total = 0;
for (const path of paths) {
  const content = await readFile(join(BUILT, path));
  total += content.length;
  console.log(`${(content.length / 1e6).toFixed(2).padStart(7)} MB  ${path}`);
  if (content.length > LARGEST) problems.push(`${path} is larger than 25 MiB`);
  const read = content[0] === 0x1f && content[1] === 0x8b && isWhole(path) ? gunzipSync(content) : content;
  for (const [never, what] of NEVER) if (read.includes(never)) problems.push(`${path} has ${what} in it`);
}
const headless = FIGHTERS.filter((fighter) => !paths.some((path) => OF_A_HEAD.exec(path)?.[1] === fighter));
console.log(`${(total / 1e6).toFixed(2).padStart(7)} MB  in ${paths.length} files`);
if (headless.length > 0) console.log(`\nWithout a head in this copy: ${headless.join(', ')}`);
if (headless.length > 0 && process.argv.includes('--whole')) problems.push('Somebody would be without his head');

await rm(LAID_OUT, { recursive: true, force: true });
if (problems.length > 0) {
  console.error(`\nNothing goes online:\n${problems.map((problem) => `  ${problem}`).join('\n')}`);
  process.exit(1);
}
for (const path of paths) {
  await mkdir(dirname(join(LAID_OUT, path)), { recursive: true });
  await copyFile(join(BUILT, path), join(LAID_OUT, path));
}

/** A build server, which says it is one by `CI`, is nobody's: its account and its home may be called anything, such as `/`. */
function whoeverBuiltIt(): [string, string][] {
  if (process.env.CI) return [];
  const { username } = userInfo();
  const home: [string, string] = [homedir(), 'a path of this computer'];
  return NOBODYS_NAMES.includes(username) ? [home] : [home, [username, 'the name of whoever built it']];
}

/** One of several pieces can't be unpacked by itself. */
function isWhole(path: string): boolean {
  const name = /^assets\/(.+)-[\w-]{8}\.parts$/.exec(path)?.[1];
  return !name || paths.filter((other) => other.startsWith(`assets/${name}-`) && other.endsWith('.parts')).length === 1;
}
