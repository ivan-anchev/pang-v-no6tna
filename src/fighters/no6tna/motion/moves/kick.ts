import { smoothstep, type Vec3 } from '../../../../geometry/sdf';
import { combinePoses, type Pose } from '../../../../character/rig/pose';
import { further } from '../../../../character/rig/pose-space';
import { nothingFor, stepsInto, type Act, type Addition } from '../../../../character/motion/act';
import { footsteps } from '../../../../character/motion/courses';
import { RANGE, strikesFrom } from '../../../../character/motion/range';
import { ThrownLeg, guardOnChest } from '../../../../character/motion/thrown-leg';
import { courseThrough, createMove, type Key, type Move } from '../../../../character/motion/track';
import { GUARD } from '../guard';
import { CROUCHED, TUCKED } from './stances';

/** When his foot lands on the other man, and when he is back in his guard, in seconds. */
const LANDS = 0.4;
const DURATION = 0.8;

/** His leg on its way to the other man's head: drawn up behind him, the knee past his hip, the shin snapped out over it, and home the same way. */
const HIGH = new ThrownLeg([
  { time: 0.095, share: 0, ankle: [-0.02, -0.76, -0.36], turn: [0.7, -0.7, 0] },
  { time: 0.19, share: 0.85, ankle: [-0.08, -0.6, -0.42], turn: [0.75, -0.5, 0] },
  { time: 0.27, share: 1, ankle: [-0.3, -0.2, -0.22], turn: [0.8, -0.1, 0] },
  { time: 0.325, share: 1, ankle: [-0.36, 0.08, 0.12], turn: [0.95, 0.3, 0] },
  { time: LANDS, share: 1, ankle: [0.02, 0.62, 0.585], turn: [1.1, 1.15, 0] },
  { time: 0.44, share: 1, ankle: [0.08, 0.61, 0.575], turn: [1.1, 1.2, 0] },
  { time: 0.53, share: 1, ankle: [-0.12, 0.02, 0.3], turn: [0.8, 0.6, 0] },
  { time: 0.62, share: 0.8, ankle: [-0.1, -0.5, -0.05], turn: [0.5, -0.2, 0] },
  { time: 0.71, share: 0, ankle: [-0.06, -0.8, -0.3], turn: [0.4, -0.7, 0] },
]);

/** Ta-tam: the front foot steps twice, turning out as it lands the second time, and he goes over it hips first, all the way until they are above it. */
function createHighKick(distance: number): Move {
  const { hips: [x, height, z], footL, footR } = GUARD;
  const hipsAt = (share: number, up: number, ahead = 0): Vec3 => [x, height + up, z + ahead + share * distance];
  const trunk = createMove(GUARD, DURATION, [
    { time: 0.07, pose: { hips: hipsAt(0.12, -0.035, 0.02), torsoTurn: [0.1, -0.2, 0.02] } },
    { time: 0.17, pose: { hips: hipsAt(0.5, -0.01, 0.03) } },
    { time: 0.21, pose: { hipsTurn: [0, -0.42, -0.04], torsoTurn: [0.06, -0.12, 0], footTurnL: [0.3, 0.25, 0.05] } },
    { time: 0.3, pose: { hips: hipsAt(0.96, -0.02, 0.15), hipsTurn: [-0.05, 0.3, -0.2], torsoTurn: [0.02, 0.05, -0.16], neckTurn: [0.04, 0.05, 0.08], headTurn: [0, -0.1, 0.08], face: [0.7, 0, 0] } },
    { time: LANDS, pose: {
      hips: hipsAt(1, 0.012, 0.315), hipsTurn: [-0.1, 1.05, -0.46], torsoTurn: [-0.02, 0.1, -0.42], neckTurn: [0.02, -0.5, 0.2], headTurn: [0, -0.55, 0.16],
      footTurnL: [0.42, 1.25, 0], shoulderR: [0, -0.1, 0], upperArmR: [-0.7, -1.3, 0.1], forearmR: [0.3, 0.2, 0], face: [1, 0.1, 0],
    } },
    { time: 0.44, pose: { hips: hipsAt(1, 0.012, 0.315), hipsTurn: [-0.1, 1.1, -0.44], torsoTurn: [-0.02, 0.12, -0.4], footTurnL: [0.42, 1.3, 0] } },
    { time: 0.56, pose: { hips: hipsAt(1, -0.01, 0.13), hipsTurn: [-0.02, 0.35, -0.14], torsoTurn: [0.06, 0, -0.12], neckTurn: [0.04, 0, 0.04], headTurn: [0, -0.1, 0.02] } },
    { time: 0.72, pose: { hips: hipsAt(1, -0.045), footTurnL: [0.12, -0.05, 0.06], face: [0.2, 0, 0] } },
  ], distance, {
    footL: footsteps(footL, [{ from: 0.015, to: 0.115, at: further(footL, distance * 0.45), lift: 0.06 }, { from: 0.145, to: 0.25, at: further(footL, distance), lift: 0.07 }]),
    footR: footsteps(footR, [{ from: 0.2, to: 0.6, at: further(footR, distance), lift: 0 }]),
  });
  const tucked = courseThrough([[0.05, [0, 0, 0]], [0.3, [0.02, 0.03, -0.05]], [0.5, [0.02, 0.03, -0.05]], [0.74, [0, 0, 0]]]);
  return { ...trunk, sample: (time) => HIGH.throwIn(guardOnChest(trunk.sample(time), GUARD, tucked(time)), time) };
}

