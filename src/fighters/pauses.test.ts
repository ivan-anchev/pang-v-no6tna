import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import type { Figure } from '../character/figure';
import { across, type Corner } from '../fight/presence';
import { nearness } from '../geometry/capsule';
import type { Match } from '../match/match';
import { MEN, letPass, matchOf, playing, toRound, until } from './matches';
import { no6tna, xiaoPang } from './men';

/*
 * What is seen while a blow holds both men: he who takes it has to be hit already. Everything here is on the stage, in metres.
 */

const PICTURE = 1 / 60;
const FIGURES: readonly [Figure, Figure] = [xiaoPang, no6tna];

const BLOWS = {
  light: { press: 'light', crouch: false, apart: [1.05, 1.2], moves: 0.04 },
  'low light': { press: 'light', crouch: true, apart: [1.05, 1.15], moves: 0.02 },
  heavy: { press: 'heavy', crouch: false, apart: [1.05, 1.3, 1.6], moves: 0.08 },
  'low heavy': { press: 'heavy', crouch: true, apart: [1.05, 1.3], moves: 0.05 },
} as const;

/** Where the middle of his head is. */
const headOf = (corner: Corner): Vector3 => {
  const [head] = FIGURES[corner].presence.targets.filter(({ zone }) => zone === 'head').map(({ shape }) => shape);
  return new Vector3(...head!.from).add(new Vector3(...head!.to)).divideScalar(2);
};

/** How far what struck him is from him, and less than nothing when it is inside him. */
const gapTo = (by: Corner, on: Corner): number => {
  const [{ strike }, { targets }] = [FIGURES[by].presence, FIGURES[on].presence];
  return Math.min(...strike!.shapes.flatMap((shape) => targets.map((target) => nearness(shape, target.shape).apart)));
};

/** What a blow shows from when it lands: how far his head has gone by the 2nd and the 4th picture and by the end of the pause, how far it goes in the first picture after that, and what was between him and what struck him meanwhile. */
function watch(corner: Corner, { press, crouch }: (typeof BLOWS)[keyof typeof BLOWS], apart: number, guards: boolean) {
  const other = across(corner);
  let pressed = false;
  const match: Match = matchOf(corner, playing((time) => ({ crouch, presses: !pressed && time > 0.3 && (pressed = true) ? [press] : [] })), playing(() => (guards && match.men[corner].thrown ? { walk: 'away', crouch } : {})));
  toRound(match, corner, { apart });
  let from = headOf(other);
  // It lands somewhere in the last step.
  until(match, () => {
    if (match.blows.length > 0) return true;
    from = headOf(other);
    return false;
  }, 2);
  const [blow] = match.blows;
  const gone = () => headOf(other).distanceTo(from);
  const gaps: number[] = [];
  const by: number[] = [];
  // One that comes just as it lets go shows what is after it.
  const pictures = Math.ceil(blow!.held / PICTURE - 0.01) - 1;
  for (let i = 0; i < pictures; i++) {
    letPass(match, PICTURE);
    gaps.push(gapTo(corner, other));
    by.push(gone());
  }
  letPass(match, blow!.held - pictures * PICTURE);
  const last = headOf(other);
  letPass(match, PICTURE);
  return { zone: blow!.zone, guarded: blow!.guarded, second: by[1]!, fourth: by[3]!, end: by.at(-1)!, after: headOf(other).distanceTo(last), least: Math.min(...gaps), most: Math.max(...gaps) };
}

describe.each(Object.entries(MEN))('a blow of %s', (name, corner) => {
  it('is brought all the way to him when it lands from as far off as it gets', () => {
    for (const apart of [1.24, 1.26, 1.28]) expect(watch(corner, BLOWS.light, apart, false).most, `from ${apart}`).toBeLessThan(0.045);
  });

  it('has him who takes it already reeling as it holds them, with what struck him still on him', () => {
    const cases = Object.entries(BLOWS).flatMap(([blow, how]) => how.apart.flatMap((apart) => [false, true].map((guards) => ({ blow, how, apart, guards, seen: watch(corner, how, apart, guards) }))));
    const cm = (metres: number) => (metres * 100).toFixed(1).padStart(8);
    console.info([`${name}, in cm: his head by the 2nd picture, the 4th, the last of the pause, and in the first after it; what struck him is off him by at least and at most`,
      ...cases.map(({ blow, apart, guards, seen }) => `${`${blow} ${apart} ${guards ? 'guarded' : ''} (${seen.zone})`.padEnd(34)}${[seen.second, seen.fourth, seen.end, seen.after, seen.least, seen.most].map(cm).join('')}`)].join('\n'));
    for (const { blow, how, apart, guards, seen } of cases) {
      const which = `${blow} from ${apart}${guards ? ', guarded' : ''}`;
      expect(seen.guarded, which).toBe(guards);
      expect(seen.end, which).toBeGreaterThan(how.moves * (guards ? 0.4 : 1));
      expect(seen.after, which).toBeLessThan(0.035);
      // A sweep takes his legs away from under him, and off the foot that does.
      if (seen.zone !== 'legs') expect(seen.most, which).toBeLessThan(0.05);
      expect(seen.least, which).toBeGreaterThan(seen.zone === 'head' ? -0.05 : -0.055);
    }
  }, 20_000);
});
