import type { Contender } from '../fighters';
import type { Corner, Pair } from '../fight/presence';
import type { Strength } from '../match/skills';

/** Against whom: somebody anywhere else, the computer, or somebody at the same keyboard. */
export type Against = 'online' | 'computer' | 'here';

/** What is picked on the first screen. */
export interface Setup {
  against: Against;
  strength: Strength;
  /** Which man whoever picks has. The other is the other player's, or the computer's. */
  plays: Corner;
}

/** Nobody else is needed for it but whoever is in front of the page. */
export type SetupHere = Setup & { against: Exclude<Against, 'online'> };

/** Who has a man, as it is written over him. */
export interface Tag {
  says: string;
  /** Whether he is played from here. */
  isHere: boolean;
}

const ONE: Tag = { says: 'P1', isHere: true };

export function tagsOf({ against, plays }: Setup, men: Pair<Contender>): Pair<Tag> {
  const [me, him]: Pair<Tag> = {
    online: [{ says: 'You', isHere: true }, { says: men[plays === 0 ? 1 : 0].title, isHere: false }] as const,
    computer: [ONE, { says: 'CPU', isHere: false }] as const,
    here: [ONE, { says: 'P2', isHere: true }] as const,
  }[against];
  return plays === 0 ? [me, him] : [him, me];
}
