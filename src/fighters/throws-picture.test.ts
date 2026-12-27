import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { across, type Corner } from '../fight/presence';
import { BIND_JOINTS, bindHandFrame } from '../character/rig/skeleton';
import { nearness, type Capsule } from '../geometry/capsule';
import type { Match } from '../match/match';
import { STEP } from '../match/rules';
import { ballOf, slides } from './soles';
import { MEN, isAt, matchOf, nobody, playing, toRound, until } from './matches';
import { NEAREST, bareFlesh, no6tna, xiaoPang, type Man } from './men';
import { MOVES as NO6TNAS } from './no6tna/motion';
import { MOVES as XIAO_PANGS } from './xiao-pang/motion';

const CORNERS = Object.entries(MEN);
const SIDES = ['left', 'right'] as const;
const GOES = 0.3;

/** By when his hand has got to the cloth, in seconds from the grab, and how far off it may be from then until he lets go, in metres. */
const CLOSES = 0.06;
const OFF_THE_CLOTH = 0.03;
/** How far any part of one may get into any of the other, in metres: about what flesh gives. */
const GIVES = 0.03;
/** An arm that flies past another may cut through it for so long, in seconds: a picture or two. */
const FLIES_PAST = 0.035;
const ARM = /^(upperArm|forearm|wristTwist)/;
/** How far he who throws may slide on the balls of his feet, in metres: he turns on them. */
const CREEPS = 0.015;
/** How far that elbow may come up past his shoulder, in metres, and how much the speed of any elbow may change from one look at them to the next, in metres a second: one that flips over does by 30 and more. */
const ELBOW_RISES = 0;
const JERKS = 12;
/** Two looks at them for each picture of a fast screen. */
const LOOKS = Math.round(1 / 120 / STEP);

/** How long after that one's back has hit the floor there is still something to see, in seconds. */
const LIES_THERE = 0.3;

/** Both his hands from the wrist to the knuckles, which are too small to be hit and so no part of his flesh. */
const handsOf = (man: Man): Capsule[] => (['L', 'R'] as const).map((side) => {
  const wrist = BIND_JOINTS[`hand${side}`];
  const knuckles = new Vector3(...wrist).addScaledVector(bindHandFrame(side).out, 0.09).toArray();
  return { from: man.onStage(`hand${side}`, wrist), to: man.onStage(`hand${side}`, knuckles), fromRadius: 0.035, toRadius: 0.04 };
});

const has = (match: Match, what: string) => match.happenings.some((news) => news.what === what);

describe.each(CORNERS)('%s throws the other man', (_, corner: Corner) => {
  const both: readonly Man[] = [xiaoPang, no6tna];
  const [thrower, thrown] = [both[corner]!, both[across(corner)]!];
  const { letsGo, floor } = [XIAO_PANGS, NO6TNAS][corner]!.throws;

  describe.each(SIDES)('from the %s of him', (side) => {
    describe.each([NEAREST, 0.95, 1.2])('%f m apart', (apart) => {
      const grab = () => {
        const match = matchOf(corner, playing((time) => ({ presses: isAt(time, GOES) ? ['light', 'heavy'] : [] })), nobody);
        toRound(match, corner, { apart, side });
        until(match, () => has(match, 'grabbed'), 1);
        return match;
      };
      /** Looks at them again and again from the grab until he lies there. */
      const watch = (match: Match, see: (time: number) => void) => {
        const from = match.phase.time;
        for (let step = 0; !has(match, 'slammed') || match.phase.time - from < floor + LIES_THERE; step++) {
          if (step % LOOKS === 0) see(match.phase.time - from);
          match.step();
        }
      };

      it('with his hand on the cloth until he lets go', () => {
        watch(grab(), (time) => {
          if (time < CLOSES || time > letsGo) return;
          expect(new Vector3(...thrower.whereIs('free-hand')).distanceTo(thrown.heldAt.at), `after ${time.toFixed(3)} s`).toBeLessThan(OFF_THE_CLOTH);
        });
      });

      it('with that elbow hanging below his shoulder, and no arm of either jerking about', () => {
        const free = thrower.rig.guards === 'L' ? 'R' : 'L';
        const elbows = () => [thrower, thrown].flatMap((man) => (['L', 'R'] as const).map((arm) => new Vector3(...bareFlesh(man, (bone) => bone === `forearm${arm}`)[0]!.from)));
        let [last, speeds]: [Vector3[], Vector3[]] = [[], []];
        watch(grab(), (time) => {
          if (time < letsGo) {
            const [upper] = bareFlesh(thrower, (bone) => bone === `upperArm${free}`);
            expect(upper!.to[1] - upper!.from[1], `after ${time.toFixed(3)} s`).toBeLessThan(ELBOW_RISES);
          }
          const now = elbows();
          const goes = last.map((from, i) => now[i]!.clone().sub(from).divideScalar(LOOKS * STEP));
          speeds.forEach((speed, i) => expect(goes[i]!.distanceTo(speed), `after ${time.toFixed(3)} s`).toBeLessThan(JERKS));
          [last, speeds] = [now, goes];
        });
      });

      it('without any of one going through any of the other', () => {
        const [his, others] = [thrower.flesh, thrown.flesh];
        const since = new Map<string, number>();
        watch(grab(), (time) => {
          const through = new Set<string>();
          const [one, other] = [thrower, thrown].map((man) => bareFlesh(man, () => true)) as [ReturnType<typeof bareFlesh>, ReturnType<typeof bareFlesh>];
          one.forEach((part, i) => other.forEach((against, j) => {
            const by = -nearness(part, against).apart;
            if (by <= GIVES) return;
            const [mine, its] = [his[i]!.bone, others[j]!.bone];
            const what = `${mine} in ${its}`;
            through.add(what);
            since.set(what, since.get(what) ?? time);
            expect(time - since.get(what)!, `${what} by ${by.toFixed(3)} m after ${time.toFixed(3)} s`).toBeLessThan(ARM.test(mine) && ARM.test(its) ? FLIES_PAST : 0);
          }));
          for (const what of since.keys()) if (!through.has(what)) since.delete(what);
        });
      });

      it('without a hand going into the head of the other', () => {
        watch(grab(), (time) => {
          for (const [man, other] of [[thrower, thrown], [thrown, thrower]] as const) {
            const heads = bareFlesh(other, (bone) => bone === 'head');
            for (const hand of handsOf(man)) for (const head of heads) expect(-nearness(hand, head).apart, `after ${time.toFixed(3)} s`).toBeLessThan(GIVES);
          }
        });
      });

      it('with his feet where he puts them', () => {
        const soles = slides(thrower, [ballOf]);
        watch(grab(), soles.see);
        expect(soles.furthest).toBeLessThan(CREEPS);
      });
    });
  });
});
