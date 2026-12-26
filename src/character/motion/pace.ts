import type { Addition, WayBack } from './act';

/** When each moment of something comes instead of when it was drawn: `[at, was]` pairs in seconds, from its start to its end. In between, it speeds up and slows down smoothly. */
export type Pace = readonly (readonly [at: number, was: number])[];

/** Anything that is sampled as time goes by. */
interface Timed {
  duration: number;
  sample: (time: number, ...rest: never[]) => unknown;
}

/** The same movement at another pace: the same way there, through the same poses, sooner or later. */
export function atPace<Kind extends Timed>(pace: Pace, movement: Kind): Kind {
  const drawnAt = throughPairs(pace);
  return { ...movement, duration: pace.at(-1)![0], sample: (time: number, ...rest: never[]) => movement.sample(drawnAt(time), ...rest) };
}

/** How a blow goes: when it lands and when it has lost its weight, in seconds, and its pace. What is left of it once it has landed is what he pays for it. */
export interface Tempo {
  lands: number;
  spentBy?: number;
  pace: Pace;
}

export const atTempo = ({ pace, ...when }: Tempo, blow: Addition): Addition => ({ ...atPace(pace, blow), ...when });

/** `movement` from `from` on made to take `takes` seconds, without anything before that changing. */
export function withTheRestIn<Kind extends Timed>(movement: Kind, { from, takes }: WayBack): Kind {
  const rate = (movement.duration - from) / takes;
  return { ...movement, duration: from + takes, sample: (time: number, ...rest: never[]) => movement.sample(from + (time - from) * (time > from ? rate : 1), ...rest) };
}

/** A smooth way through the pairs that never turns back. */
function throughPairs(pairs: Pace): (at: number) => number {
  const rates = pairs.slice(1).map(([at, was], i) => (was - pairs[i]![1]) / (at - pairs[i]![0]));
  const slopes = pairs.map((_, i) => {
    const [before, after] = [rates[i - 1] ?? rates[i]!, rates[i] ?? rates[i - 1]!];
    return (2 * before * after) / (before + after);
  });
  return (at) => {
    const next = Math.max(1, pairs.findIndex(([later]) => later >= at));
    const last = pairs.at(-1)!;
    if (at >= last[0]) return last[1] + (at - last[0]);
    const [[from, was], [to, will]] = [pairs[next - 1]!, pairs[next]!];
    const span = to - from;
    const t = (at - from) / span;
    const gone = t ** 2 * (3 - 2 * t);
    return was + (will - was) * gone + slopes[next - 1]! * span * t * (1 - t) ** 2 - slopes[next]! * span * t ** 2 * (1 - t);
  };
}
