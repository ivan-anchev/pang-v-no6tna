import type { ThrowCourse } from '../character/motion/throw';
import type { Facing, Foot } from '../character/facing';
import type { Bearings } from '../character/motion/legs';
import type { Ending } from '../character/motion/move-set';
import type { Combatant } from '../fight/exchange';
import type { Force, Height, Limb, SpecialName, Weight } from '../fight/presence';
import type { Holdable } from '../character/holdable';
import type { Vec3 } from '../geometry/sdf';

/** Everything a player can press, by what it does. */
export type Press = 'light' | 'heavy' | 'trick' | 'jump' | 'special';

/** What a man hears of it: which way he goes with the blow or the leap only he has. */
export type Asked = Exclude<Press, 'special'> | 'special-up' | 'special-ahead' | Dash | 'grab';

/** A burst one way along the stage, as the camera sees it. */
export type Dash = 'dash-left' | 'dash-right';

/** Asks for a breather: see `Breather`. */
export type AsksForBreather = 'breather';

/** What a player holds down. He walks along the stage as the camera sees it. */
export interface Held {
  walk: Facing | null;
  crouch: boolean;
}

/** What a player asks of his man in one step. */
export interface Orders {
  held: Held;
  /** What went down in this step, in the order it did. */
  presses: readonly (Press | Dash | AsksForBreather)[];
}

export const NOTHING: Orders = { held: { walk: null, crouch: false }, presses: [] };

/** Room behind the two of them that they may use, in metres, and whether the throw beats the other. */
export interface RoomToThrow {
  behind: number;
  behindHim: number;
  beatsHim: boolean;
}

/** A man in a match. */
export interface Contestant extends Combatant, Holdable {
  readonly facing: Facing;
  /** Where along the stage he is, in metres. */
  readonly place: number;
  /** Where along the stage the steps he is taking into a blow will leave him, in metres, or where he is if he is taking none. */
  readonly headsFor: number;
  /** Where along the stage the step he takes towards the other man will leave him, in metres, or where he is if he takes none. */
  readonly stepsTo: number;
  /** Whether he would do something else at once if it were asked of him. */
  readonly isFree: boolean;
  readonly weight: Weight;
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
  /** How far up the jump he is in takes him, in metres, from when he sets off until he lands: 0 on the floor. */
  readonly risesTo: number;
  /** The blow he is throwing, what with, which of those only he has it is, whether the next one he takes in it doesn't stop him, whether it can still land, and whether it is on its way out, whether it is the last of his string, whether it has landed, and how far off the other man has to be for it to have room, in metres. Its `id` tells it from the next. */
  readonly thrown: { id: number; force: Force; height: Height; with: Limb; special: SpecialName | null; shrugsOff: boolean; coming: boolean; flies: boolean; endsString: boolean; landed: boolean; needs: number } | null;
  /** What his legs and his hands are busy with. */
  readonly doing: { legs: string; hands: string };
  /** How far above where he stands in his guard he is, in metres; negative when he is down. */
  readonly rise: number;
  /** How high each of his feet is off the floor, in metres. */
  readonly feet: Record<Foot, number>;
  /** How hard he draws on what he smokes, and how hard he blows it out, from 0 to 1. */
  readonly drawsIn: number;
  readonly breathesOut: number;
  /** Whether his hand would close on the other man now: he is going for a hold, and that one is near enough. */
  readonly reachesHim: boolean;
  /** Whether he goes for a hold and could still get one, near or not. */
  readonly isReaching: boolean;
  /** Where on the stage that part of him is, and for a foot or his hips, the floor below it. */
  whereIs: (part: Foot | 'hips' | 'lips' | 'free-hand') => Vec3;
  /** Has nothing left of whatever he did before this match. */
  startOver: () => void;
  /** Says who the other man is. */
  meets: (other: Holdable) => void;
  /** Throws the other man, whom he has got hold of. Returns the course of that. */
  throwDown: (room: RoomToThrow) => ThrowCourse;
  /** That has just happened to him. He gets up again, unless it has beaten him. */
  hitTheFloor: (beaten: boolean) => void;
  /** Breaks a hold on him, or has his own broken: either goes so many metres back. */
  shoveOff: (metres: number) => void;
  beShovedOff: (metres: number) => void;
  takePlace: (place: number, facing: Facing) => void;
  press: (press: Asked) => void;
  /** Lets go of the smoke he is having or is about to have, with nothing gained by it. */
  dropTrick: () => void;
  steer: (held: Held) => void;
  turnRound: () => void;
  brace: (braced: boolean) => void;
  giveGround: (metres: number) => void;
  /** The other man moves him so many metres back for a blow that needs the room, whatever he is doing. */
  makeRoom: (metres: number) => void;
  /** Stays where he is after all. */
  holdGround: () => void;
  /** Whether he has a drag of smoke behind his next blow: his heavies show it. */
  charge: (charged: boolean) => void;
  /** How weary he is, from 0 to 1. It only shows: it takes nothing from what he can do. */
  tire: (weariness: number) => void;
  /** Has him stand about with his hands down while nobody fights, or get back into his guard. He goes on standing like that wherever he is put. */
  standEasy: (easy: boolean) => void;
  end: (how: Ending) => void;
  /** Shows himself before a match, from however he stands about to his guard. */
  enter: () => void;
  /** Between which places along the stage he has to stay, where the other man is, and where a jump over him would come down, if he may take it. */
  keepWithin: (least: number, most: number, other: Bearings, beyond?: number) => void;
}
