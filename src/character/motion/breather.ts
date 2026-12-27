import type { Gait, Tread } from './stroll';
import type { Move } from './track';

/** What a man does when one of the two walks off for a moment. Each starts or ends in his guard, or both. */
export interface BreatherMoves {
  /** He lets his guard down and holds up a flat hand to the other man: one moment. */
  asks: Move;
  /** How he walks off and back. */
  gait: Gait;
  /** What he does at the pillar, from just before he gets there until just after he leaves it, and how he stands to it. */
  atThePillar: { stands: Pick<Tread, 'apart' | 'out'>; does: Move };
  /** In his place again he nods to the other man, and his guard goes up. */
  isBack: Move;
  /** When it is the other man who goes: he looks after him, */
  looksAfter: Move;
  /** looks at a watch that he hasn't got, and shakes his head, */
  waits: Move;
  /** and watches him come back, for as long as that takes, and puts his guard up. */
  seesHimBack: Move;
}
