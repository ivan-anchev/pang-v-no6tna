import type { Facing } from '../character/facing';
import { across, type Corner } from '../fight/presence';
import type { MatchView } from '../match/match';

/**
 * Which side of whoever has won is free, for words to stand there: the one the other man lies on, as there is nothing over him but the
 * sky. `null` if that one still stands, having only run out of time.
 */
export function freeSide({ men, health }: Pick<MatchView, 'health'> & { men: readonly [{ place: number }, { place: number }] }, winner: Corner): Facing | null {
  const other = across(winner);
  if (health[other] > 0) return null;
  return men[winner].place < men[other].place ? 'right' : 'left';
}
