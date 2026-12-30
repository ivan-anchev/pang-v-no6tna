// @module-tag slow
import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { across, type Corner } from '../fight/presence';
import { BIND_JOINTS, bindHandFrame } from '../character/rig/skeleton';
import { nearness, type Capsule } from '../geometry/capsule';
import type { Match } from '../match/match';
import { STEP } from '../match/rules';
import { ballOf, slides } from './soles';
import { FLOOR, MEN, grabbing, letPass, until } from './matches';
import { NEAREST, bareFlesh, no6tna, xiaoPang, type Man } from './men';
import { MOVES as NO6TNAS } from './no6tna/motion';
import { MOVES as XIAO_PANGS } from './xiao-pang/motion';

const CORNERS = Object.entries(MEN);
const SIDES = ['left', 'right'] as const;

/** By when a hand has got to what it holds, in seconds, and how far off that it may be from then until it lets go, in metres. */
const CLOSES = 0.02;
const OFF_IT = 0.03;
/** How far any part of one may get into any of the other, in metres, and how much further for a moment as they grab and hit each other: clothes and flesh give. */
const GIVES = 0.05;
const GIVES_BRIEFLY = { by: 0.1, for: 0.08 };
/** What closes round an ankle, and how far into it. */
const HOLDS = { with: /^(wristTwist|forearm)/, what: /^(foot|shin)/, by: 0.07 };
/** How far any part of either may be under the paving, in metres. */
const SINKS = 0.03;
/** How far he who throws may slide on the balls of his feet, in metres: he turns on them. */
const CREEPS = 0.03;
/** How fast the speed of a man nobody touches changes, in metres a second squared: down by more than a real fall, or he would hang there for ages, and along by next to nothing. */
const FALLS = { least: 9, most: 26 };
const DRIFTS = 9;
/** From how far off the other man on nobody touches him, in metres. */
const FREE_OF_HIM = 0.12;
/** For how long he falls like that at the least, in seconds. */
const FALLS_FREE = 0.15;
/** How far from the other man he comes to rest, and how far he slides on his back before he does, in metres. */
const FLIES = { least: 3, most: 4.6 };
const SCRAPES = 0.5;
/** By when that is over, from when he hits the floor, in seconds. */
const SLIDES_OUT = 0.75;
/** No part of a man who lies flat on his back is higher off the floor than this, but for a knee, in metres. */
const FLAT = 0.4;
/** How far apart they are as he grabs him, and whether that is near the end of the stage, with next to no way for the other to go, in metres. */
const CASES = [
  { apart: NEAREST, where: 'in the open' }, { apart: 0.95, where: 'in the open' }, { apart: 1.2, where: 'in the open' },
  { apart: 1, where: 'near the end of the stage' },
] as const;
const FROM_THE_END = 0.7;
/** Two looks at them for each picture of a fast screen. */
const LOOKS = Math.round(1 / 120 / STEP);
const LOOK = LOOKS * STEP;

/** Both his hands from the wrist to the knuckles, which are too small to be hit and so no part of his flesh. */
const handsOf = (man: Man): Capsule[] => (['L', 'R'] as const).map((side) => {
  const wrist = BIND_JOINTS[`hand${side}`];
  const knuckles = new Vector3(...wrist).addScaledVector(bindHandFrame(side).out, 0.09).toArray();
  return { from: man.onStage(`hand${side}`, wrist), to: man.onStage(`hand${side}`, knuckles), fromRadius: 0.035, toRadius: 0.04 };
});

const allOf = (man: Man): Capsule[] => bareFlesh(man, () => true);
const lowestOf = ({ from, to, fromRadius, toRadius }: Capsule) => Math.min(from[1] - fromRadius, to[1] - toRadius);
const hipsOf = (man: Man) => new Vector3(...man.onStage('hips', BIND_JOINTS.hips));
const has = (match: Match, what: string) => match.happenings.some((news) => news.what === what);

