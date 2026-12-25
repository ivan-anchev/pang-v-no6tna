import type { Garment } from '../outfit/garment';
import type { Posture } from '../rig/pose';
import type { BodyBone } from '../rig/skeleton';

/** A garment with every way it was draped, and the joints that decide between them. */
export interface WornGarment {
  garment: Garment;
  /** How it hangs in each of `postures`, in the same order. */
  drapes: readonly Float32Array[];
  postures: readonly Posture[];
  movedBy: readonly BodyBone[];
}
