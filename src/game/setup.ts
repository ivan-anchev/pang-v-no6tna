import type { Corner } from '../fight/presence';
import type { Strength } from '../match/computer';

/** What is picked on the first screen. */
export interface Setup {
  players: 'one' | 'two';
  strength: Strength;
  /** Which man player one has. The other is player two's, or the computer's. */
  plays: Corner;
}