describe.each(CORNERS)('%s throws the other man', (_, corner: Corner) => {
  const both: readonly Man[] = [xiaoPang, no6tna];
  const [thrower, thrown] = [both[corner]!, both[across(corner)]!];
  const { grips, floor } = [XIAO_PANGS, NO6TNAS][corner]!.throws;
  const flies = grips.at(-1)!.until;

  describe.each(SIDES)('from the %s of him', (side) => {
    describe.each(CASES)('$apart m apart $where', ({ apart, where }) => {
      const isOpen = where === 'in the open';
      const middle = isOpen ? 0 : (side === 'left' ? 1 : -1) * (FLOOR.limit - FROM_THE_END);
      const grab = () => grabbing(corner, { apart, side, middle });
      /** Looks at them again and again from the grab until he has slid to a stop. */
      const watch = (match: Match, see: (time: number) => void) => {
        const from = match.phase.time;
        for (let step = 0; match.phase.time - from < floor + SLIDES_OUT; step++) {
          if (step % LOOKS === 0) see(match.phase.time - from);
          match.step();
        }
        expect(has(match, 'slammed')).toBe(true);
      };

      it('with his hand on what it has hold of until he lets go', () => {
        watch(grab(), (time) => {
          const grip = grips.find(({ from, until }) => time > from + CLOSES && time < until);
          if (grip) expect(new Vector3(...thrower.whereIs('free-hand')).distanceTo(thrown.heldAt(grip.by).at), `${grip.by} after ${time.toFixed(3)} s`).toBeLessThan(OFF_IT);
        });
      });

      it('without any of one going through any of the other', () => {
        const since = new Map<string, number>();
        watch(grab(), (time) => {
          const deep = new Set<string>();
          const others = allOf(thrown);
          allOf(thrower).forEach((part, i) => others.forEach((against, j) => {
            const by = -nearness(part, against).apart;
            const [mine, its] = [thrower.flesh[i]!.bone, thrown.flesh[j]!.bone];
            if (by <= (HOLDS.with.test(mine) && HOLDS.what.test(its) ? HOLDS.by : GIVES)) return;
            const what = `${mine} in ${its}`;
            deep.add(what);
            since.set(what, since.get(what) ?? time);
            const says = `${what} by ${by.toFixed(3)} m after ${time.toFixed(3)} s`;
            expect(by, says).toBeLessThan(GIVES_BRIEFLY.by);
            expect(time - since.get(what)!, says).toBeLessThan(GIVES_BRIEFLY.for);
          }));
          for (const what of since.keys()) if (!deep.has(what)) since.delete(what);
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

      it('and leaves him flat on his back, once he has slid to a stop, if that wins the round', () => {
        const match = grab();
        match.health[across(corner)] = 1;
        until(match, () => match.phase.name === 'over', 4);
        letPass(match, 4);
        const lies = hipsOf(thrown);
        for (const part of bareFlesh(thrown, (bone) => /^(hips|chest|head)/.test(bone))) expect(Math.max(part.from[1], part.to[1])).toBeLessThan(FLAT);
        letPass(match, 1);
        expect(hipsOf(thrown).distanceTo(lies)).toBeLessThan(0.001);
      });

      it('with nobody under the paving', () => {
        watch(grab(), (time) => {
          for (const man of both) allOf(man).forEach((part, i) => expect(lowestOf(part), `${man.name}'s ${man.flesh[i]!.bone} after ${time.toFixed(3)} s`).toBeGreaterThan(-SINKS));
        });
      });

      it('in real arcs, down which he falls as fast as anybody', () => {
        let looks: { at: Vector3; isFree: boolean }[] = [];
        let falls = 0;
        watch(grab(), (time) => {
          if (time < flies || time > floor) return;
          const others = allOf(thrower);
          const isFree = allOf(thrown).every((part) => others.every((against) => nearness(part, against).apart > FREE_OF_HIM));
          looks = [...looks, { at: hipsOf(thrown), isFree }].slice(-3);
          if (looks.length < 3 || looks.some((look) => !look.isFree)) return;
          const [before, now, after] = looks.map(({ at }) => at) as [Vector3, Vector3, Vector3];
          const pull = after.clone().add(before).addScaledVector(now, -2).divideScalar(LOOK ** 2);
          expect(-pull.y, `down after ${time.toFixed(3)} s`).toBeGreaterThan(FALLS.least);
          expect(-pull.y, `down after ${time.toFixed(3)} s`).toBeLessThan(FALLS.most);
          expect(Math.hypot(pull.x, pull.z), `along after ${time.toFixed(3)} s`).toBeLessThan(DRIFTS);
          falls++;
        });
        expect(falls * LOOK).toBeGreaterThan(FALLS_FREE);
      });

      it.runIf(isOpen)('metres away, where he slides to a stop on his back', () => {
        const match = grab();
        const slid: number[] = [];
        let last = hipsOf(thrown);
        watch(match, () => {
          const now = hipsOf(thrown);
          if (match.happenings.at(-1)?.what === 'scraped') slid.push(now.distanceTo(last));
          last = now;
        });
        const far = hipsOf(thrower).distanceTo(last);
        expect(far).toBeGreaterThan(FLIES.least);
        expect(far).toBeLessThan(FLIES.most);
        expect(slid.reduce((all, each) => all + each, 0)).toBeGreaterThan(SCRAPES);
      });

      it('with his feet where he puts them', () => {
        const soles = slides(thrower, [ballOf]);
        watch(grab(), soles.see);
        expect(soles.furthest).toBeLessThan(CREEPS);
      });
    });
  });
});
