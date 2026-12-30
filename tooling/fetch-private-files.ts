/**
 * Fetches the heads and the baked clothes from the game that is online, for a build on a computer that has neither. `GAME_ADDRESS` says where the game is.
 * Every file has to be exactly the one in `private-files.json`, or this names what is wrong and fails.
 */
import { ROOT } from './part-builders.ts';
import { PUT_IT_ONLINE_ONCE, fetchPrivateFile, neededFiles, type PrivateFile } from './private-files.ts';
import list from './private-files.json' with { type: 'json' };

const address = parseAddress(process.env.GAME_ADDRESS);
const needed = await neededFiles();
const listed: PrivateFile[] = list.filter(({ file }) => needed.includes(file));

const unlisted = needed.filter((file) => !listed.some((each) => each.file === file));
if (unlisted.length > 0) stop(unlisted.map((file) => `${file}: the code needs this one, and it isn't in tooling/private-files.json`), PUT_IT_ONLINE_ONCE);

const fetched = await Promise.allSettled(listed.map((each) => fetchPrivateFile(each, address, ROOT)));
const problems = fetched.flatMap((outcome, i) => (outcome.status === 'rejected' ? [`${listed[i]!.file}: ${(outcome.reason as Error).message}`] : []));
if (problems.length > 0) stop(problems, `Is GAME_ADDRESS right? If it is: ${PUT_IT_ONLINE_ONCE}`);
console.log(`All ${listed.length} private files are here, each exactly as listed:\n${listed.map(({ file }) => `  ${file}`).join('\n')}`);

function parseAddress(setting: string | undefined): string {
  if (setting && /^https?:\/\//.test(setting) && URL.canParse(setting)) return setting;
  return stop([`GAME_ADDRESS ${setting ? 'is no address' : 'is not set'}`], 'It should be the address of the game, from https:// on.');
}

function stop(what: string[], cure: string): never {
  console.error(`\nNothing is built:\n${what.map((each) => `  ${each}`).join('\n')}\n\n${cure}`);
  process.exit(1);
}
