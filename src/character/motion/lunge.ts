import type { Vec3 } from '../../geometry/sdf';
import type { Pose } from '../rig/pose';
import { further } from '../rig/pose-space';
import { footsteps } from './courses';
import { courseThrough, createMove, type Move } from './track';

export interface Lunge {
  /** When his weight is out over it, when his front foot is down there, when it leaves again, and when he is back, in seconds. */
  thrown: number;
  lands: number;
  leaves: number;
  over: number;
  /** How far out his weight goes, and his front foot, in metres. */
  hips: number;
  foot: number;
  /** How much further up on the ball of his back foot that brings him, in radians. */
  heel: number;
}

/** Out over his front foot and back to where he was, his back foot left where it stands. The hand he guards with goes along. */
export function createLunge(base: Pose, { thrown, lands, leaves, over, hips, foot, heel }: Lunge): Move {
  const outAndBack = (at: Vec3, out: Vec3) => courseThrough([[0, at], [thrown, out], [over, at]]);
  const [lift, turn, drift] = base.footTurnR;
  return createMove(base, over, [], 0, {
    hips: outAndBack(base.hips, further(base.hips, hips)),
    wristL: outAndBack(base.wristL, further(base.wristL, hips)),
    footTurnR: outAndBack(base.footTurnR, [lift + heel, turn, drift]),
    footL: footsteps(base.footL, [{ from: 0.004, to: lands, at: further(base.footL, foot), lift: 0.03 }, { from: leaves, to: over, at: base.footL, lift: 0.025 }]),
  });
}
