import type { Contestant } from './contestant';
import { CHARGED } from './rules';

/** What a drag of smoke gives a man for his next blow that touches the other man. */
export interface Charge {
  /** When he got it, on the clock of `happenings`, in seconds. */
  readonly since: number;
  /** Seconds until it is gone. */
  readonly left: number;
}

/** How he can lose it without having struck: taken off his feet, out of time, or with the round. */
export type ChargeLost = 'floored' | 'time' | 'round';

/** One man's charge, if he has any. It doesn't add up: smoking again only starts its time anew. */
export class Charging {
  private now: Charge | null = null;

  get charge(): Charge | null {
    return this.now;
  }

  gain(at: number): void {
    this.now = { since: at, left: CHARGED.lasts };
  }

  /** Takes it from him. Returns whether he had one. */
  spend(): boolean {
    const had = this.now !== null;
    this.now = null;
    return had;
  }

  /** Goes on by so many seconds with the man who has it. Returns how he has just lost it, if he has. A blow that set out with it keeps it until it is past. */
  pass(seconds: number, { isDown, thrown }: Pick<Contestant, 'isDown' | 'thrown'>): ChargeLost | null {
    if (!this.now) return null;
    this.now = { ...this.now, left: Math.max(0, this.now.left - seconds) };
    const lost = isDown ? 'floored' : this.now.left === 0 && !thrown?.coming ? 'time' : null;
    if (lost) this.now = null;
    return lost;
  }
}
