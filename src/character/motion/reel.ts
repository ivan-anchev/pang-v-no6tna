import { MathUtils } from 'three';
import type { Effect } from '../../fight/exchange';
import { isFromBelow, type Force, type Height, type Zone } from '../../fight/presence';
import type { Vec3 } from '../../geometry/sdf';
import { add } from '../../geometry/vec';
import type { Channel, PartialPose, Pose } from '../rig/pose';
import { movedForward } from '../rig/pose-space';
import type { Stance } from './act';
import { footsteps, type Course } from './courses';
import { guardOnChest } from './thrown-leg';
import type { Move } from './track';

/** The ways he can take a blow. The `shut` ones land on his guard. A sweep takes his feet from under him, one that lands while he is `aloft` costs him his jump, and after a `knockout` he stays down: another one for a blow to his head, his body and his legs, and one out of the air. */
export const REELS = ['head-light', 'head-heavy', 'body-light', 'body-heavy', 'legs-light', 'shut-light', 'shut-heavy', 'sweep', 'aloft', 'knockout-high', 'knockout-body', 'knockout-low', 'knockout-aloft'] as const;
export type ReelName = (typeof REELS)[number];
/** The ones that take him off his feet. */
type FallName = Extract<ReelName, 'sweep' | 'aloft' | `knockout-${string}`>;

/** A blow as he feels it. */
export interface Blow {
  zone: Zone;
  force: Force;
  height: Height;
  /** The way it was going, one metre long, as his poses see it: to his left, up, and the way he faces. */
  way: Vec3;
}

/** One that comes level from right in front of him. */
export const STRAIGHT_AT_HIM: Vec3 = [0, 0, -1];

/** When all of him lies on the floor, from where he can hurry to get up, and when he is back on his feet, in seconds from the blow: nobody can hit him before. */
export interface Down {
  liesFrom: number;
  downUntil: number;
}

/** He keeps his feet. */
const NEVER_DOWN: Down = { liesFrom: 0, downUntil: 0 };

/** What a blow does to him, all the way back to how he stood. */
export interface Reeling extends Move, Down {
  /** The moment of it that the pause at the blow is there to show, in seconds. Without one that ends once his head has gone far enough. */
  heldAt?: number | null;
}

export interface Reel {
  /** How far it throws him back, in metres. */
  push: number;
  /** All of him, from the blow until he is back as he was, `travel` metres further on. `way` is the way the blow was going, and `rise` how high off the floor he was, in metres. A fall also goes by what of the blow floors him. */
  create: (travel: number, way: Vec3, rise: number, floored?: Floored) => Reeling;
}

/** What of a blow a fall goes by: where it gets him, from where it comes, and whether there is a whole man behind it, who takes him off his feet himself. */
export interface Floored extends Pick<Blow, 'zone' | 'height'> {
  carried: boolean;
}

/** What floors him if nothing else is said. */
export const HIT_HIGH: Floored = { zone: 'head', height: 'high', carried: false };
export const KICKED_IN_THE_BELLY: Floored = { zone: 'belly', height: 'high', carried: false };
export const KNEED_FROM_BELOW: Floored = { zone: 'chest', height: 'rising', carried: false };

/** On his feet, and down. A fall is the same from either. */
export type Reels = Record<Exclude<ReelName, FallName>, Record<Exclude<Stance, 'airborne'>, Reel>> & Record<FallName, Reel>;

/** How each blow throws him about. */
const THROWS: Record<Force, 'light' | 'heavy'> = { light: 'light', medium: 'heavy', heavy: 'heavy' };

const KNOCKED_OUT_BY = { head: 'knockout-high', chest: 'knockout-body', belly: 'knockout-body', legs: 'knockout-low' } as const satisfies Record<Zone, ReelName>;

/** A light blow has too little behind it to throw a man who falls from it: he goes this share of the way, and drops where he is. */
const DROPS = 0.2;
const dropping = (reel: Reel): Reel => ({ ...reel, push: reel.push * DROPS });

