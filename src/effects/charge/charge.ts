import type { Corner } from '../../fight/presence';
import type { Happening } from '../../match/happenings';

/** How long smoking serves him, in seconds, how soon the smoke is all round what he strikes with, and for how long it can be seen to run out. */
const LASTS = 8;
const COMES = 0.45;
const THINS = 2;
/** How much of it is left just before it is gone. */
const LEFT = 0.25;

/** Whether one man's next blow is charged, from what has happened: from his smoking until that blow gets to the other man, he falls, or he has waited too long. */
export class Charge {
  /** How long he has had it, in seconds, or null without it. */
  private held: number | null = null;

  constructor(private readonly by: Corner) {}

  /** How much smoke there is on him, from 0 to 1. */
  get smoke(): number {
    if (this.held === null) return 0;
    return Math.min(1, this.held / COMES, LEFT + (1 - LEFT) * (LASTS - this.held) / THINS);
  }

  lose(): void {
    this.held = null;
  }

  /** Hears what has happened over so many `seconds`. Returns the blow he has spent it on, if he has. */
  follow(seconds: number, news: readonly Happening[]): Extract<Happening, { on: Corner }> | null {
    if (this.held !== null && (this.held += seconds) > LASTS) this.lose();
    for (const each of news) {
      if (each.what === 'round-called') this.lose();
      if (!('by' in each) || each.by !== this.by) continue;
      if (each.what === 'smoked') this.held = 0;
      if (each.what === 'hit-the-floor') this.lose();
      if ('on' in each && this.held !== null) {
        this.lose();
        return each;
      }
    }
    return null;
  }
}
