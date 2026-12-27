import type { Capsule } from '../geometry/capsule';

/*
 * What the rules of a hit know of a man: where he can be hit, and what he strikes with. Everything is in metres on the
 * stage: x along it, y up from the floor, z towards the side camera.
 */

/** Two of something, one for each man. */
export type Pair<T> = readonly [T, T];
/** One of the two men, by his place in a pair. */
export type Corner = 0 | 1;
export const CORNERS = [0, 1] as const satisfies readonly Corner[];
export const across = (corner: Corner): Corner => (corner === 0 ? 1 : 0);

/** Where a man can be hit. His neck counts as his head, and his hips as his belly. */
export const ZONES = ['head', 'chest', 'belly', 'legs'] as const;
export type Zone = (typeof ZONES)[number];

/** How hard. In between is a foot that lands with a whole man in the air behind it. */
export type Force = 'light' | 'medium' | 'heavy';

/** How it comes, which decides the guard that stops it: a man on his feet stops a high one and one from the air, a crouching man a high one and a low one. One rising out of a crouch either stops. */
export type Height = 'high' | 'low' | 'flying' | 'rising';

/** The blows only one of them has: a run at the other man with his shoulder and all his weight behind it, a knee up at one who comes down on him, and a long, low kick into his belly. */
export type SpecialName = 'shoulder-charge' | 'rising-knee' | 'lunging-kick';
/** What a man strikes with. */
export type Limb = 'fist' | 'leg' | 'shoulder' | 'knee';

/** Thrown out of a crouch. */
export const isFromBelow = (height: Height): boolean => height === 'low' || height === 'rising';

export interface Target {
  zone: Zone;
  shape: Capsule;
  /** Whether it is one of the arms he has shut in front of him. */
  isGuard?: boolean;
}

/** What he strikes with, for as long as he is at it. */
export interface Strike {
  /** Tells one attack of his from the next. */
  id: number;
  force: Force;
  height: Height;
  /** Whether it is on its way out. Before and after, it hurts nobody. */
  live: boolean;
  shapes: readonly Capsule[];
  /** How much further than those it counts, in metres. */
  further: number;
}

/** What a man's weight does for him, as shares of what a blow takes off: of a heavy one of his, and of any that he takes. */
export interface Weight {
  heavies: number;
  takes: number;
}

export interface Presence {
  targets: readonly Target[];
  /** Nobody may hit him while he isn't: from when a blow takes him off his feet until he is back on them. */
  canBeHit: boolean;
  /** A blow that comes like that doesn't land on him now: he is on his way up under it. */
  slips: Height | null;
  strike: Strike | null;
}
