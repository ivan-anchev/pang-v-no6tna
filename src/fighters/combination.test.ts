import { describe, expect, it } from 'vitest';
import { FACINGS } from '../character/facing';
import type { MoveSet } from '../character/motion/move-set';
import { RANGE } from '../character/motion/range';
import type { Side } from '../character/rig/skeleton';
import { nearness } from '../geometry/capsule';
import { Man, NEAREST, bareFlesh, faceOff, no6tna, standUp, xiaoPang } from './men';
import { MOVES as NO6TNAS } from './no6tna/motion';
import { MOVES as XIAO_PANGS } from './xiao-pang/motion';

const FIGHTERS = [{ man: xiaoPang, moves: XIAO_PANGS, other: no6tna }, { man: no6tna, moves: NO6TNAS, other: xiaoPang }] as const;
/** What each quick punch of a combination is aimed at. */
const AIMED_AT = ['head', 'belly', 'head'] as const;
/** How far a fist may press into the other's flesh as it lands, and how much less far one may reach than another, in metres. */
const GIVES = 0.045;
const SAME = 0.04;
/** Long enough for one to be over. */
const OVER = 0.4;

const freeHand = (man: Man): Side => (man.rig.guards === 'L' ? 'R' : 'L');
const fistOf = (man: Man) => man.presence.strike?.shapes.at(-1)?.to;

/** Him with only one of his quick punches. */
const withOnly = (man: Man, moves: MoveSet, turn: number) => new Man(man.name, man.rig, { ...moves, acts: { ...moves.acts, light: [moves.acts.light[turn]!] } }, man.flesh);

describe.each(FIGHTERS)('the quick punches of $man.name', ({ man, moves, other }) => {
  describe.each(AIMED_AT.map((zone, turn) => ({ zone, turn })))('number $turn, at the $zone', ({ zone, turn }) => {
    it.each(FACINGS)('lands there and nowhere else from anywhere in reach, and goes round his arms, facing %s', (facing) => {
      const puncher = withOnly(man, moves, turn);
      const arm = new RegExp(`^(forearm|hand)${freeHand(puncher)}`);
      const furthest = RANGE.light.standing.onTheSpot - SAME;
      for (const share of [0, 0.5, 1]) {
        const apart = NEAREST + share * (furthest - NEAREST);
        const { hits, pass } = standUp(puncher, other, facing, apart);
        pass(0.1);
        puncher.press('light');
        let gap = Infinity;
        pass(OVER, () => {
          const flesh = bareFlesh(other);
          for (const part of bareFlesh(puncher, (bone) => arm.test(bone))) for (const his of flesh) gap = Math.min(gap, nearness(part, his).apart);
        });
        const where = `${apart.toFixed(2)} m apart`;
        expect(hits, where).toMatchObject([{ force: 'light' }]);
        // Right up close it can catch the arm he has up in front of him on its way.
        expect(share === 0 ? [zone, 'chest'] : [zone], where).toContain(hits[0]!.zone);
        expect(gap, where).toBeGreaterThan(-GIVES);
      }
    });
  });

  /** How high his fist is as each of the punches pressed at these times is furthest out, in metres. */
  const heights = (presses: readonly number[]) => {
    faceOff(man, other, 'right', 3);
    const reached = new Map<number, { out: number; height: number }>();
    let time = 0;
    for (const at of [...presses, presses.at(-1)! + OVER]) {
      for (; time < at; time += 1 / 240) {
        man.advance(1 / 240);
        const [fist, id] = [fistOf(man), man.presence.strike?.id];
        if (fist && id !== undefined && fist[0] > (reached.get(id)?.out ?? -Infinity)) reached.set(id, { out: fist[0], height: fist[1] });
      }
      if (at !== presses.at(-1)! + OVER) man.press('light');
    }
    return [...reached.values()].map(({ height }) => height);
  };

  it('differ when they follow each other: high, low, high', () => {
    const [first, second, third] = heights([0.1, 0.32, 0.54]);
    expect(second!).toBeLessThan(first! - 0.25);
    expect(third!).toBeGreaterThan(second! + 0.25);
  });

  it('start from the first again after a pause', () => {
    const [first, second] = heights([0.1, 1]);
    expect(second!).toBeCloseTo(first!, 1);
  });
});
