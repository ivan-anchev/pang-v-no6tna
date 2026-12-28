import { smoothstep, type Vec3 } from '../../../../geometry/sdf';
import { combinePoses, type PartialPose, type Pose } from '../../../../character/rig/pose';
import { further } from '../../../../character/rig/pose-space';
import { nothingFor, stepsInto, type Act, type Addition } from '../../../../character/motion/act';
import { footsteps, MOST_HURRIED, type OnItsWay } from '../../../../character/motion/courses';
import { FEELS_THE_FLOOR } from '../../../../character/motion/flight';
import { atTempo, stridesAtPace } from '../../../../character/motion/pace';
import { RANGE, strikesFrom } from '../../../../character/motion/range';
import type { Planted } from '../../../../character/motion/stride';
import { ThrownLeg, guardOnChest, type LegKey } from '../../../../character/motion/thrown-leg';
import { courseThrough, createMove, type Key, type Move } from '../../../../character/motion/track';
import { GUARD } from '../guard';
import { FLYING_KICK, HIGH_KICK, JUMP, SWEEP } from '../timing';
import { kneeing } from './knee-for-a-kick';
import { CROUCHED, TUCKED } from './stances';

/** When his foot lands on the other man, and when he is back in his guard, in seconds, as both kicks are drawn. How fast they go is in `timing.ts`. */
export const LANDS = 0.4;
const DURATION = 0.8;

/** His leg on its way to the other man's head: drawn up behind him, the knee past his hip, the shin snapped out over it, and home the same way. */
const HIGH_UP: readonly LegKey[] = [
  { time: 0.095, share: 0, ankle: [-0.02, -0.76, -0.36], turn: [0.7, -0.7, 0] },
  { time: 0.19, share: 0.85, ankle: [-0.08, -0.6, -0.42], turn: [0.75, -0.5, 0] },
  { time: 0.27, share: 1, ankle: [-0.3, -0.2, -0.22], turn: [0.8, -0.1, 0] },
  { time: 0.325, share: 1, ankle: [-0.36, 0.08, 0.12], turn: [0.95, 0.3, 0] },
  { time: LANDS, share: 1, ankle: [0.02, 0.62, 0.578], turn: [1.1, 1.15, 0] },
];
const HIGH_HOME: readonly LegKey[] = [
  { time: 0.44, share: 1, ankle: [0.08, 0.61, 0.57], turn: [1.1, 1.2, 0] },
  { time: 0.53, share: 1, ankle: [-0.12, 0.02, 0.3], turn: [0.8, 0.6, 0] },
  { time: 0.62, share: 0.8, ankle: [-0.1, -0.5, -0.05], turn: [0.5, -0.2, 0] },
  { time: 0.71, share: 0, ankle: [-0.06, -0.8, -0.3], turn: [0.4, -0.7, 0] },
];

/** When his front foot is down from the first of its two steps, as drawn. */
const TA = 0.115;
/** How far ahead a foot comes down at the soonest, by where it is and how fast it goes. */
const comesDown = (foot: Vec3 | OnItsWay): number => ('speed' in foot ? foot.at[2] + Math.max(0, foot.speed[2]) * TA / MOST_HURRIED : foot[2]);

/** What of a kick is his own way with it: how he turns away for it, how the rest of him is as it lands, and how the leg and he come home. What gets his foot there is the same each time. */
export interface KickStyle {
  coils: PartialPose;
  thrown: PartialPose;
  /** Where the leg goes from where it has landed. */
  home: readonly LegKey[];
  /** What goes with that, where he has come to `distance` metres further forward. */
  through: (hipsAt: HipsAt) => readonly Key[];
}
/** Where his hips are after so much of his way, so far up from his guard and ahead of where that takes them. */
type HipsAt = (share: number, up: number, ahead?: number) => Vec3;

