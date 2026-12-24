import type { Pose } from '../rig/pose';
import type { Act } from './act';
import type { Move } from './track';

/** What his upper body plays once when asked for. A trick is something no other fighter does. */
export type ActName = 'light' | 'heavy' | 'trick';
/** What his upper body does, whatever his legs are doing. A leap opens his arms of its own accord. */
export type Hands = 'guard' | 'open-arms' | ActName;

/** Something that takes him off the floor and sets him down again. */
export interface Flight {
  /** One that lands him `distance` metres further forward, or back when it is negative. */
  create: (distance: number) => Move;
  /** How far it carries him with a walk key held, in metres. 0 goes straight up. */
  reach: { held: Record<'forward' | 'back', number>; free: number };
  /** When he is back on the floor and may stay down instead of getting up, in seconds from its start. */
  lands: number;
}

/** Everything a fighter does, in his own way. Every move starts and ends in his guard. */
export interface MoveSet {
  guard: Pose;
  crouched: Pose;
  walk: Record<'forward' | 'back', Move>;
  jump: Flight;
  leap: Flight;
  acts: Record<Exclude<Hands, 'guard'>, Act>;
}
