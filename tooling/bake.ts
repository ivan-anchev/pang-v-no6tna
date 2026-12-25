/**
 * Makes the clothes that the page needs and nobody has made yet: `pnpm bake`, or `pnpm bake no6tna` for one of them.
 * It prints the names of their files, and with `--names` does no more than that.
 */
import { bakeParts, nameParts } from './bake-parts.ts';
import { FIGHTERS } from './fighters.ts';

const given = process.argv.slice(2);
const asked = given.filter((each) => !each.startsWith('--'));
const unknown = asked.find((fighter) => !FIGHTERS.includes(fighter));
if (unknown) throw new Error(`There is no fighter called ${unknown}, only ${FIGHTERS.join(' and ')}`);

const each = given.includes('--names') ? nameParts : bakeParts;
// One after the other, or two fighters would take twice the workers.
for (const fighter of asked.length ? asked : FIGHTERS) console.log(await each(fighter));
