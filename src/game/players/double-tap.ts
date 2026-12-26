import type { Facing } from '../../character';

/** How soon the second tap has to follow the first, from when one goes down to when the other does, in seconds. */
const WITHIN = 0.2;

/** Hears two quick taps the same way. */
export class DoubleTap {
  private last: { way: Facing; at: number } | null = null;

  /** One goes down `at` so many milliseconds. Returns whether it is the second of two: a third starts anew. */
  hear(way: Facing, at: number): boolean {
    const isSecond = this.last?.way === way && at - this.last.at <= WITHIN * 1000;
    this.last = isSecond ? null : { way, at };
    return isSecond;
  }

  forget(): void {
    this.last = null;
  }
}