/** Ta-tam: the front foot steps twice, turning out as it lands the second time, and he goes over it hips first, all the way until they are above it. */
const highKick = ({ coils, thrown, home, through }: KickStyle) => (distance: number, planted: Planted = {}): Move => {
  const leg = new ThrownLeg([...HIGH_UP, ...home]);
  const { hips: [x, height, z], footL, footR } = GUARD;
  const hipsAt: HipsAt = (share, up, ahead = 0) => [x, height + up, z + ahead + share * distance];
  const setsOut = planted.footL ?? footL;
  // It never comes back on the way in.
  const between = Math.max(distance * 0.45, distance > 0 ? Math.min(distance, comesDown(setsOut) - footL[2]) : -Infinity);
  const steps = {
    footL: footsteps(setsOut, [{ from: 0.015, to: TA, at: further(footL, between), lift: 0.06 }, { from: 0.145, to: 0.25, at: further(footL, distance), lift: 0.07 }]),
    footR: footsteps(planted.footR ?? footR, [{ from: 0.2, to: 0.6, at: further(footR, distance), lift: 0 }]),
  };
  const trunk = createMove(GUARD, DURATION, [
    { time: 0.07, pose: { hips: hipsAt(0.12, -0.035, 0.02), torsoTurn: [0.1, -0.2, 0.02] } },
    { time: 0.17, pose: { hips: hipsAt(0.5, -0.01, 0.03) } },
    { time: 0.21, pose: { footTurnL: [0.3, 0.25, 0.05], ...coils } },
    { time: 0.3, pose: { hips: hipsAt(0.96, -0.02, 0.15), hipsTurn: [-0.05, 0.3, -0.2], torsoTurn: [0.02, 0.05, -0.16], neckTurn: [0.04, 0.05, 0.08], headTurn: [0, -0.1, 0.08], face: [0.7, 0, 0] } },
    { time: LANDS, pose: {
      hips: hipsAt(1, 0.012, 0.315), hipsTurn: [-0.1, 1.05, -0.46], headTurn: [0, -0.55, 0.16], footTurnL: [0.42, 1.25, 0], face: [1, 0.1, 0], ...thrown,
    } },
    ...through(hipsAt),
    { time: 0.72, pose: { hips: hipsAt(1, -0.045), footTurnL: [0.12, -0.05, 0.06], face: [0.2, 0, 0] } },
  ], distance, steps);
  const tucked = courseThrough([[0.05, [0, 0, 0]], [0.3, [0.02, 0.03, -0.05]], [0.5, [0.02, 0.03, -0.05]], [0.74, [0, 0, 0]]]);
  const knee = kneeing(DURATION, distance, steps);
  return { ...trunk, sample: (time, isCramped = false) => (isCramped ? knee(time) : leg.throwIn(guardOnChest(trunk.sample(time), GUARD, tucked(time)), time)) };
};

const HIGH_STYLE: KickStyle = {
  coils: { hipsTurn: [0, -0.42, -0.04], torsoTurn: [0.06, -0.12, 0] },
  thrown: { torsoTurn: [-0.02, 0.1, -0.42], neckTurn: [0.02, -0.5, 0.2], shoulderR: [0, -0.1, 0], upperArmR: [-0.7, -1.3, 0.1], forearmR: [0.3, 0.2, 0] },
  home: HIGH_HOME,
  through: (hipsAt) => [
    { time: 0.44, pose: { hips: hipsAt(1, 0.012, 0.315), hipsTurn: [-0.1, 1.1, -0.44], torsoTurn: [-0.02, 0.12, -0.4], footTurnL: [0.42, 1.3, 0] } },
    { time: 0.56, pose: { hips: hipsAt(1, -0.01, 0.13), hipsTurn: [-0.02, 0.35, -0.14], torsoTurn: [0.06, 0, -0.12], neckTurn: [0.04, 0, 0.04], headTurn: [0, -0.1, 0.02] } },
  ],
};

/** The same leg swept round at the other man's ankles. */
const ALONG_THE_FLOOR: readonly LegKey[] = [
  { time: 0.105, share: 0, ankle: [-0.2, -0.36, -0.3], turn: [0.6, -0.7, 0] },
  { time: 0.265, share: 1, ankle: [-0.62, -0.32, 0.02], turn: [0.32, 0, 0] },
  { time: LANDS, share: 1, ankle: [0, -0.32, 0.79], turn: [0.45, 0.8, 0] },
];
const LOW_HOME: readonly LegKey[] = [
  { time: 0.47, share: 1, ankle: [0.2, -0.31, 0.72], turn: [0.45, 0.9, 0] },
  { time: 0.6, share: 1, ankle: [-0.1, -0.31, 0.2], turn: [0.3, 0, 0] },
  { time: 0.72, share: 0, ankle: [-0.14, -0.34, -0.16], turn: [0.6, -0.7, 0] },
];

