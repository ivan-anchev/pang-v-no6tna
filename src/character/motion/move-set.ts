import type { Weight } from '../../fight/presence';
import type { Pose } from '../rig/pose';
import type { Act, Stance } from './act';
import type { Step } from './box-step';
import type { BreatherMoves } from './breather';
import type { Idle } from './idle';
import type { Blow } from './range';
import type { Reels } from './reel';
import type { StrikeWindow } from './strike-window';
import type { Special, SpecialBlow } from './special';
import type { Stride } from './stride';
import type { Grip, Throw } from './throw';
import type { Move } from './track';

/** How a round ends for a man who is on his feet. */
export type Ending = 'won' | 'lost' | 'drawn';

/** What he plays once when asked for. A trick is something no other fighter does, and so is a special blow. */
export type ActName = 'light' | 'heavy' | 'trick' | Special;
/** What takes all of him at once, his hands and his legs: a blow makes him reel, and so does being thrown, and he goes for a hold, throws a man he has got hold of, or shoves off one who holds him. */
export const WHOLE = ['reel', 'grab', 'throw', 'shove'] as const;
export type Whole = (typeof WHOLE)[number];

/** What his upper body does, whatever his legs are doing. A leap opens his arms of its own accord. */
export type Hands = 'guard' | 'open-arms' | Whole | ActName;

/** What follows what when the same thing is asked for again in the middle of a string, all the way round. */
export type Combination = readonly [Act, ...Act[]];

/** Something that takes him off the floor and sets him down again. */
export interface Flight extends Stride {
  /** When he is back on the floor and may stay down instead of getting up, in seconds from its start. */
  lands: number;
  /** How far up it takes his hips, in metres. */
  rises: number;
}

/** A jump that takes him over the other man, to land `distance` metres further forward. */
export type Vault = Pick<Flight, 'create' | 'lands' | 'rises'>;

/** A jump no other fighter does. */
export interface Leap extends Flight {
  /** What the controls call it. */
  called: string;
  /** What his arms do in it when they have nothing better to do. */
  arms: Act;
  /** When his front foot is on its way to whoever is in front of him. */
  strikes: StrikeWindow;
  /** What is left of a leap of `distance` metres once that foot has hit someone, at `time`: he comes down there. One that `caught` it on his guard costs him his balance. */
  cutShort: (distance: number, time: number, caught: boolean) => Move;
}

/** What the special key does with forward held, and alone: there a man either leaps or has a second blow. */
type Specials =
  | { leap: Leap; specials: { ahead: SpecialBlow; up?: undefined } }
  | { leap?: undefined; specials: { ahead: SpecialBlow; up: SpecialBlow } };

/** Everything a fighter does, in his own way. Every move starts and ends in his guard. */
export type MoveSet = Specials & {
  guard: Pose;
  crouched: Pose;
  /** His guard shut, for a blow that is coming: on his feet, and down in a crouch. */
  shut: Record<Exclude<Stance, 'airborne'>, Pose>;
  /** His guard when the other man is right in front of him. */
  drawnIn: Pose;
  /** What goes on top of all of it, so that he is never quite still. */
  idle: Idle;
  walk: Record<'forward' | 'back', Step>;
  /** One burst in or away that runs its course. */
  dash: Record<'forward' | 'back', Step>;
  jump: Flight;
  over: Vault;
  acts: Record<Exclude<ActName, Special>, Combination>;
  /** His heavy with a drag of smoke behind it: it lands when and where the other one does, with more of him in it and a longer way through. */
  charged: Act;
  /** What each of his blows lands with: his free fist, or the leg behind him. */
  strikesWith: Record<Blow, 'fist' | 'leg'>;
  /** How the heavy out of his crouch comes: along the floor, or up at the other man. */
  heavyFromBelow: 'low' | 'rising';
  weight: Weight;
  /** How he takes a blow. */
  reels: Reels;
  /** How he throws the other man, and where that one gets hold of him to throw him. */
  throws: Throw;
  heldAt: Grip;
  /** What he does once a round is his, and once it is lost without his being knocked out. Each ends in a pose he keeps. */
  endings: Record<Ending, Move>;
  /** How he comes to a match, from standing about to his guard. */
  entrance: Move;
  /** What he does while one of the two is away for a moment. */
  breather: BreatherMoves;
}
