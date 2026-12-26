import { describe, expect, it } from 'vitest';
import { FACINGS, TOWARDS, type Facing } from '../character/facing';
import type { Side } from '../character/rig/skeleton';
import { A_WHILE, no6tna, standUp, xiaoPang, type Man } from './men';
import { ballOf, heelOf, slides } from './soles';

const MEN = [xiaoPang, no6tna] as const;
const FAR_APART = 2.4;

/** His foot nearer the other man, and the one behind it. */
function feetOf(man: Man): { front: Side; back: Side } {
  const isLeftAhead = TOWARDS[man.facing] * (ballOf(man, 'L')[0] - ballOf(man, 'R')[0]) > 0;
  return isLeftAhead ? { front: 'L', back: 'R' } : { front: 'R', back: 'L' };
}

/** How far off the floor the heel of a man on his toes comes as he sways, in metres. */
const RAISED = 0.055;
/** How far the soles of a man may creep on the floor before anyone sees, in metres. */
const CREEPS = 0.008;

describe.each(MEN)('the feet of $name', (man) => {
  describe.each(FACINGS)('facing %s', (facing) => {
    const stand = () => standUp(...(man === xiaoPang ? [xiaoPang, no6tna] as const : [no6tna, xiaoPang] as const), facing, FAR_APART);

    it.each([['fresh', 0], ['weary', 1]] as const)('carry him in his guard, the front one as good as flat and the heel behind a little off the floor: %s', (_, weariness) => {
      const { pass } = stand();
      man.tire(weariness);
      pass(1);
      const [front, back] = [[] as number[], [] as number[]];
      pass(A_WHILE, () => {
        const feet = feetOf(man);
        front.push(heelOf(man, feet.front)[1]);
        back.push(heelOf(man, feet.back)[1]);
      });
      man.tire(0);
      expect(Math.max(...front.map(Math.abs))).toBeLessThan(0.02);
      expect(Math.min(...back)).toBeGreaterThan(-0.002);
      expect(Math.max(...back)).toBeLessThan(RAISED);
    });

    it.each(['towards the other man', 'away from him'] as const)('stay where they land, and settle as they stood: %s', (way) => {
      const walk: Facing = (way === 'away from him') === (facing === 'right') ? 'left' : 'right';
      for (const held of [0.05, 0.15, 0.25, 0.35, 0.45, 0.55]) {
        const { pass } = stand();
        const soles = slides(man);
        pass(0.2);
        man.steer({ walk, crouch: false });
        pass(held, soles.see);
        man.steer({ walk: null, crouch: false });
        pass(0.4, soles.see);
        expect(soles.furthest, `held for ${held} s`).toBeLessThan(CREEPS);
        expect(heelOf(man, feetOf(man).back)[1], `held for ${held} s`).toBeLessThan(RAISED);
      }
    });
  });
});
