import type { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { FACINGS } from '../character/facing';
import type { Side } from '../character/rig/skeleton';
import { Touch } from '../character/touch';
import type { Zone } from '../fight/presence';
import { nearness } from '../geometry/capsule';
import { ASKED, BLOWS, RANGES, STATES, allOf, jointOf, played, playedFrom, shownOn, type RangeName, type Scene, type StateName } from './landings';
import { MEN, letPass, matchOf, toRound } from './matches';
import { FRAME, no6tna, xiaoPang } from './men';

/*
 * No6tna's kick at the head needs room for the leg to open. Where the other man is too near for that, the fight lands it with the shin still
 * folded, and the pictures have a knee in his belly instead. From wherever the foot gets to him it is the kick it always was.
 */

/** How far his knee is bent as the fight has a kick land there was no room for, at the least, and one there was room for, at the most, in radians: a head is up out of the way of the leg. */
const NO_ROOM = { atHisHead: 1.6, underIt: 1.15 };
const ROOM = { atHisHead: 1.3, underIt: 1 };
/** The shin of a knee hangs: so much further down than the knee is the ankle, and no more than so much further ahead, with the thigh no lower in front than so much, in metres. */
const HANGS = { under: 0.3, ahead: 0.05, thigh: 0.13 };
/** How far from the other man the leg may be as a knee lands in his belly, in metres, and while it holds them: a blow of his own that lands at the same time drives them apart. */
const IN_HIS_BELLY = { lands: 0.04, held: 0.13 };
/** The foot of a kick is so much higher than the knee, in metres, with that no further bent than this, in radians. */
const [OUT, OPEN] = [0.15, 1.5];
/** A foot is in the air when its ankle is higher than this, in metres, and it is watched for so long after the pause at the blow, in seconds. */
const [IN_THE_AIR, WATCHED] = [0.3, 0.6];
/** How long after his kick a light is asked for that gets to him before it lands, in seconds, and how much further up his leg goes from that at the most, in metres. */
const STOPS_IT = { 'first light': [-0.02, 0], 'low light': [0, 0.03, 0.06, 0.08, 0.1, 0.12] } as const;
const NO_HIGHER = 0.05;

interface Leg {
  /** How far his knee is bent, in radians. */
  bent: number;
  /** How far the knee is up over his hip, and the ankle under the knee and ahead of it, in metres. */
  raised: number;
  hangs: number;
  swungOut: number;
  isInTheAir: boolean;
  offHim: number;
}

/** The leg he kicks with, in this picture. */
function legNow(side: Side): Leg {
  const [hip, knee, ankle] = [`thigh${side}`, `shin${side}`, `foot${side}`].map((bone) => jointOf(no6tna, bone as `thigh${Side}`)) as [Vector3, Vector3, Vector3];
  const leg = shownOn(no6tna, no6tna.flesh.filter(({ bone }) => bone === `thigh${side}` || bone === `shin${side}`));
  const him = allOf(xiaoPang);
  return {
    bent: knee.clone().sub(hip).angleTo(ankle.clone().sub(knee)),
    raised: knee.y - hip.y,
    hangs: knee.y - ankle.y,
    swungOut: (ankle.x - knee.x) * Math.sign(xiaoPang.place - no6tna.place),
    isInTheAir: ankle.y > IN_THE_AIR,
    offHim: Math.min(...leg.flatMap((part) => him.map((other) => nearness(part, other).apart))),
  };
}

interface Kick {
  zone: Zone;
  /** The leg in every picture of the pause at it, and in every one after that. */
  held: Leg[];
  after: Leg[];
}

/** What there is to see of it, or nothing if it doesn't land. `isRaw` has it as the fight does. */
function kickOf(scene: Scene, isRaw: boolean): Kick | null {
  const { goOn, stop, landed } = played(scene, isRaw);
  const side: Side = scene.side === 'left' ? 'R' : 'L';
  const [held, after]: [Leg[], Leg[]] = [[], []];
  for (let time = 0; time < ASKED + 1.2 && after.length * FRAME < WATCHED; time += FRAME) {
    goOn();
    if (landed()) (xiaoPang.isHeld ? held : after).push(legNow(side));
  }
  stop();
  return landed() ? { zone: landed()!.zone, held, after } : null;
}

const KICKS = FACINGS.flatMap((side) => (Object.keys(RANGES) as RangeName[]).flatMap((range) => (Object.keys(STATES) as StateName[]).flatMap((state) => {
  const scene: Scene = { corner: MEN.No6tna, blow: 'heavy', state, range, side };
  const fight = kickOf(scene, true);
  if (!fight) return [];
  const at = fight.zone === 'head' ? 'atHisHead' : 'underIt';
  const { bent } = fight.held[0]!;
  return [{ what: `${state}, ${range}, from the ${side}`, seen: kickOf(scene, false)!, bent, hasNoRoom: bent > NO_ROOM[at], hasRoom: bent < ROOM[at] }];
})));

describe('his kick at the head, at a man who has come too near for it', () => {
  const kicks = KICKS.filter(({ hasNoRoom }) => hasNoRoom);

  it('comes to that from either side', () => {
    for (const side of FACINGS) expect(kicks.filter(({ what }) => what.endsWith(side)).length).toBeGreaterThan(0);
  });

  it.each(kicks)('is a knee in him with the shin hanging from it for as long as it holds them: $what', ({ seen: { held } }) => {
    expect(held[0]!.offHim).toBeLessThan(IN_HIS_BELLY.lands);
    for (const { raised, hangs, swungOut, offHim } of held) {
      expect(raised).toBeGreaterThan(-HANGS.thigh);
      expect(hangs).toBeGreaterThan(HANGS.under);
      expect(swungOut).toBeLessThan(HANGS.ahead);
      expect(offHim).toBeLessThan(IN_HIS_BELLY.held);
    }
  });

  it.each(kicks)('comes straight down from there, without swinging the shin out: $what', ({ seen: { after } }) => {
    for (const { swungOut } of after.filter(({ isInTheAir }) => isInTheAir)) expect(swungOut).toBeLessThan(HANGS.ahead);
  });
});

describe('his kick at the head, with room for it', () => {
  it.each(KICKS.filter(({ hasRoom }) => hasRoom))('lands with the leg out and the foot up there: $what', ({ seen: { held: [lands] } }) => {
    expect(lands!.hangs).toBeLessThan(-OUT);
    expect(lands!.bent).toBeLessThan(OPEN);
  });
});

describe('his kick at the head, when a light gets to him first', () => {
  const footOf = (side: Side): number => jointOf(no6tna, `foot${side}`).y;

  /** How high his foot is as that lands, and at the highest after it, in metres. */
  function stoppedKick(side: (typeof FACINGS)[number], by: keyof typeof STOPS_IT, later: number): { was: number; highest: number } {
    const match = matchOf(MEN.No6tna, playedFrom(BLOWS.heavy), playedFrom({ ...BLOWS[by], presses: { [ASKED + later]: 'light' } }));
    toRound(match, MEN.No6tna, { apart: RANGES.near, side });
    const touch = new Touch([xiaoPang, no6tna]);
    const heights: number[] = [];
    for (let time = 0; time < ASKED + 1; time += FRAME) {
      touch.release();
      letPass(match, FRAME);
      touch.follow(FRAME);
      if (match.blows.length > 0) heights.push(footOf(side === 'left' ? 'R' : 'L'));
    }
    touch.release();
    expect(match.blows[0]!.by).toBe(MEN['Xiao Pang']);
    return { was: heights[0]!, highest: Math.max(...heights) };
  }

  const stopped = FACINGS.flatMap((side) => (Object.keys(STOPS_IT) as (keyof typeof STOPS_IT)[]).flatMap((by) => STOPS_IT[by].map((later) => ({ side, by, later }))));

  it.each(stopped)('comes down from where it is, from the $side, by a $by $later s later', ({ side, by, later }) => {
    const { was, highest } = stoppedKick(side, by, later);
    expect(highest).toBeLessThan(was + NO_HIGHER);
  });
});
