/**
 * Fetches the heads and the baked clothes from the game that is online, for a build on a computer that has neither. `GAME_ADDRESS` is the whole link to the game.
 * Every file has to be exactly the one in `private-files.json`, or this names what is wrong and fails.
 */
import { CARRIES_KEY } from '../src/online/wire.ts';
import { ROOT } from './part-builders.ts';
import { PUT_IT_ONLINE_ONCE, fetchPrivateFile, neededFiles, type PrivateFile } from './private-files.ts';
import list from './private-files.json' with { type: 'json' };

const link = parseLink(process.env.GAME_ADDRESS);
const needed = await neededFiles();
const listed: PrivateFile[] = list.filter(({ file }) => needed.includes(file));

const unlisted = needed.filter((file) => !listed.some((each) => each.file === file));
if (unlisted.length > 0) stop(unlisted.map((file) => `${file}: the code needs this one, and it isn't in tooling/private-files.json`), PUT_IT_ONLINE_ONCE);

const fetched = await Promise.allSettled(listed.map((each) => fetchPrivateFile(each, link, ROOT)));
const problems = fetched.flatMap((outcome, i) => (outcome.status === 'rejected' ? [`${listed[i]!.file}: ${(outcome.reason as Error).message}`] : []));
if (problems.length > 0) stop(problems, `Is GAME_ADDRESS the link as it is now? If it is: ${PUT_IT_ONLINE_ONCE}`);
console.log(`All ${listed.length} private files are here, each exactly as listed:\n${listed.map(({ file }) => `  ${file}`).join('\n')}`);

function parseLink(setting: string | undefined): URL {
  const link = setting && /^https?:\/\//.test(setting) ? URL.parse(setting) : null;
  if (link?.searchParams.get(CARRIES_KEY)) return link;
  return stop([`GAME_ADDRESS ${!setting ? 'is not set' : link ? 'has no key in it' : 'is no link'}`], 'It should be the whole link that `pnpm put-online` prints, from https:// to the end of the key.');
}

function stop(what: string[], cure: string): never {
  console.error(`\nNothing is built:\n${what.map((each) => `  ${each}`).join('\n')}\n\n${cure}`);
  process.exit(1);
}
