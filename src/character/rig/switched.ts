import { lerp, type Vec3 } from '../../geometry/sdf';
import { outOfStance, type Pose } from './pose';

/** How much of a turn thrown into a blow he keeps: little when the arm that throws it is in front already, and all of it, the other way, with a leg or in a fall. */
const KEEPS_TURNING = { withAnArm: 0.15, outOfStance: -1 };
/** How much of what his chest turns away from ahead his head makes up for in his neck. */
const NECK_TAKES = 0.45;

/**
 * The same moment with his other foot in front: hips, trunk and feet the other way round, and his eyes still ahead.
 * What it says of his arms is left as it is: hang those from the pose it was made from. `guard` is how he stands ready.
 */
export function switchFeet(pose: Pose, guard: Pose): Pose {
  const [kicksLeft, kicksRight, fallen] = pose.kick;
  const keeps = lerp(KEEPS_TURNING.withAnArm, KEEPS_TURNING.outOfStance, outOfStance(pose));
  const turned = (now: number, ready: number) => -ready + keeps * (now - ready);
  const hipsYaw = turned(pose.hipsTurn[1], guard.hipsTurn[1]);
  const torsoYaw = turned(pose.torsoTurn[1], guard.torsoTurn[1]);
  const looks = pose.hipsTurn[1] + pose.torsoTurn[1] + pose.neckTurn[1] + pose.headTurn[1];
  const above = -looks - hipsYaw - torsoYaw;
  const { hips: [x, y, z] } = pose;
  return {
    ...pose,
    hips: [-x, y, z],
    hipsTurn: [pose.hipsTurn[0], hipsYaw, -pose.hipsTurn[2]],
    torsoTurn: [pose.torsoTurn[0], torsoYaw, -pose.torsoTurn[2]],
    neckTurn: [pose.neckTurn[0], above * NECK_TAKES, -pose.neckTurn[2]],
    headTurn: [pose.headTurn[0], above * (1 - NECK_TAKES), -pose.headTurn[2]],
    footL: acrossFrom(pose.footR),
    footR: acrossFrom(pose.footL),
    footTurnL: turnedAcross(pose.footTurnR),
    footTurnR: turnedAcross(pose.footTurnL),
    kick: [kicksRight, kicksLeft, fallen],
  };
}

const acrossFrom = ([x, y, z]: Vec3): Vec3 => [-x, y, z];
const turnedAcross = ([lift, turn, drift]: Vec3): Vec3 => [lift, -turn, -drift];