/** The same leg swept round at the other man's ankles. */
const LOW = new ThrownLeg([
  { time: 0.105, share: 0, ankle: [-0.2, -0.36, -0.3], turn: [0.6, -0.7, 0] },
  { time: 0.265, share: 1, ankle: [-0.62, -0.32, 0.02], turn: [0.32, 0, 0] },
  { time: LANDS, share: 1, ankle: [0, -0.32, 0.79], turn: [0.45, 0.8, 0] },
  { time: 0.47, share: 1, ankle: [0.2, -0.31, 0.72], turn: [0.45, 0.9, 0] },
  { time: 0.6, share: 1, ankle: [-0.1, -0.31, 0.2], turn: [0.3, 0, 0] },
  { time: 0.72, share: 0, ankle: [-0.14, -0.34, -0.16], turn: [0.6, -0.7, 0] },
]);

function createSweep(distance: number): Move {
  const { hips: [x, height, z], footL, footR } = CROUCHED;
  const hipsAt = (share: number, up: number, ahead = 0): Vec3 => [x, height + up, z + ahead + share * distance];
  const trunk = createMove(CROUCHED, DURATION, [
    { time: 0.16, pose: { hips: hipsAt(0.6, -0.06, 0.02), hipsTurn: [0.12, -0.6, -0.04] } },
    // Out over his front knee, which is up in the way.
    { time: 0.2, pose: { upperArmR: [0.55, -0.42, 0.1], forearmR: [1.5, 0.5, 0] } },
    { time: 0.3, pose: { hips: hipsAt(1, -0.12, 0.07), hipsTurn: [0.06, 0.1, -0.12], torsoTurn: [0.34, -0.2, -0.12], neckTurn: [-0.08, 0.1, 0.04], headTurn: [-0.1, 0.05, 0.04], footTurnL: [0.6, 0.5, 0.05], face: [0.6, 0, 0] } },
    { time: LANDS, pose: {
      hips: hipsAt(1, -0.12, 0.107), hipsTurn: [0.06, 0.75, -0.22], torsoTurn: [0.36, -0.05, -0.24], neckTurn: [-0.06, -0.3, 0.1], headTurn: [-0.1, -0.35, 0.06], footTurnL: [0.75, 1, 0],
      shoulderR: [0, -0.1, 0], upperArmR: [-0.65, -1.15, 0.1], forearmR: [0.35, 0.2, 0], face: [0.9, 0.1, 0],
    } },
    { time: 0.47, pose: { hips: hipsAt(1, -0.12, 0.107), hipsTurn: [-0.02, 0.9, -0.18], footTurnL: [0.75, 1.1, 0] } },
    { time: 0.6, pose: { hipsTurn: [0.1, 0.1, -0.06], torsoTurn: [0.3, -0.1, -0.04], upperArmR: [0.5, -0.5, 0.2], forearmR: [1.4, 0.5, 0] } },
    { time: 0.72, pose: { hips: hipsAt(1, -0.02), footTurnL: [0.25, 0, 0.26], face: [0.2, 0, 0] } },
  ], distance, {
    footL: footsteps(footL, [{ from: 0.015, to: 0.1, at: further(footL, distance * 0.45), lift: 0.03 }, { from: 0.125, to: 0.215, at: further(footL, distance), lift: 0.03 }]),
    footR: footsteps(footR, [{ from: 0.22, to: 0.6, at: further(footR, distance), lift: 0 }]),
  });
  return { ...trunk, sample: (time) => LOW.throwIn(guardOnChest(trunk.sample(time), CROUCHED, [0, 0, 0]), time) };
}

