import { describe, expect, it } from 'vitest';
import { FACINGS, TOWARDS, type Facing } from '../character/facing';
import { BIND_JOINTS, type Side } from '../character/rig/skeleton';
import type { Vec3 } from '../geometry/sdf';
import { A_WHILE, no6tna, standUp, xiaoPang, type Man } from './men';

const MEN = [xiaoPang, no6tna] as const;
const SIDES = ['L', 'R'] as const satisfies readonly Side[];
const FAR_APART = 2.4;

/** The ends of his sole on the stage. */
const heelOf = (man: Man, side: Side): Vec3 => man.onStage(`foot${side}`, [BIND_JOINTS[`toes${side}`][0], 0, -0.075]);
const ballOf = (man: Man, side: Side): Vec3 => man.onStage(`toes${side}`, [BIND_JOINTS[`toes${side}`][0], 0, 0.11]);

/** His foot nearer the other man, and the one behind it. */
function feetOf(man: Man): { front: Side; back: Side } {
  const isLeftAhead = TOWARDS[man.facing] * (ballOf(man, 'L')[0] - ballOf(man, 'R')[0]) > 0;
  return isLeftAhead ? { front: 'L', back: 'R' } : { front: 'R', back: 'L' };
}

/** How far off the floor the heel of a man on his toes comes as he sways, in metres. */
const RAISED = 0.055;
/** Metres an end of a sole may be off the floor and still touch it, and slide along it before anyone sees. */
const [TOUCHES, CREEPS] = [0.002, 0.008];

/** The furthest any end of his soles slides while it is on the floor, picture by picture. */
function slides(man: Man) {
  const put = new Map<string, Vec3>();
  let furthest = 0;
  return {
    see: () => SIDES.forEach((side) => [heelOf, ballOf].forEach((endOf) => {
      const [key, at] = [`${side} ${endOf.name}`, endOf(man, side)];
      if (at[1] > TOUCHES) return void put.delete(key);
      const from = put.get(key) ?? at;
      put.set(key, from);
      furthest = Math.max(furthest, Math.hypot(at[0] - from[0], at[2] - from[2]));
    })),
    get furthest() { return furthest; },
  };
}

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
