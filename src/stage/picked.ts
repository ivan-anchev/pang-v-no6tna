import { keep, kept } from '../kept';

/** How good a picture somebody wants: as good as there is time for, always the best, or always the cheapest. */
export const PICKS = ['automatic', 'best', 'fast'] as const;
export type Picked = (typeof PICKS)[number];

const KEPT_AS = 'pang-v:picture';

/** What was picked the last time somebody played in this browser. */
export function keptPick(): Picked {
  const was = kept(KEPT_AS);
  return PICKS.find((pick) => pick === was) ?? 'automatic';
}

export const keepPick = (picked: Picked): void => keep(KEPT_AS, picked);
