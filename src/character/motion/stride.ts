import type { Move } from './track';

/** Something he does once that may carry him some way, over the floor or through the air. */
export interface Stride {
  /** One that leaves him `distance` metres further forward, or back when it is negative. */
  create: (distance: number) => Move;
  /** How far it carries him with a walk key held, and without one, in metres. */
  reach: { held: Record<'forward' | 'back', number>; free: number };
}
