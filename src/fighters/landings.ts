import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import type { BodyPart } from '../character/body/body-part';
import { handsOf } from '../character/body/targets';
import { FACINGS, type Facing } from '../character/facing';
import { Touch } from '../character/touch';
import { BIND_JOINTS, type BodyBone } from '../character/rig/skeleton';
import { across, type Corner, type Zone } from '../fight/presence';
import { nearness, type Capsule } from '../geometry/capsule';
import type { Vec3 } from '../geometry/sdf';
import { isAt, letPass, matchOf, playing, toRound, type Plays } from './matches';
import { FRAME, no6tna, xiaoPang, type Man } from './men';

/** What a blow looks like in the pictures of a match, from the one it lands in until the two have parted, for tests. */

type Press = NonNullable<Plays['presses']>[number];
type Held = Omit<Plays, 'presses'>;
/** What somebody presses, each at its time in the round, and what he holds down meanwhile. */
export interface Script {
  presses?: Record<number, Press>;
  holds?: (time: number) => Held;
}

export const playedFrom = ({ presses = {}, holds = () => ({}) }: Script) => playing((time) => ({ ...holds(time), presses: Object.entries(presses).filter(([at]) => isAt(time, Number(at))).map(([, press]) => press) }));

/** When a blow is asked for, in seconds, and when the light one before it, for a man who is still bent from that. */
export const ASKED = 0.6;
const BEFORE = 0.3;

const towardsAt = (from: number, until: number) => (time: number): Held => (time >= from && time < until ? { walk: 'towards' } : {});
const low = (): Held => ({ crouch: true });
const inTheAir = (press: Press, after: number): Script & { nth: number } => ({ presses: { [ASKED]: 'jump', [ASKED + after]: press }, nth: 1 });

/** Every blow there is: what is pressed for it, which of the blows that land then it is, and how much further off they start. */
export const BLOWS = {
  'first light': { presses: { [ASKED]: 'light' }, nth: 1 },
  'second light': { presses: { [ASKED]: 'light', [ASKED + 0.25]: 'light' }, nth: 2 },
  'third light': { presses: { [ASKED]: 'light', [ASKED + 0.25]: 'light', [ASKED + 0.5]: 'light' }, nth: 3 },
  'low light': { presses: { [ASKED]: 'light' }, holds: low, nth: 1 },
  heavy: { presses: { [ASKED]: 'heavy' }, nth: 1 },
  'low heavy': { presses: { [ASKED]: 'heavy' }, holds: low, nth: 1 },
  'light on the way up': inTheAir('light', 0.1),
  'light on the way down': inTheAir('light', 0.4),
  'heavy from the air': { ...inTheAir('heavy', 0.2), holds: towardsAt(ASKED - 0.05, ASKED + 1), further: 0.6 },
  'special on the spot': { presses: { [ASKED]: 'special' }, nth: 1 },
  'special going in': { presses: { [ASKED]: 'special' }, holds: towardsAt(ASKED - 0.02, ASKED + 0.04), nth: 1 },
} as const satisfies Record<string, Script & { nth: number; further?: number }>;
export type BlowName = keyof typeof BLOWS;

const presses = (press: Press, at: number, holds?: Script['holds']): Script => ({ presses: { [ASKED + at]: press }, ...(holds && { holds }) });

/** What the other man is at. */
export const STATES = {
  standing: {},
  crouching: { holds: low },
  'walking in': { holds: towardsAt(0.4, 9) },
  'dashing in': presses('dash-towards', 0.02),
  'throwing a light': presses('light', 0.05),
  'winding up a heavy': presses('heavy', 0.1),
  'throwing a heavy': presses('heavy', -0.02),
  'at his special': presses('special', 0.04, towardsAt(ASKED + 0.02, ASKED + 0.08)),
  'bent from the blow before': {},
  'guarding high': { holds: () => ({ walk: 'away' }) },
  'guarding low': { holds: () => ({ walk: 'away', crouch: true }) },
} as const satisfies Record<string, Script>;
export type StateName = keyof typeof STATES;

/** How far apart they start, in metres. */
export const RANGES = { near: 0.9, middle: 1.25, far: 1.6 } as const;
export type RangeName = keyof typeof RANGES;

export interface Scene {
  corner: Corner;
  blow: BlowName;
  state: StateName;
  range: RangeName;
  side: Facing;
}

