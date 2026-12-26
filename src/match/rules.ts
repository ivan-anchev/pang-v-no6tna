import type { Force, Height, Zone } from '../fight/presence';

/*
 * Every number the game is played by. Times are in seconds, places in metres, and health out of 100.
 */

/** A match goes on in steps of this, however many pictures of it are drawn. */
export const STEP = 1 / 240;

export const FULL_HEALTH = 100;

/** With this much of it left a man begins to look weary, and more so the less he has. */
export const WEARY_FROM = 45;

/** Whoever has won so many rounds has won the match. */
export const WINS_NEEDED = 2;
/** How long a round lasts at most. */
export const ROUND_TIME = 60;
/** How long both stand ready before each round, and when in that they are told to fight. */
export const READY = { lasts: 1.9, saysFight: 1.3 };

/** How long each man has for his entrance before the first round of a match. */
export const ENTRANCE = { lasts: 2 };
/** For how long into a round it is shown who plays whom, from when they are told to fight. */
export const MARKED_FOR = 1.6;

/** What a clean blow takes off, and how much of that where it lands. */
export const DAMAGE: Record<Force, number> = { light: 5, medium: 8, heavy: 12 };
export const DAMAGE_AT: Record<Zone, number> = { head: 1.4, chest: 1, belly: 1, legs: 0.9 };
/** What a blow costs him who takes it on his guard. It never finishes him. */
export const CHIPPED: Record<Force, number> = { light: 0, medium: 1, heavy: 2 };

/** How long a clean blow keeps him from doing anything, and one on his guard. */
export const STUN: Record<Force, number> = { light: 0.5, medium: 0.56, heavy: 0.62 };
export const GUARD_STUN: Record<Force, number> = { light: 0.19, medium: 0.23, heavy: 0.27 };
/** Each further blow before he can do something again takes off less and holds him shorter: this much of the last one, and no less than so much of the first. */
export const FURTHER = { damage: { share: 0.88, least: 0.5 }, stun: { share: 0.82, least: 0.3 } };

/** No string goes on for ever: with so many blows in a row a light one sends him out of reach, and anything harder puts him on the floor, where nobody can hit him, and he gets up free. */
export const STRING = 3;

/** Which blows the guard of a man on his feet stops, and that of a crouching one. */
export const STOPS: Record<'standing' | 'crouching', readonly Height[]> = { standing: ['high', 'flying'], crouching: ['low'] };
/** Someone who holds back shuts his guard once a blow is on its way to him from no further off than this. */
export const MINDS_FROM = 1.95;

/** How far a blow parts the two. What he who took it has no room for behind him, the other gives. */
export const PARTS: Record<Force, number> = { light: 0.16, medium: 0.38, heavy: 0.45 };

/** Where they start, from the middle of the stage, and the furthest they may get from each other. */
export const STARTS_AT = 0.95;
export const FURTHEST_APART = 3.6;

/** What two men keep between them on top of what keeps their bodies apart, so that their fists pass each other whichever way round they stand. */
export const FISTS_PASS = 0.02;

/** A jump towards the other man goes over him from no further off than this, and comes down so much further than it has to. */
export const OVER = { from: 1.5, room: 0.12 };

/** How time goes by from when the last blow lands. */
export const KNOCKED_OUT = { pace: 0.24, lasts: 1.25 };
/**
 * When the end of a round is called and when who has won it, in seconds: from when the loser lies there, as the words would hide the best
 * of his fall, or from when the clock ran out, as the picture has room for them.
 */
export const CALLS = { knockout: { end: 0, winner: 1.7 }, time: { end: 0.35, winner: 1.9 } };
/** How long the end of a round is shown before the next one starts, and the end of the last one before the match is over. */
export const AFTERMATH = 5.6;
/** Two men who are both on their feet as a round ends step back to this far from each other, for so many seconds, before they show what they make of it. */
export const STEPS_BACK = { to: 1.6, takes: 0.27 };
