import type { Corner } from '../fight/presence';
import type { Orders } from './contestant';
import type { MatchView } from './match';

/** Whoever plays a man: a keyboard, a gamepad, the computer or a script. He is asked once for every step of the fight. */
export interface Driver {
  next: (match: MatchView, corner: Corner) => Orders;
}
