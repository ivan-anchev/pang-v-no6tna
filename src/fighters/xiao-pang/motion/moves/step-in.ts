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

/** One quick step into his heavy: the front foot goes out as he winds up, the back foot is drawn up behind it, and he has both on the floor to punch off. */
export const stepIn = (base: Pose, { over, foot, hips }: Out) => (distance: number, planted: Planted = {}): Move => {
  const { footL, footR } = base;
  const carried = (at: Vec3): Course => courseThrough([
    [0, at], [0.18, further(at, 0.5 * distance)], [0.352, further(at, distance + hips)], [0.482, further(at, distance + hips * 0.95)], [0.77, further(at, distance)], [over, further(at, distance)],
  ]);
  return createMove(base, over, [], distance, {
    hips: carried(base.hips),
    wristL: carried(base.wristL),
    footL: footsteps(planted.footL ?? footL, [{ from: 0.025, to: 0.21, at: further(footL, distance + foot), lift: 0.055 }, { from: 0.52, to: 0.71, at: further(footL, distance), lift: 0.035 }]),
    footR: footsteps(planted.footR ?? footR, [{ from: 0.18, to: 0.335, at: further(footR, distance), lift: 0.035 }]),
  });
};
