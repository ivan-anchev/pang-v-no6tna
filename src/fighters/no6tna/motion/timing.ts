import type { Weight } from '../../../fight/presence';
import type { Tempo } from '../../../character/motion/pace';
import type { SpecialTempo } from '../../../character/motion/special';

/*
 * How quick No6tna is with everything he throws, and how he jumps. Times are in seconds from the press: `lands` is when a blow gets there,
 * and the last line of its `pace` when he can do something else. A pace says when each moment of the movement comes, `[now, as drawn]`: to
 * make a blow quicker or slower, move the first numbers. What a blow does once it has landed is in `match/rules.ts`.
 */

/** His straight and the one to the body: `cocked` is when he has drawn back for it, `over` when he is back in his guard. */
export const LIGHT = { cocked: 0.03, lands: 0.095, over: 0.27 };

/** The hook that ends a string takes him longer to get over: that hands the turn to the other man. */
export const LAST_LIGHT: Tempo = { lands: 0.12, spentBy: 0.17, pace: [[0, 0], [0.12, 0.095], [0.17, 0.145], [0.42, 0.27]] };

/** Two quick steps and the kick to the head. The steps come at 0.115 and 0.25 as drawn. */
export const HIGH_KICK: Tempo = {
  lands: 0.24,
  pace: [[0, 0], [0.075, 0.115], [0.155, 0.25], [0.24, 0.4], [0.28, 0.44], [0.4, 0.56], [0.55, 0.72], [0.63, 0.8]],
};

/** The same leg swept round at the other man's ankles. It goes under most of what he throws, so he takes his time to wind up for it: the leg itself is as quick as ever. */
export const SWEEP: Tempo = {
  lands: 0.25,
  pace: [[0, 0], [0.08, 0.1], [0.165, 0.215], [0.25, 0.4], [0.305, 0.47], [0.44, 0.6], [0.59, 0.72], [0.68, 0.8]],
};

/** Kept out in front of him in the air: the last he can start it before he lands is `airTime`. */
export const FLYING_KICK = { lands: 0.17, leaves: 0.33, over: 0.57, airTime: 0.22 };

/** Straight up under a man who comes down on him: he is there almost at once, and for the rest of it anybody can have him. */
export const RISING_KNEE: SpecialTempo = { lands: 0.1, pace: [[0, 0], [0.1, 0.1], [0.8, 0.8]], goes: 0.2, strikesFrom: 1.02 };

/** One long, low step and the sole of his foot into the other man's belly. */
export const LUNGING_KICK: SpecialTempo = { lands: 0.3, pace: [[0, 0], [0.3, 0.3], [0.75, 0.75]], goes: 0.7, strikesFrom: 1.2 };

/** A jump: when he is deepest in his knees, off the floor and down again, how high it takes his hips, and how far with a walk key held, in metres. */
export const JUMP = { dipped: 0.028, leaves: 0.067, touches: 0.667, rises: 0.8, forward: 1.8, back: -1.5 };

/** The jump over the other man, on all but the same clock, and how deep he sinks for it. */
export const OVER = { sinks: 0.15, sunk: 0.035, leaves: 0.067, touches: 0.73, rises: 1.5 };

/** A dash in and one away: how long it takes him and how far it gets him. It is what he has over the other man. */
export const DASH = { forward: { seconds: 0.3, metres: 1.3 }, back: { seconds: 0.38, metres: -0.95 } };

/** His blows do what everybody's do, and so do those he takes. */
export const WEIGHT: Weight = { heavies: 1, takes: 1 };
