import type { Facing } from '../character/facing';
import { across, type Corner } from '../fight/presence';
import type { MatchView } from '../match/match';

/**
 * Which side of the picture is free beside whoever has won, for him to be filmed with room there and for words to stand in. Over a man
 * who lies there it is the side he looks to. Someone who has only run out of time still stands on that one, so it is the side behind him.
 */
export function besideWinner({ men, health }: Pick<MatchView, 'health'> & { men: readonly [{ place: number }, { place: number }] }, winner: Corner): Facing {
  const other = across(winner);
  const isOnTheLeft = men[winner].place < men[other].place;
  const liesThere = health[other] === 0;
  return isOnTheLeft === liesThere ? 'right' : 'left';
}