/** Two parts of them that are in each other. */
export interface Inside {
  /** How deep, in metres. */
  deep: number;
  mine: BodyBone;
  his: BodyBone;
  /** How many pictures after the one it lands in. */
  picture: number;
}

export interface Seen {
  zone: Zone;
  guarded: boolean;
  /** How far what he strikes with is off the other man in the picture it lands in, in metres. */
  misses: number;
  /** How many pictures later it is on him. */
  late: number;
  /** Whether a fist that lands on a head is on his face or comes down on top of it. */
  onHisFace: boolean | null;
  deepest: Inside;
  /** For how many pictures in a row they are too deep in each other at the most. */
  tooDeepFor: number;
}

/** The two are apart once there is so much between them, in metres, in so many pictures one after the other. One that isn't on him yet is watched until it is, and none for longer than so many. */
const PARTED = { by: 0.02, pictures: 4 };
const WATCHED = 60;

const MEN = [xiaoPang, no6tna] as const;

/** Some of him where a picture has it. */
export const shownOn = (man: Man, parts: readonly BodyPart[]): (Capsule & { bone: BodyBone })[] => parts.map(({ bone, from, to, fromRadius, toRadius }) => {
  const matrix = man.rig.carriedBy(bone).premultiply(man.toStage);
  const at = (point: Vec3): Vec3 => new Vector3(...point).applyMatrix4(matrix).toArray();
  return { bone, from: at(from), to: at(to), fromRadius, toRadius };
});
/** Where a joint of his is in a picture, wherever he has got to by then. */
export const jointOf = (man: Man, bone: BodyBone): Vector3 => new Vector3(...BIND_JOINTS[bone]).applyMatrix4(man.rig.carriedBy(bone)).applyMatrix4(man.toStage);
/** All there is of him: the hand he strikes with is as thick as its knuckles. */
export const allOf = (man: Man) => {
  const striking = man.strikesWith?.filter(({ bone }) => bone.startsWith('hand')) ?? [];
  return shownOn(man, [...man.flesh, ...striking, ...handsOf().filter(({ bone }) => bone !== striking[0]?.bone)]);
};

/** A match from the start of its round, a picture at a time. `landed` is the blow it is about, once it has. */
export function played({ corner, blow, state, range, side }: Scene, isRaw = false) {
  const { nth, further = 0, ...mine } = BLOWS[blow] as Script & { nth: number; further?: number };
  const isBent = state === 'bent from the blow before';
  const match = matchOf(corner, playedFrom(isBent ? { ...mine, presses: { [ASKED - BEFORE]: 'light', ...mine.presses } } : mine), playedFrom(STATES[state]));
  toRound(match, corner, { apart: RANGES[range] + further, side });
  const touch = isRaw ? null : new Touch(MEN);
  return {
    goOn: (): void => {
      touch?.release();
      letPass(match, FRAME);
      touch?.follow(FRAME);
    },
    /** The two are as the fight has them again. */
    stop: (): void => touch?.release(),
    landed: () => match.blows.filter(({ by }) => by === corner)[nth - 1 + (isBent ? 1 : 0)],
  };
}

/** What is seen of one blow of the man in `corner`, or nothing if it doesn't land. `isRaw` leaves out what brings the two together. */
export function seenOf(scene: Scene, isRaw = false): Seen | null {
  const { goOn, stop, landed } = played(scene, isRaw);
  for (let picture = 0; !landed(); picture++) {
    if (picture * FRAME > ASKED + 1.4) return null;
    goOn();
  }
  const [me, him] = [MEN[scene.corner], MEN[across(scene.corner)]];
  const { zone, guarded } = landed()!;
  const striking = me.strikesWith ?? [];
  const missesNow = (): number => Math.min(...shownOn(me, striking).flatMap((part) => allOf(him).map((other) => nearness(part, other).apart)));
  const misses = missesNow();
  const isFist = striking[0]?.bone.startsWith('hand');
  const onHisFace = isFist && zone === 'head' && !guarded ? meetsHisFace(shownOn(me, striking)[0]!, him) : null;
  let late = misses < CLOSE_ENOUGH ? 0 : Infinity;
  let deepest: Inside = { deep: 0, mine: 'hips', his: 'hips', picture: 0 };
  let [tooDeepFor, soFar] = [0, 0];
  for (let [picture, parted] = [0, 0]; picture < WATCHED && (late === Infinity || parted < PARTED.pictures); picture++) {
    if (late === Infinity && missesNow() < CLOSE_ENOUGH) late = picture;
    const now = nearestOf(me, him);
    if (-now.apart > deepest.deep) deepest = { deep: -now.apart, mine: now.mine, his: now.his, picture };
    soFar = -now.apart < CLOSE_ENOUGH ? 0 : soFar + 1;
    tooDeepFor = Math.max(tooDeepFor, soFar);
    parted = now.apart > PARTED.by ? parted + 1 : 0;
    goOn();
  }
  stop();
  return { zone, guarded, misses, late, onHisFace, deepest, tooDeepFor };
}

