import type { Corner, Pair } from '../fight/presence';
import type { Strength } from '../match/computer';

/** What is picked on the first screen. */
export interface Setup {
  players: 'one' | 'two';
  strength: Strength;
  /** Which man player one has. The other is player two's, or the computer's. */
  plays: Corner;
}

/** Who has a man, as it is written over him. */
export type Tag = 'P1' | 'P2' | 'CPU';

export function tagsOf({ players, plays }: Setup): Pair<Tag> {
  const other = players === 'two' ? 'P2' : 'CPU';
  return plays === 0 ? ['P1', other] : [other, 'P1'];
}
