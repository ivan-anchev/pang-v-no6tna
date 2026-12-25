import type { Remodelling } from './head/remodel';

/** How a look changes a man's proportions. His moves, his clothes and how far he reaches stay the same. */
export interface Shape {
  /** How many times his own height all of him is. */
  tall: number;
  /** How many times their own size. */
  head: number;
  hands: number;
  /** How far his clothes are smoothed until only their large folds are left, from 0 to 1. */
  calmFolds: number;
  /** Models another head for him out of his own. Without it he keeps the one he has. */
  remodel?: Remodelling;
}

export const AS_HE_IS: Shape = { tall: 1, head: 1, hands: 1, calmFolds: 0 };