const sweep = ({ coils, thrown, home, through }: KickStyle) => (distance: number): Move => {
  const leg = new ThrownLeg([...ALONG_THE_FLOOR, ...home]);
  const { hips: [x, height, z], footL, footR } = CROUCHED;
  const hipsAt: HipsAt = (share, up, ahead = 0) => [x, height + up, z + ahead + share * distance];
  const trunk = createMove(CROUCHED, DURATION, [
    { time: 0.16, pose: { hips: hipsAt(0.6, -0.06, 0.02), ...coils } },
    // Out over his front knee, which is up in the way.
    { time: 0.2, pose: { upperArmR: [0.55, -0.42, 0.1], forearmR: [1.5, 0.5, 0] } },
    { time: 0.3, pose: { hips: hipsAt(1, -0.12, 0.07), hipsTurn: [0.06, 0.1, -0.12], torsoTurn: [0.34, -0.2, -0.12], neckTurn: [-0.08, 0.1, 0.04], headTurn: [-0.1, 0.05, 0.04], footTurnL: [0.6, 0.5, 0.05], face: [0.6, 0, 0] } },
    { time: LANDS, pose: {
      hips: hipsAt(1, -0.12, 0.107), hipsTurn: [0.06, 0.75, -0.22], headTurn: [-0.1, -0.35, 0.06], footTurnL: [0.75, 1, 0], face: [0.9, 0.1, 0], ...thrown,
    } },
    ...through(hipsAt),
    { time: 0.72, pose: { hips: hipsAt(1, -0.02), footTurnL: [0.25, 0, 0.26], face: [0.2, 0, 0] } },
  ], distance, {
    footL: footsteps(footL, [{ from: 0.015, to: 0.1, at: further(footL, distance * 0.45), lift: 0.03 }, { from: 0.125, to: 0.215, at: further(footL, distance), lift: 0.03 }]),
    footR: footsteps(footR, [{ from: 0.22, to: 0.6, at: further(footR, distance), lift: 0 }]),
  });
  return { ...trunk, sample: (time) => leg.throwIn(guardOnChest(trunk.sample(time), CROUCHED, [0, 0, 0]), time) };
};

const LOW_STYLE: KickStyle = {
  coils: { hipsTurn: [0.12, -0.6, -0.04] },
  thrown: { torsoTurn: [0.36, -0.05, -0.24], neckTurn: [-0.06, -0.3, 0.1], shoulderR: [0, -0.1, 0], upperArmR: [-0.65, -1.15, 0.1], forearmR: [0.35, 0.2, 0] },
  home: LOW_HOME,
  through: (hipsAt) => [
    { time: 0.47, pose: { hips: hipsAt(1, -0.12, 0.107), hipsTurn: [-0.02, 0.9, -0.18], footTurnL: [0.75, 1.1, 0] } },
    { time: 0.6, pose: { hipsTurn: [0.1, 0.1, -0.06], torsoTurn: [0.3, -0.1, -0.04], upperArmR: [0.5, -0.5, 0.2], forearmR: [1.4, 0.5, 0] } },
  ],
};

/** In the air there is nothing to step on, so it is out sooner. It goes a little down at the other man, and he keeps it out as he comes down behind it. */
const FLYING = new ThrownLeg([
  { time: 0, share: 0, ankle: [-0.12, -0.6, -0.2], turn: [0.9, -0.5, 0] },
  { time: 0.085, share: 1, ankle: [-0.34, -0.03, 0.24], turn: [0.95, 0.2, 0] },
  { time: FLYING_KICK.lands, share: 1, ankle: [0.02, -0.08, 0.828], turn: [1.1, 1.05, 0] },
  { time: 0.22, share: 1, ankle: [0.06, -0.12, 0.825], turn: [1.1, 1.1, 0] },
  { time: FLYING_KICK.leaves, share: 1, ankle: [0.06, -0.19, 0.828], turn: [1.1, 1.1, 0] },
  { time: 0.43, share: 0.9, ankle: [-0.14, -0.25, 0.22], turn: [0.9, 0.3, 0] },
  { time: 0.55, share: 0, ankle: [-0.12, -0.6, -0.1], turn: [0.9, -0.5, 0] },
]);

