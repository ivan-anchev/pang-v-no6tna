import type { Weight } from '../../../fight/presence';
import type { Tempo } from '../../../character/motion/pace';
import type { SpecialTempo } from '../../../character/motion/special';

/*
 * How quick Xiao Pang is with everything he throws, and how he jumps. Times are in seconds from the press: `lands` is when a blow gets there,
 * and the last line of its `pace` when he can do something else. A pace says when each moment of the movement comes, `[now, as drawn]`: to
 * make a blow quicker or slower, move the first numbers. What a blow does once it has landed is in `match/rules.ts`.
 */

/** His straight and the one to the body: `cocked` is when he has drawn back for it, `over` when he is back in his guard. */
export const LIGHT = { cocked: 0.027, lands: 0.095, link: 0.003, over: 0.3 };

/** The hook that ends a string takes him longer to get over: that hands the turn to the other man. */
export const LAST_LIGHT: Tempo = { lands: 0.12, spentBy: 0.17, pace: [[0, 0], [0.12, 0.095], [0.17, 0.145], [0.42, 0.3]] };

/** Over the top. The wind-up pays for being quick, the way down through the other man keeps its weight. */
export const OVERHAND: Tempo = {
  lands: 0.267, spentBy: 0.315,
  pace: [[0, 0], [0.11, 0.17], [0.205, 0.284], [0.267, 0.345], [0.31, 0.3945], [0.38, 0.484], [0.45, 0.566], [0.56, 0.69], [0.7, 0.84]],
};

/** Up out of a crouch, under the chin. */
export const UPPERCUT: Tempo = {
  lands: 0.217, spentBy: 0.295,
  pace: [[0, 0], [0.1, 0.18], [0.163, 0.29], [0.198, 0.345], [0.217, 0.375], [0.28, 0.445], [0.6, 0.75], [0.7, 0.84]],
};

/** Down at whoever is under him in the air. He keeps it out as he comes down behind it. */
export const HAMMER: Tempo = { lands: 0.18, spentBy: 0.32, pace: [[0, 0], [0.068, 0.12], [0.18, 0.288], [0.32, 0.375], [0.5, 0.75]] };

/** A jump: when he is deepest in his knees, off the floor and down again, how high it takes his hips, and how far with a walk key held, in metres. */
export const JUMP = { dipped: 0.035, leaves: 0.083, touches: 0.683, rises: 0.8, forward: 1.6, back: -1.3 };

/** The jump over the other man, on all but the same clock, and how deep he sinks for it. */
export const OVER = { sinks: 0.17, sunk: 0.045, leaves: 0.083, touches: 0.77, rises: 1.46 };

/** A dash in and one away: how long it takes him and how far it gets him. He is slow to stop, and gets less far than the other man. */
export const DASH = { forward: { seconds: 0.37, metres: 1 }, back: { seconds: 0.42, metres: -0.7 } };

/** His shoulder and the whole belly behind it: two heavy steps, over the first and the second of which nothing stops him but a second blow. He goes up to `goes` metres into it. */
export const SHOULDER_CHARGE: SpecialTempo = { lands: 0.43, pace: [[0, 0], [0.43, 0.43], [1.03, 1.03]], goes: 0.95, strikesFrom: 1.02 };

/** What his weight does for him, as he is the slower of the two: how much of a heavy's damage his do, and how much of any he takes. */
export const WEIGHT: Weight = { heavies: 1.15, takes: 0.9 };
