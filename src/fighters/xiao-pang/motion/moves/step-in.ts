import type { Vec3 } from '../../../../geometry/sdf';
import type { Pose } from '../../../../character/rig/pose';
import { further } from '../../../../character/rig/pose-space';
import { footsteps, type Course } from '../../../../character/motion/courses';
import type { Planted } from '../../../../character/motion/stride';
import { courseThrough, createMove, type Move } from '../../../../character/motion/track';

interface Out {
  /** How long it all takes, in seconds. */
  over: number;
  /** How much further than he steps his front foot and his weight go for the punch, and come back from after it, in metres. */
  foot: number;
  hips: number;
}

/** When his back foot is under him if it was still behind him in the air as he set out, in seconds: before he goes over the front one. */
const GATHERED = 0.26;

/** His weight is behind his front foot by no more of the way than this as that comes down, in metres, or his legs would be drawn apart: he does run into a long step. */
const TRAILS = 0.2;

/** One quick step into his heavy: the front foot goes out as he winds up, the back foot is drawn up behind it, and he has both on the floor to punch off. */
export const stepIn = (base: Pose, { over, foot, hips }: Out) => (distance: number, planted: Planted = {}): Move => {
  const { footL, footR } = base;
  const setsOut = planted.footR ?? footR;
  const carried = (at: Vec3): Course => courseThrough([
    [0, at], [0.18, further(at, Math.max(0.5 * distance, distance - TRAILS))], [0.352, further(at, distance + hips)], [0.482, further(at, distance + hips * 0.95)], [0.77, further(at, distance)], [over, further(at, distance)],
  ]);
  return createMove(base, over, [], distance, {
    hips: carried(base.hips),
    wristL: carried(base.wristL),
    footL: footsteps(planted.footL ?? footL, [{ from: 0.025, to: 0.21, at: further(footL, distance + foot), lift: 0.055 }, { from: 0.52, to: 0.71, at: further(footL, distance), lift: 0.035 }]),
    footR: footsteps(setsOut, [{ from: 0.18, to: 'speed' in setsOut ? GATHERED : 0.335, at: further(footR, distance), lift: 0.035 }]),
  });
};
