/** How much care goes into a picture, each as a share of what the best one gets. */
export interface Care {
  /** The width and height of all of it. */
  size: number;
  /** The width and height at which the light between surfaces is worked out. */
  bounce: number;
  /** The width and height of the picture that the key light's shadows are read from. */
  shadows: number;
  /** How many of the men's hairs are drawn from afar. */
  hairs: number;
  /** Whether the men's clothes are drawn from afar with only their outline and largest folds. */
  sparseClothes: boolean;
}

/**
 * From the best picture down to the cheapest, what is seen least and costs most going first. How bright anything is and what colour it has stays the same in all of them.
 * docs/stage.md has what each costs. People, the smear and the lenses are in all of them: they cost next to nothing.
 */
export const CARES = [
  { size: 1, bounce: 1, shadows: 1, hairs: 1, sparseClothes: false },
  { size: 1, bounce: 0.5, shadows: 0.5, hairs: 0.6, sparseClothes: false },
  { size: 0.85, bounce: 0.5, shadows: 0.5, hairs: 0.5, sparseClothes: false },
  { size: 0.7, bounce: 0.5, shadows: 0.5, hairs: 0.35, sparseClothes: true },
  { size: 0.5, bounce: 0.5, shadows: 0.5, hairs: 0.2, sparseClothes: true },
] as const satisfies readonly Care[];