/** In the air there is nothing to step on, so it is out sooner. */
const FLYING_LANDS = 0.17;
/** He keeps it out as he comes down behind it. */
const FLYING_LEAVES = 0.33;
const FLYING_DURATION = 0.54;

const FLYING = new ThrownLeg([
  { time: 0, share: 0, ankle: [-0.12, -0.6, -0.2], turn: [0.9, -0.5, 0] },
  { time: 0.085, share: 1, ankle: [-0.34, -0.03, 0.24], turn: [0.95, 0.2, 0] },
  { time: FLYING_LANDS, share: 1, ankle: [0.02, 0.2, 0.825], turn: [1.1, 1.05, 0] },
  { time: 0.22, share: 1, ankle: [0.06, 0.18, 0.81], turn: [1.1, 1.1, 0] },
  { time: FLYING_LEAVES, share: 1, ankle: [0.06, 0.1, 0.8], turn: [1.1, 1.1, 0] },
  { time: 0.42, share: 0.9, ankle: [-0.14, -0.25, 0.22], turn: [0.9, 0.3, 0] },
  { time: 0.52, share: 0, ankle: [-0.12, -0.6, -0.1], turn: [0.9, -0.5, 0] },
]);

const FLYING_TRUNK: readonly Key[] = [
  { time: 0.075, pose: { hipsTurn: [0, -0.05, -0.12], torsoTurn: [0.12, -0.05, -0.1], neckTurn: [0, 0.15, 0.05], headTurn: [-0.04, 0.05, 0.05], face: [0.7, 0, 0] } },
  { time: FLYING_LANDS, pose: {
    hipsTurn: [-0.07, 0.84, -0.28], torsoTurn: [0.06, 0.04, -0.28], neckTurn: [0, -0.4, 0.14], headTurn: [-0.04, -0.45, 0.12], face: [1, 0.1, 0],
  } },
  { time: 0.22, pose: { hipsTurn: [-0.08, 0.95, -0.28], torsoTurn: [0.06, 0.06, -0.28] } },
  { time: 0.25, pose: { shoulderR: [0, -0.1, 0], upperArmR: [-0.6, -1.1, 0.1], forearmR: [0.4, 0.2, 0] } },
  { time: FLYING_LEAVES, pose: { hipsTurn: [-0.06, 0.85, -0.24], torsoTurn: [0.12, 0.04, -0.22] } },
  { time: 0.47, pose: { hipsTurn: [0.02, 0.1, -0.06], torsoTurn: [0.2, -0.05, -0.06], upperArmR: [0.95, -0.85, 0.65], forearmR: [1.35, 0.5, 0] } },
];

/** Started later than this before he lands, in seconds, his foot would have to come down before it is out. */
const FLYING_AIR_TIME = 0.33;

/** From where to where up from the floor his foot becomes free to kick, in metres. */
const FREE = { from: 0, to: 0.42 };
/** The same for his hips, which throw it, and still unwind for a moment once he has landed. */
const THROWS = { from: -0.25, to: 0.42 };

/** Thrown from wherever the jump has him by then. It gives way as his foot has to come down. */
function flyingKick(): Addition {
  const trunk = createMove(TUCKED, FLYING_DURATION, FLYING_TRUNK);
  const difference = (a: Pose, b: Pose) => combinePoses([a, b], (x, y) => x - y);
  return {
    duration: FLYING_DURATION,
    sample: (time, carried) => {
      const free = smoothstep(FREE.from, FREE.to, carried.footR[1]);
      const thrown = smoothstep(THROWS.from, THROWS.to, carried.footR[1]);
      const turned = difference(guardOnChest(trunk.sample(time), TUCKED, [0, 0, 0]), TUCKED);
      return difference(FLYING.throwIn(combinePoses([carried, turned], (at, added) => at + thrown * added), time, free), carried);
    },
  };
}

/** A kick needs room to unfold: with the other man right in front of him he hops back this far at the most for it, in metres. */
const MAKES_ROOM = 0.32;

/** Two quick steps with the front foot, and out of them the back leg goes up into a kick at head height. */
export const KICK: Act = {
  standing: nothingFor(DURATION),
  low: nothingFor(DURATION),
  airborne: flyingKick(),
  airTime: FLYING_AIR_TIME,
  footwork: { standing: stepsInto(createHighKick, RANGE.heavy.standing.steps, strikesFrom('heavy', 'standing'), MAKES_ROOM), low: stepsInto(createSweep, RANGE.heavy.low.steps, strikesFrom('heavy', 'low'), MAKES_ROOM) },
};