export function reelFrom(reels: Reels, blow: Blow, stance: Stance, effect: Effect): Reel {
  const { push, create } = reelFor(reels, blow, stance, effect);
  const { zone, height } = blow;
  const floored: Floored = { zone, height, carried: 'sends' in effect || knocksOver(effect) };
  return { push, create: (travel, way, rise) => create(travel, way, rise, floored) };
}

const knocksOver = (effect: Effect): boolean => effect.kind === 'beaten' && !!effect.knocksOver;

function reelFor(reels: Reels, blow: Blow, stance: Stance, effect: Effect): Reel {
  if ('sends' in effect) return reels[effect.kind === 'beaten' ? 'knockout-aloft' : 'aloft'];
  if (knocksOver(effect)) return reels['knockout-aloft'];
  const falls = fallFrom(reels, blow, stance, effect.kind);
  if (falls) return blow.force === 'light' ? dropping(falls) : falls;
  const { zone, force } = blow;
  const held = stance === 'low' ? 'low' : 'standing';
  const thrown = effect.kind === 'reels' && effect.shoves ? 'heavy' : THROWS[force];
  if (effect.kind === 'guards') return reelNamed(reels, `shut-${thrown}`, held);
  if (zone === 'legs') return reelNamed(reels, 'legs-light', held);
  return reelNamed(reels, `${zone === 'head' ? 'head' : 'body'}-${thrown}`, held);
}

/** How it takes him off his feet, if it does. */
function fallFrom(reels: Reels, { zone, force, height }: Blow, stance: Stance, effect: Effect['kind']): Reel | null {
  if (effect === 'beaten') return stance === 'airborne' ? reels['knockout-aloft'] : reels[KNOCKED_OUT_BY[zone]];
  if (stance === 'airborne') return reels.aloft;
  if (effect === 'guards') return null;
  if (zone === 'legs') return effect === 'falls' || force === 'heavy' ? reels.sweep : null;
  // A heavy one from down there lifts him off his feet.
  return effect === 'falls' || (force === 'heavy' && isFromBelow(height)) ? reels.aloft : null;
}

export function reelNamed(reels: Reels, name: ReelName, stance: Exclude<Stance, 'airborne'>): Reel {
  return isFall(name) ? reels[name] : reels[name][stance];
}

const isFall = (name: ReelName): name is FallName => name === 'sweep' || name === 'aloft' || name.startsWith('knockout-');

/** A blow throws him about this long, in seconds. */
const THROWN_FOR = 0.1;

/** The same reeling, taking longer to get over: `seconds` in all, if it takes less than that. The blow itself throws him no slower. */
export function drawnOut<Kind extends Move>(reeling: Kind, seconds: number): Kind {
  if (seconds <= reeling.duration) return reeling;
  const rate = (reeling.duration - THROWN_FOR) / (seconds - THROWN_FOR);
  return { ...reeling, duration: seconds, sample: (time) => reeling.sample(time <= THROWN_FOR ? time : THROWN_FOR + (time - THROWN_FOR) * rate) };
}

/** Hips this low, in metres, are where every fall takes them, whatever he fell from. */
const ON_THE_FLOOR = 0.22;
/** How often to look for when they get there, in seconds. */
const LOOKS = 0.02;

/** The same fall for a man it finds `lower` metres nearer the floor than on his feet: his hips go down from there and never come up to where a standing man's would be. */
export function fromLower(fall: Reeling, standing: number, lower: number): Reeling {
  let lands = 0;
  while (lands < fall.duration && fall.sample(lands).hips[1] > ON_THE_FLOOR) lands += LOOKS;
  const share = Math.max(0, 1 - lower / (standing - ON_THE_FLOOR));
  const nearer = (height: number) => (height > ON_THE_FLOOR ? ON_THE_FLOOR + (height - ON_THE_FLOOR) * share : height);
  return { ...fall, sample: (time) => {
    const pose = fall.sample(time);
    if (time >= lands) return pose;
    const down: Vec3 = [0, nearer(pose.hips[1]) - pose.hips[1], 0];
    return { ...pose, hips: add(pose.hips, down), wristL: add(pose.wristL, down) };
  } };
}

