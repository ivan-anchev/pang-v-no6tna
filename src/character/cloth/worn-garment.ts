import type { Garment } from '../outfit/garment';
import type { Thinned } from '../outfit/thinned';
import { asWritten, type Pose, type Posture } from '../rig/pose';
import type { BodyBone } from '../rig/skeleton';

/** The further postures a garment is draped in, in batches that are simulated one after the other. */
export type Drapes<Name extends string = string> = Record<Name, readonly Posture[]>;

/** A garment with every way it was draped, and the joints that decide between them. */
export interface WornGarment {
  garment: Garment;
  /** What is drawn of it when nobody could tell all of it. */
  thinned: Thinned;
  /** How it hangs in each of `postures`, in the same order. */
  drapes: readonly Float32Array[];
  postures: readonly Posture[];
  movedBy: readonly BodyBone[];
  /** Where each vertex of its surface lies on the flat garment, four numbers each, if its cloth was knitted to other lengths than it was cut. It creases where he pushes it shorter than that. */
  knitted?: Float32Array;
}

/** Every way `garment` was draped, in `base` and then in `drapes`, out of a fighter's `parts`. */
export function hangingIn<Garment extends string, Name extends string>(parts: Record<`${Garment} ${Name | 'atRest'}`, Float32Array[]>, garment: Garment, base: Pose, drapes: Drapes<Name>): Pick<WornGarment, 'drapes' | 'postures'> {
  const names = Object.keys(drapes) as Name[];
  return {
    drapes: [...parts[`${garment} atRest`], ...names.flatMap((name) => parts[`${garment} ${name}`])],
    postures: [asWritten(base), ...names.flatMap((name) => drapes[name])],
  };
}