export const FLYING_TRUNK: readonly Key[] = [
  { time: 0.075, pose: { hipsTurn: [0, -0.05, -0.12], torsoTurn: [0.12, -0.05, -0.1], neckTurn: [0, 0.15, 0.05], headTurn: [-0.04, 0.05, 0.05], face: [0.7, 0, 0] } },
  { time: FLYING_KICK.lands, pose: {
    hipsTurn: [-0.07, 0.84, -0.28], torsoTurn: [0.06, 0.04, -0.28], neckTurn: [0, -0.4, 0.14], headTurn: [-0.04, -0.45, 0.12], face: [1, 0.1, 0],
  } },
  { time: 0.22, pose: { hipsTurn: [-0.08, 0.95, -0.28], torsoTurn: [0.06, 0.06, -0.28] } },
  { time: 0.25, pose: { shoulderR: [0, -0.1, 0], upperArmR: [-0.6, -1.1, 0.1], forearmR: [0.4, 0.2, 0] } },
  { time: FLYING_KICK.leaves, pose: { hipsTurn: [-0.06, 0.85, -0.24], torsoTurn: [0.12, 0.04, -0.22] } },
  { time: 0.47, pose: { hipsTurn: [0.02, 0.1, -0.06], torsoTurn: [0.2, -0.05, -0.06], upperArmR: [0.95, -0.85, 0.65], forearmR: [1.35, 0.5, 0] } },
];

/** How long his foot takes to come free of the floor as he leaves it, and to get back down to it, in seconds: he lands on the other one first. */
const COMES_FREE = 0.09;
const COMES_DOWN = 0.085;
const IN_THE_AIR = JUMP.touches + FEELS_THE_FLOOR - JUMP.leaves;
const isFree = (untilLanding: number): number => smoothstep(0, COMES_DOWN, untilLanding) * smoothstep(0, COMES_FREE, IN_THE_AIR - untilLanding);
/** From where to where up from the floor his hips throw it, in metres. They still unwind for a moment once he has landed. */
const THROWS = { from: -0.2, to: 0.32 };

/** How steeply his foot comes down to where the jump puts it, as a share of how far off that still is. */
const COMES_IN = 0.35;

/** `pose` with its kicking foot clear of the floor until it is where `carried` has it. */
const overTheFloor = (pose: Pose, { footR: [x, y, z] }: Pose): Pose => {
  const [atX, atY, atZ] = pose.footR;
  const off = Math.hypot(atX - x, atZ - z);
  const least = y + COMES_IN * off;
  // The higher of the two, passing smoothly from one to the other.
  return { ...pose, footR: [atX, (atY + least + Math.hypot(atY - least, COMES_IN * off)) / 2, atZ] };
};

/** Thrown from wherever the jump has him by then. It gives way as his foot has to come down. */
function flyingKick(keys: readonly Key[]): Addition {
  const trunk = createMove(TUCKED, FLYING_KICK.over, keys);
  const difference = (a: Pose, b: Pose) => combinePoses([a, b], (x, y) => x - y);
  return {
    duration: FLYING_KICK.over,
    lands: FLYING_KICK.lands,
    sample: (time, carried, untilLanding) => {
      const thrown = smoothstep(THROWS.from, THROWS.to, carried.footR[1]);
      const turned = difference(guardOnChest(trunk.sample(time), TUCKED, [0, 0, 0]), TUCKED);
      return difference(overTheFloor(FLYING.throwIn(combinePoses([carried, turned], (at, added) => at + thrown * added), time, isFree(untilLanding)), carried), carried);
    },
  };
}

/** His kicks on his feet, out of a crouch and in the air, each in some style. */
export const kickWith = (high: KickStyle, low: KickStyle, flying: readonly Key[]): Act => ({
  standing: atTempo(HIGH_KICK, nothingFor(DURATION)),
  low: atTempo(SWEEP, nothingFor(DURATION)),
  airborne: flyingKick(flying),
  airTime: FLYING_KICK.airTime,
  footwork: { standing: stepsInto(stridesAtPace(HIGH_KICK.pace, highKick(high)), RANGE.heavy.standing.steps, strikesFrom('heavy', 'standing')), low: stepsInto(stridesAtPace(SWEEP.pace, sweep(low)), RANGE.heavy.low.steps, strikesFrom('heavy', 'low')) },
});

/** Two quick steps with the front foot, and out of them the back leg goes up into a kick at head height. */
export const KICK = kickWith(HIGH_STYLE, LOW_STYLE, FLYING_TRUNK);
