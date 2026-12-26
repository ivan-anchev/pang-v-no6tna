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

/** When his back foot goes after him if he stays further on, in times of when the front one lands: it leaves with that one, or his legs would be drawn apart. */
const FOLLOWS = { from: 0.03, to: 1.35 };

/** Out over his front foot and back to where he was, his back foot left where it stands unless he `stays` so many metres further on. The hand he guards with goes along. One that goes `out` less far than it might is smaller in everything. */
export const createLunge = (base: Pose, { thrown, lands, leaves, over, ...full }: Lunge) => (out: number, stays = 0): Move => {
  const share = out / full.hips;
  const [foot, heel, lift] = [full.foot * share, full.heel * share, share];
  const outAndBack = (at: Vec3, out: Vec3, back = at) => courseThrough([[0, at], [thrown, out], [over, back]]);
  const forward = (at: Vec3, more = 0) => outAndBack(at, further(at, more + stays), further(at, stays));
  const [raised, turn, drift] = base.footTurnR;
  return createMove(base, over, [], stays, {
    hips: forward(base.hips, out),
    wristL: forward(base.wristL, out),
    footTurnR: outAndBack(base.footTurnR, [raised + heel, turn, drift]),
    footL: footsteps(base.footL, [{ from: 0.004, to: lands, at: further(base.footL, foot + stays), lift: 0.03 * lift }, { from: leaves, to: over, at: further(base.footL, stays), lift: 0.025 * lift }]),
    ...(stays > 0 && { footR: footsteps(base.footR, [{ from: lands * FOLLOWS.from, to: lands * FOLLOWS.to, at: further(base.footR, stays), lift: 0.03 }]) }),
  });
};