function nearestOf(me: Man, him: Man): { apart: number; mine: BodyBone; his: BodyBone } {
  let nearest = { apart: Infinity, mine: 'hips' as BodyBone, his: 'hips' as BodyBone };
  const others = allOf(him);
  for (const part of allOf(me)) for (const other of others) {
    const { apart } = nearness(part, other);
    if (apart < nearest.apart) nearest = { apart, mine: part.bone, his: other.bone };
  }
  return nearest;
}

/** Whether his knuckles are ahead of the middle of his skull, or right above it. */
function meetsHisFace(knuckles: Capsule, him: Man): boolean {
  const [skull] = him.partsIn('head');
  const back = him.rig.carriedBy('head').premultiply(him.toStage).invert();
  const at = new Vector3(...knuckles.from).lerp(new Vector3(...knuckles.to), 0.5).applyMatrix4(back);
  const { y, z } = at.sub(new Vector3(...skull!.from).lerp(new Vector3(...skull!.to), 0.5)).normalize();
  return z > 0.3 || y > 0.7;
}

/** How far off the other man a blow may be in the picture it lands in, and how deep in him anything of the one who throws it, in metres. */
const CLOSE_ENOUGH = 0.03;
/** No man jumps to where a blow lands. One that comes too suddenly for that is no further off than so many metres, gets there in so many pictures more, and nothing is in too deep any further or for longer than that. No more than this share of them are like that. */
const TOO_SUDDEN = { misses: 0.1, late: 10, deep: 0.15, pictures: 4, share: 0.08 };

/** All that the man in `corner` can throw, at a man who is at anything he can be at, from any distance, both ways round. */
export function everyBlowOf(corner: Corner): void {
  const blows = Object.keys(BLOWS) as BlowName[];
  const landings = blows.map((blow) => ({ blow, count: 0, tooSudden: 0 }));

  describe.each(landings)('$blow', (landing) => {
    it.each(Object.keys(STATES) as StateName[])('gets to the other man as it lands and neither stays inside the other: %s', (state) => {
      for (const range of Object.keys(RANGES) as RangeName[]) for (const side of FACINGS) {
        const seen = seenOf({ corner, blow: landing.blow, state, range, side });
        if (!seen) continue;
        const { misses, late, onHisFace, tooDeepFor, deepest: { deep, mine, his, picture } } = seen;
        landing.count++;
        if (late > 0 || tooDeepFor > 0) landing.tooSudden++;
        const where = `${range}, from the ${side}`;
        expect(misses, `${where}: how far off him it is`).toBeLessThan(TOO_SUDDEN.misses);
        expect(late, `${where}: how many pictures later it is on him`).toBeLessThanOrEqual(TOO_SUDDEN.late);
        expect(onHisFace, `${where}: whether it is on his face`).not.toBe(false);
        expect(deep, `${where}: his ${mine} in the other's ${his}, ${picture} pictures later`).toBeLessThan(TOO_SUDDEN.deep);
        expect(tooDeepFor, `${where}: for how many pictures his ${mine} is in the other's ${his}`).toBeLessThanOrEqual(TOO_SUDDEN.pictures);
      }
    });
  });

  // Or there would be nothing in the pictures to be wrong.
  it.each(landings)('$blow lands on somebody', ({ count }) => {
    expect(count).toBeGreaterThan(0);
  });

  it('hardly any of them comes too suddenly to be right on him as it lands and never in him', () => {
    const all = (of: 'count' | 'tooSudden') => landings.reduce((sum, landing) => sum + landing[of], 0);
    expect(all('tooSudden') / all('count')).toBeLessThan(TOO_SUDDEN.share);
  });
}
