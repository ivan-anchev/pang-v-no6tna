import type { Garment } from '../outfit/garment';
import type { Pose } from '../rig/pose';
import type { BodyBone } from '../rig/skeleton';

/** A garment with every way it was draped, and the joints that decide between them. */
export interface WornGarment {
  garment: Garment;
  /** How it hangs in each of `poses`, in the same order. */
  drapes: readonly Float32Array[];
  poses: readonly Pose[];
  movedBy: readonly BodyBone[];
}
