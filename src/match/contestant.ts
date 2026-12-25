import type { Facing } from '../character/facing';
import type { Combatant } from '../fight/exchange';
import type { Force, Height } from '../fight/presence';

/** Everything a player can press, by what it does. */
export type Press = 'light' | 'heavy' | 'trick' | 'jump' | 'leap';

/** What a player holds down. He walks along the stage as the camera sees it. */
export interface Held {
  walk: Facing | null;
  crouch: boolean;
}

/** What a player asks of his man in one step. */
export interface Orders {
  held: Held;
  /** What went down in this step, in the order it did. */
  presses: readonly Press[];
}

export const NOTHING: Orders = { held: { walk: null, crouch: false }, presses: [] };

/** How a man may end a round. */
export type Ending = 'won' | 'lost';

/** A man in a match. */
export interface Contestant extends Combatant {
  readonly facing: Facing;
  /** Where along the stage he is, in metres. */
  readonly place: number;
  /** Whether he would do something else at once if it were asked of him. */
  readonly isFree: boolean;
  /** Whether he could shut his guard now. */
  readonly canGuard: boolean;
  /** Whether a blow keeps him from doing anything. */
  readonly isReeling: boolean;
  /** Whether he is off the floor, or about to be. */
  readonly isAloft: boolean;
  /** Whether a blow has taken him off his feet and he isn't back on them. */
  readonly isDown: boolean;
  /** Where he will come down, while he goes over the other man. */
  readonly landsAt: number | null;
  /** The blow he is throwing, and whether it can still land. */
  readonly thrown: { force: Force; height: Height; coming: boolean } | null;
  /** What his hands are busy with. */
  readonly doing: { hands: string };
  takePlace: (place: number, facing: Facing) => void;
  press: (press: Press) => void;
  steer: (held: Held) => void;
  turnRound: () => void;
  brace: (braced: boolean) => void;
  giveGround: (metres: number) => void;
  end: (how: Ending) => void;
  /** Between which places along the stage he has to stay, where the other man is, and where a jump over him would come down, if he may take it. */
  keepWithin: (least: number, most: number, other: number, beyond?: number) => void;
}
