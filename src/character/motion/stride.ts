import type { Vec3 } from '../../geometry/sdf';
import type { OnItsWay } from './courses';
import type { Move } from './track';

/** Where his feet set out from, if that isn't where his guard has them. */
export interface Planted {
  footL?: Vec3 | OnItsWay;
  footR?: Vec3 | OnItsWay;
}

/** Something he does once that may carry him some way, over the floor or through the air. */
export interface Stride {
  /** One that leaves him `distance` metres further forward, or back when it is negative. */
  create: (distance: number) => Move;
  /** How far it carries him with a walk key held, and without one, in metres. */
  reach: { held: Record<'forward' | 'back', number>; free: number };
}
