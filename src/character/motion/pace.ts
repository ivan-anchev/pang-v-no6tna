import type { Vec3 } from '../../geometry/sdf';
import { scale } from '../../geometry/vec';
import type { Addition, WayBack } from './act';
import type { OnItsWay } from './courses';
import type { Planted } from './stride';
import type { Move } from './track';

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

/** The steps that go with a blow at its pace, out of the speed each foot has on its way. */
export const stridesAtPace = (pace: Pace, create: (distance: number, planted?: Planted) => Move) => (distance: number, planted?: Planted): Move => {
  const [at, was] = pace[1]!;
  const asDrawn = (foot: Vec3 | OnItsWay) => ('speed' in foot ? { ...foot, speed: scale(foot.speed, at / was) } : foot);
  const { footL, footR } = planted ?? {};
  return atPace(pace, create(distance, { ...(footL && { footL: asDrawn(footL) }), ...(footR && { footR: asDrawn(footR) }) }));
};

/** When a moment of a movement comes at `pace`, of which only is known when it was drawn. */
export function nowAt(pace: Pace, was: number): number {
  const drawnAt = throughPairs(pace);
  let [from, to] = [pace[0]![0], pace.at(-1)![0]];
  // Half as far apart each time: a hair's breadth of a second after thirty.
  for (let halving = 0; halving < 30; halving++) {
    const middle = (from + to) / 2;
    if (drawnAt(middle) < was) from = middle;
    else to = middle;
  }
  return to;
}

/** How a blow goes: when it lands and when it has lost its weight, in seconds, and its pace. What is left of it once it has landed is what he pays for it. */
export interface Tempo {
  lands: number;
  spentBy?: number;
  pace: Pace;
}

export const atTempo = ({ pace, ...when }: Tempo, blow: Addition): Addition => ({ ...atPace(pace, blow), ...when });

/** What a blow has held is back up to its pace so many seconds after it lets go. */
export const GETS_GOING = 0.08;

/** How far something gets in so many seconds after a blow that held it lets go of it, in seconds of its own: it starts from rest. */
export const goneIn = (seconds: number, getsGoing = GETS_GOING): number => (seconds < getsGoing ? seconds ** 2 / (2 * getsGoing) : seconds - getsGoing / 2);

/** `movement` as it is once it has landed at `from`: it goes `runsOn` further while that holds him, and from rest through all the rest of it in `takes` seconds. */
export function withTheRestIn<Kind extends Timed>(movement: Kind, { from, runsOn, takes, getsGoing }: WayBack): Kind {
  const held = from + runsOn;
  const rate = (movement.duration - held) / goneIn(takes, getsGoing);
  return { ...movement, duration: held + takes, sample: (time: number, ...rest: never[]) => movement.sample(time < held ? time : held + goneIn(time - held, getsGoing) * rate, ...rest) };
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
