import { MathUtils } from 'three';

/** How far ahead a man gets at the most while something holds him, in seconds. He sets off as fast as he was going, and slows down the longer that takes. */
const MOST = 0.3;

/**
 * What a throw has set going doesn't stop because a slam holds both of them for a moment: their bodies go on, and what they do
 * afterwards takes them that much longer. The clock that says when either can do something else again knows nothing of it.
 */
export class Momentum {
  private since = 0;
  private ahead = 0;

  settle(): void {
    this.ahead = 0;
  }

  /** Something holds him for so many `seconds` more, `at` seconds into what he does. */
  hold(at: number, seconds: number): void {
    if (this.ahead === 0) this.since = at;
    this.ahead += (MOST - this.ahead) * (1 - Math.exp(-seconds / MOST));
  }

  /** How far his body is into what he does by `time`, which is over by `until`, both in seconds. */
  at(time: number, until: number): number {
    if (this.ahead === 0) return time;
    const left = Number.isFinite(until) ? MathUtils.clamp((until - time) / (until - this.since), 0, 1) : 1;
    return time + this.ahead * left;
  }
}
