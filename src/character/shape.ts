/** How a look changes a man's proportions. All of it follows his bones, so his moves and clothes stay the same. */
export interface Shape {
  /** How many times their own size. */
  head: number;
  hands: number;
  eyes: number;
  /** How far his clothes are smoothed until only their large folds are left, from 0 to 1. */
  calmFolds: number;
}

export const AS_HE_IS: Shape = { head: 1, hands: 1, eyes: 1, calmFolds: 0 };