/** How long a man who comes down on his back at full speed slides on over the stone, in seconds. */
const SLIDES_FOR = 0.32;

/** The same fall for a man who goes on for so many `metres` over the floor from when he hits it, at `down`. */
export const slidingOn = (fall: Reeling, down: number, metres: number): Reeling => ({
  ...fall, travel: fall.travel + metres,
  sample: (time) => movedForward(fall.sample(time), metres * (1 - (1 - MathUtils.clamp((time - down) / SLIDES_FOR, 0, 1)) ** 2)),
});

/** What a blow of full strength adds to how he stands: one straight at him, one going to his left, and one from above. One the other way does the opposite. */
export interface Knock {
  straight: PartialPose;
  across?: PartialPose;
  down?: PartialPose;
}

/** With his hips no higher than this over where they are in his guard, in metres, he has a foot on the floor. */
export const ON_HIS_FEET = 0.05;

/** Whichever way a heavy sends his head, it knocks the breath out of him, and any smoke he has in him with it. */
export const OUT_OF_BREATH: PartialPose = { mouth: [0, 0.8, 0.3] };

/** `base` as a blow that goes `way` leaves it. Only what the knock names is in it. */
export function knocked(base: Pose, { straight, across = {}, down = {} }: Knock, [toLeft, up, ahead]: Vec3): PartialPose {
  const parts = [[straight, -ahead], [across, toLeft], [down, -up]] as const;
  const named = new Set(parts.flatMap(([part]) => Object.keys(part) as Channel[]));
  return Object.fromEntries([...named].map((channel) => {
    const along = (axis: 0 | 1 | 2) => parts.reduce((sum, [part, share]) => sum + share * (part[channel]?.[axis] ?? 0), base[channel][axis]);
    return [channel, [along(0), along(1), along(2)]];
  }));
}

/** One step back on the way: which foot, when, how much of the way it has gone by then, and how high it is carried, in metres. */
export interface Stagger {
  foot: 'footL' | 'footR';
  from: number;
  to: number;
  share: number;
  lift: number;
}

/** His feet as they catch him, `travel` metres in all. */
export function staggering(base: Pose, travel: number, steps: readonly Stagger[]): Record<'footL' | 'footR', Course> {
  const stepsOf = (foot: 'footL' | 'footR') => footsteps(base[foot], steps.filter((step) => step.foot === foot).map(({ from, to, share, lift }) => {
    const [x, y, z] = base[foot];
    return { from, to, lift, at: [x, y, z + share * travel] };
  }));
  return { footL: stepsOf('footL'), footR: stepsOf('footR') };
}

/** Thrown further than this, in metres, two steps would leave a leg behind: he runs back under himself. */
const FAR = 0.68;
const RUNS_BACK: readonly Stagger[] = [
  { foot: 'footR', from: 0.02, to: 0.12, share: 0.6, lift: 0.04 }, { foot: 'footL', from: 0.06, to: 0.18, share: 0.62, lift: 0.045 },
  { foot: 'footR', from: 0.16, to: 0.27, share: 1.06, lift: 0.04 }, { foot: 'footL', from: 0.22, to: 0.35, share: 1, lift: 0.045 },
  { foot: 'footR', from: 0.4, to: 0.51, share: 1, lift: 0.02 },
];

/** The same for a blow that may send him anywhere: in these `steps`, or in more of them if it is far. */
export const caughtUp = (base: Pose, travel: number, steps: readonly Stagger[]) => staggering(base, travel, Math.abs(travel) > FAR ? RUNS_BACK : steps);

/** `move` with the hand he guards with going wherever his chest does, moved by `off` as his chest sees it. A blow that takes him off his feet says how long he is `down`. */
export function withHandOnChest(base: Pose, move: Move, off: Course, down = NEVER_DOWN): Reeling {
  return { ...move, sample: (time) => guardOnChest(move.sample(time), base, off(time)), ...down };
}
