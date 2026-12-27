import type { Force, Height, SpecialName } from '../fight/presence';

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

/*
 * How a fight feels. These say what a blow does once it has landed. How quick each blow is on its way there and back is in `timing.ts`
 * of the man who throws it: what is left of it once it has landed, against the stun here, says who is free first.
 */

/** How long both men freeze as a blow lands, on a guard too. Longer hits harder, and too long feels sticky. */
export const FREEZE: Record<Force | 'knockout', number> = {
  light: 0.12,
  medium: 0.16,
  heavy: 0.2,
  /** The one that ends a round. Time goes by slowly from then on. */
  knockout: 0.4,
};

/** Two blows that get there within so many seconds of each other land together: the heavier one wins, and two as heavy both count. */
export const TOGETHER = 3 / 60;

/** What a blow gains that catches a man on his way into one of his own: its damage times so much, so many seconds more to get over it, and a pause to see it by if it is a heavy one. */
export const COUNTER = { damage: 1.2, stun: 0.07, freeze: 0.35 };

/** How long a clean blow keeps him from doing anything, from when they move again. More of it, and he who struck gets more turns in a row. */
export const STUN: Record<Force | 'last', number> = { light: 0.28, medium: 0.38, heavy: 0.47, /** The last of a string of quick ones. */ last: 0.33 };
/** The same for one he takes on his guard. Less of it, and guarding pays more. A heavy from below leaves him the time to hit back: it goes under everything and takes him who doesn't stop it off his feet, so it has to cost something. `OFF_BALANCE` in `figure.ts` does the rest. */
export const GUARD_STUN: Record<Force | 'last' | 'fromBelow', number> = { light: 0.17, medium: 0.25, heavy: 0.33, last: 0.2, fromBelow: 0.25 };

/** The blows only one of them has cost him who throws them this much more than the other man when a guard stops them: he is free so many seconds after that one. One that isn't here leaves him with all the rest of it to get over. */
export const BEHIND: Partial<Record<SpecialName, number>> = { 'shoulder-charge': 3 / 60, 'lunging-kick': 8 / 60 };
/** A blow that doesn't stop a man on his way in holds them both for no longer than this. */
export const SHRUGGED_OFF = { freeze: 0.08 };

/** What the shoulder charge does with all of a heavy man behind it: it sends the other so far through the air, or pushes his guard so far back, in metres, and holds them both for so long where it lands clean. */
export const RUN_OVER = { sends: 1.5, pushes: 0.55, freeze: 0.3 };

/** How far a blow sends him back, in metres. More of it, and strings run out of reach sooner. What he has no room for behind him, he who struck gives. */
export const KNOCKS_BACK = {
  hit: { light: 0.25, medium: 0.45, heavy: 0.6, last: 0.9 },
  /** One from below leaves him near enough to answer. */
  guarded: { light: 0.18, medium: 0.34, heavy: 0.45, last: 0.35, fromBelow: 0.24 },
} satisfies Record<'hit' | 'guarded', Partial<Record<Force | 'last' | 'fromBelow', number>>>;

/** What a clean blow takes off, a quick one from down in a crouch, and how much more a heavy one does that comes down on his head: one from below knocks him over instead. */
export const DAMAGE: Record<Force, number> = { light: 4, medium: 8, heavy: 12 };
export const LOW_LIGHT_DAMAGE = 3;
export const HEAVY_TO_THE_HEAD = 1.4;
/** How much of that each blow in a row takes off, before he gets to do anything in between. Those after the last do as much as it. */
export const IN_A_ROW = [1, 1, 0.8, 0.6, 0.5] as const;
/** What a blow costs him who takes it on his guard. It never finishes him. */
export const CHIPPED: Record<Force, number> = { light: 0, medium: 1, heavy: 2 };

/**
 * What a drag of smoke does for his next blow that touches the other man: he has so many seconds for it, and it takes off so many times as
 * much, or as much as a counter does and a tenth more if it is one as well. A clean one lands like the next harder one, and a heavy one puts
 * him on the floor, with a pause to see it by. A guard still stops it, but that costs him more of his health and sends him further back.
 */
export const CHARGED = { lasts: 8, damage: 1.5, onACounter: 0.1, freeze: 0.3, chips: 4, pushes: { light: 0.34, medium: 0.45, heavy: 0.6 } satisfies Record<Force, number> };

/** Light and heavy count as pressed together with no more than this between them, whichever goes down first. */
export const TOGETHER_WITHIN = 0.05;
/** What it costs a man to be thrown, whoever throws him, and how long both are held as his back hits the floor: as long as by a heavy, and no longer, as nobody can guard against it and it comes often. */
export const THROWN = { damage: 12, freeze: FREEZE.heavy };
/** How soon he has to press both himself to break a hold, and how far apart that leaves the two. */
export const BREAKS = { within: 0.2, apart: 1.5 };
/** Nobody gets hold of a man who has been on his feet and over the last blow for less than this. */
export const STEADY_AFTER = 0.1;

/** No string goes on for ever: with so many blows in a row a light one sends him out of reach, and anything harder puts him on the floor, where nobody can hit him, and he gets up free. */
export const STRING = 3;

/** Which blows the guard of a man on his feet stops, and that of a crouching one. */
export const STOPS: Record<'standing' | 'crouching', readonly Height[]> = { standing: ['high', 'flying', 'rising'], crouching: ['high', 'low', 'rising'] };
/** Someone who holds back shuts his guard once a blow is on its way to him from no further off than this. */
export const MINDS_FROM = 1.95;

/** Where they start, from the middle of the stage, and the furthest they may get from each other. */
export const STARTS_AT = 0.95;
export const FURTHEST_APART = 3.6;

/** What two men keep between them on top of what keeps their bodies apart, so that their fists pass each other whichever way round they stand. */
export const FISTS_PASS = 0.02;

/** How far a heavy at most moves the other man back to have room, in metres. */
export const MAKES_ROOM = 0.25;

/** A jump towards the other man goes over him from no further off than this, and comes down so much further than it has to. */
export const OVER = { from: 1.5, room: 0.12 };

/** How time goes by once the last blow lets go of them, until so long after it landed. */
export const KNOCKED_OUT = { pace: 0.24, lasts: FREEZE.knockout + 1.25 };
/**
 * When the end of a round is called and when who has won it, in seconds: from when the loser lies there, as the words would hide the best
 * of his fall, or from when the clock ran out, as the picture has room for them.
 */
export const CALLS = { knockout: { end: 0, winner: 1.7 }, time: { end: 0.35, winner: 1.9 } };
/** How long the end of a round is shown before the next one starts, and the end of the last one before the match is over. */
export const AFTERMATH = 6;
/** Nobody has to wait for all of that: any key ends it once so long has gone by since the clock ran out, or since time went on as always after a knock-out. It then takes so long to go dark. */
export const HURRIES_ON = { from: 1.5, takes: 0.45 };
/** Two men who are both on their feet as a round ends step back to this far from each other, for so many seconds, before they show what they make of it. */
export const STEPS_BACK = { to: 1.6, takes: 0.27 };

/**
 * A man who asks for a breather waits so long at most for a moment to take it, and both have to have stood ready for so long before he goes. It lasts so long, and any key
 * ends it from so far into it on. After it the two face each other for a moment before they fight on.
 */
export const BREATHER = { waits: 1, settles: 0.25, lasts: 12.85, skippedFrom: 1, faces: 0.5 };
