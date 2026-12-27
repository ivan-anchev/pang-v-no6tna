import { Vector3, type Quaternion } from 'three';
import { describe, expect, it } from 'vitest';
import type { BodyBone } from '../character/rig/skeleton';
import { across, type Corner } from '../fight/presence';
import { STEP } from '../match/rules';
import { FLOOR, MEN, grabbing } from './matches';
import { bareFlesh, no6tna, xiaoPang, type Man } from './men';
import { MOVES as NO6TNAS } from './no6tna/motion';
import { ballOf, slides } from './soles';
import { MOVES as XIAO_PANGS } from './xiao-pang/motion';

/* What becomes of both men once one has thrown the other, from when he is rid of him until both are in their guards. */

const SIDES = ['left', 'right'] as const;
/** How far the middle between them is from the middle of the stage: in the open, and where there is next to no way for the other to go, in metres. */
const WHERE = { 'in the open': 0, 'near the end of the stage': FLOOR.limit - 0.7 };
const APART = 1;
/** How long after his back has hit the floor both of them are in their guards again, in seconds. */
const BOTH_UP = 1.4;

/** What turns about what, and how fast it does at the most, in radians a second: a kick straightens a knee about that fast. */
const JOINTS = [
  ['chest', 'hips'], ['head', 'chest'], ['upperArmL', 'chest'], ['upperArmR', 'chest'], ['forearmL', 'upperArmL'], ['forearmR', 'upperArmR'],
  ['thighL', 'hips'], ['thighR', 'hips'], ['shinL', 'thighL'], ['shinR', 'thighR'], ['footL', 'shinL'], ['footR', 'shinR'],
] as const satisfies readonly (readonly [BodyBone, BodyBone])[];
const TURNS = 42;
/** How far either may slide on the balls of his feet, in metres. */
const CREEPS = 0.03;
/** For how long neither of them is ever quite still, in seconds, and what counts as that, in metres. */
const STILL = { for: 0.12, by: 0.002 };
/** By when he has slid to a stop, from when he hits the floor, in seconds. */
const SLIDES_OUT = 0.75;

/** Two looks at them for each picture of a fast screen. */
const LOOKS = Math.round(1 / 120 / STEP);
const LOOK = LOOKS * STEP;

const both: readonly Man[] = [xiaoPang, no6tna];

describe.each(Object.entries(MEN))('Once %s is rid of the man he throws', (_, corner: Corner) => {
  const [thrower, thrown] = [both[corner]!, both[across(corner)]!];
  const { grips, beats, floor } = [XIAO_PANGS, NO6TNAS][corner]!.throws;
  /** When he is rid of him for good: Xiao Pang gets his man back once. */
  const isRid = beats.find((beat) => beat.is === 'bumps')?.at ?? grips.at(-1)!.until;

  describe.each(SIDES)('from the %s of him', (side) => {
    describe.each(Object.entries(WHERE))('%s', (_where, fromTheMiddle) => {
      /** Looks at them again and again from then until both are in their guards. */
      const watch = (see: (time: number) => void) => {
        const match = grabbing(corner, { apart: APART, side, middle: (side === 'left' ? 1 : -1) * fromTheMiddle });
        const from = match.phase.time;
        for (let step = 0; match.phase.time - from < floor + BOTH_UP; step++) {
          const time = match.phase.time - from;
          if (step % LOOKS === 0 && time >= isRid - LOOK) see(time);
          match.step();
        }
      };

      it('both move as people do', () => {
        const last = new Map<string, Quaternion>();
        const tooFast: string[] = [];
        watch((time) => {
          for (const man of both) for (const [bone, against] of JOINTS) {
            const [joint, now] = [`${man.name}'s ${bone}`, man.bentAt(bone, against)];
            const before = last.get(joint);
            last.set(joint, now);
            const turns = before ? before.angleTo(now) / LOOK : 0;
            if (turns > TURNS) tooFast.push(`${joint} at ${turns.toFixed(0)} after ${time.toFixed(3)} s`);
          }
        });
        expect(tooFast.join(', ')).toBe('');
      });

      it('neither slides on his feet', () => {
        const soles = both.map((man) => slides(man, [ballOf]));
        watch((time) => {
          soles[both.indexOf(thrower)]!.see();
          if (time > floor + SLIDES_OUT) soles[both.indexOf(thrown)]!.see();
        });
        for (const { furthest } of soles) expect(furthest).toBeLessThan(CREEPS);
      });

      it('neither ever stops dead on the way', () => {
        const placesOf = (man: Man) => bareFlesh(man, () => true).flatMap(({ from, to }) => [new Vector3(...from), new Vector3(...to)]);
        const looks = both.map(() => ({ at: [] as Vector3[], for: 0 }));
        watch((time) => {
          if (time > floor + SLIDES_OUT) return;
          both.forEach((man, i) => {
            const [look, now] = [looks[i]!, placesOf(man)];
            const moves = look.at.length === 0 || now.some((place, j) => place.distanceTo(look.at[j]!) > STILL.by);
            looks[i] = moves ? { at: now, for: 0 } : { at: look.at, for: look.for + LOOK };
            expect(looks[i]!.for, `${man.name} after ${time.toFixed(3)} s`).toBeLessThan(STILL.for);
          });
        });
      });
    });
  });
});
