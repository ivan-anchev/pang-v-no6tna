import type { Vec3 } from '../../../../geometry/sdf';
import { flungLegs } from '../../../../character/motion/fall';
import { guardOnChest } from '../../../../character/motion/thrown-leg';
import { withAllOfHim, type SpecialBlow } from '../../../../character/motion/special';
import { courseThrough, createMove, type Move } from '../../../../character/motion/track';
import type { PartialPose } from '../../../../character/rig/pose';
import { GUARD } from '../guard';
import { RISING_KNEE as TEMPO } from '../timing';

/*
 * Out of a slight crouch straight up, the knee of his back leg high in front of him and the other leg long under him. It is no jump: he is
 * hardly off the floor, and it is over almost as soon as it has begun.
 */

/** When he is as low as he gets for it, when his knee is there, when he leaves the floor, is highest and is back on it, when he has taken that up in his knees, and when he is back in his guard, in seconds, as it is drawn. */
export const RISES = { dips: 0.03, hits: 0.1, leaves: 0.115, top: 0.27, lands: 0.43, sinks: 0.52, over: 0.8 };
/** How far up it takes his hips, as his knee gets there and at the top, in metres. */
const UP = { hits: 0.1, top: 0.27 };
/** How far his weight goes in with it beyond where he ends up standing, in metres, and what is left of that as he lands: two men never stand near enough for a knee. */
const IN = { hits: 0.26, top: 0.36, lands: 0.14 };

const rising = (distance: number): Move => {
  const { hips: [x, height, z], footL, footR, footTurnL, footTurnR } = GUARD;
  const at = (share: number, up: number, ahead = 0): Vec3 => [x, height + up, z + ahead + share * distance];
  const hits = { hips: at(0.45, UP.hits, IN.hits), hipsTurn: [-0.16, 0.45, 0] } satisfies PartialPose;
  const top = { hips: at(0.8, UP.top, IN.top), hipsTurn: [-0.18, 0.5, 0] } satisfies PartialPose;
  const falls = { hips: at(0.96, 0.09, IN.top * 0.75), hipsTurn: [-0.02, -0.1, 0] } satisfies PartialPose;
  const [kneeUp, highest, opens] = [flungLegs(hits, { L: [-0.1, 0.06, 0.03], R: [1.66, 2.05, 0.03] }, { L: 0.9, R: 0.6 }), flungLegs(top, { L: [-0.14, 0.14, 0.03], R: [1.82, 2, 0.03] }, { L: 0.9, R: 0.7 }), flungLegs(falls, { L: [0.12, 0.3, 0.05], R: [0.6, 1.1, 0.06] }, { L: 0.5, R: 0.4 })];
  const down = (foot: Vec3): Vec3 => [foot[0], 0, foot[2] + distance + IN.lands];
  /** From where he lands each foot goes back under him in its turn, the back one first. */
  const back = (foot: Vec3, share: number): Vec3 => [foot[0], share > 0 && share < 1 ? 0.02 : 0, foot[2] + distance + IN.lands * (1 - share)];
  const trunk = createMove(GUARD, RISES.over, [
    { time: RISES.dips, pose: { hips: at(0.05, -0.075, 0.02), hipsTurn: [0.1, -0.4, 0], torsoTurn: [0.26, -0.12, -0.04], footL, footR, footTurnR: [0.35, -0.6, 0], kick: [0, 0, 0] } },
    { time: RISES.hits, pose: { ...hits, ...kneeUp, footL: [footL[0], 0.07, footL[2] + distance * 0.2], torsoTurn: [0.1, 0.02, -0.02], neckTurn: [0.06, 0, 0], headTurn: [-0.14, -0.05, 0], shoulderR: [-0.04, -0.1, 0], upperArmR: [-0.35, -1.1, 0], forearmR: [0.55, 0.3, 0], kick: [0.5, 1, 0], face: [1, 0.1, 0] } },
    { time: RISES.top, pose: { ...top, ...highest, torsoTurn: [0.02, 0.06, -0.02], neckTurn: [0.04, -0.02, 0], headTurn: [-0.06, -0.12, 0], shoulderR: [-0.05, -0.1, 0], upperArmR: [-0.6, -1, 0], forearmR: [0.75, 0.3, 0], kick: [1, 1, 0] } },
    { time: 0.37, pose: { ...falls, ...opens, torsoTurn: [0.18, -0.02, -0.03], upperArmR: [0.2, -0.9, 0.2], forearmR: [1, 0.4, 0], kick: [0.6, 0.6, 0], face: [0.5, 0.1, 0] } },
    { time: RISES.lands, pose: { hips: at(1, -0.02, IN.lands), footL: down(footL), footR: down(footR), footTurnL: [0.25, footTurnL[1], 0.05], footTurnR: [0.4, footTurnR[1], 0], kick: [0, 0, 0] } },
    { time: RISES.sinks, pose: { hips: at(1, -0.13, IN.lands * 0.8), hipsTurn: [0.14, -0.45, 0], torsoTurn: [0.36, -0.16, -0.05], headTurn: [-0.3, 0.2, 0], footL: down(footL), footR: down(footR), footTurnL, footTurnR, upperArmR: [1.1, -0.85, 0.6], forearmR: [1.6, 0.6, 0], face: [0.2, 0, 0] } },
    { time: 0.57, pose: { footL: down(footL), footR: down(footR) } },
    { time: 0.65, pose: { hips: at(1, -0.06, IN.lands * 0.4), footL: down(footL), footR: back(footR, 0.6) } },
    { time: 0.7, pose: { footL: down(footL), footR: back(footR, 1) } },
    { time: 0.755, pose: { footL: back(footL, 0.6), footR: back(footR, 1) } },
  ], distance);
  // The hand with the joint goes up out of the way of his own knee.
  const lifted = courseThrough([[RISES.dips, [0, 0, 0]], [RISES.hits, [-0.06, 0.08, 0.02]], [RISES.top, [-0.07, 0.1, 0.02]], [RISES.lands, [0, 0.02, 0]], [RISES.sinks, [0, 0, 0]]]);
  return { ...trunk, sample: (time) => guardOnChest(trunk.sample(time), GUARD, lifted(time)) };
};

export const RISING_KNEE: SpecialBlow = {
  name: 'rising-knee', called: 'Rising knee', strikesWith: 'knee', height: 'rising',
  strikes: { from: 0.055, until: 0.32, furthest: RISES.top },
  // He comes up inside the fist or the foot of a man who comes down on him.
  slips: { from: 0, until: RISES.top, height: 'flying' },
  act: withAllOfHim(TEMPO, RISES.over, rising),
};
