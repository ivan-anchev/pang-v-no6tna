import type { Pair, Presence } from './presence';
import { Referee, type Hit } from './referee';

/** A man in a fight. */
export interface Combatant {
  /** Where he can be hit and what he strikes with, right now. */
  readonly presence: Presence;
  advance: (seconds: number) => void;
  /** Undoes the end of the last `advance`: no more than all of it. */
  takeBack: (seconds: number) => void;
  /** A blow of his has landed. */
  land: () => void;
  /** He has been hit. */
  take: (hit: Hit) => void;
}

/** How often the men are looked at, in seconds: often enough that a limb goes straight in between. */
const LOOK = 1 / 240;
/** How long both men freeze as a blow lands, in seconds. */
export const FREEZE = { light: 0.05, heavy: 0.09 };

/** Two men trading blows. It moves them on in small steps, and stops the clock at the very moment one lands. */
export class Exchange {
  private readonly referee = new Referee();
  /** Seconds left until they move again. */
  private frozen = 0;
  private seen: Pair<Presence>;

  constructor(private readonly men: Pair<Combatant>, private readonly onHit: (hit: Hit) => void = () => {}) {
    this.seen = this.look();
  }

  /** Lets `seconds` pass. Returns for how many of them the men moved: none of the time they were frozen. */
  advance(seconds: number): number {
    let [left, moved] = [seconds, 0];
    while (left > 1e-9) {
      const still = Math.min(this.frozen, left);
      this.frozen -= still;
      left -= still;
      if (left <= 1e-9) break;
      const step = left / Math.ceil(left / LOOK - 1e-6);
      const went = this.step(step);
      left -= went;
      moved += went;
    }
    return moved;
  }

  /** Moves both on by `seconds`, or up to the first blow that lands. Returns how far that was. */
  private step(seconds: number): number {
    const were = this.seen;
    for (const man of this.men) man.advance(seconds);
    this.seen = this.look();
    const landing = this.referee.watch(were, this.seen);
    if (!landing) return seconds;
    const over = seconds * (1 - landing.share);
    for (const man of this.men) man.takeBack(over);
    for (const hit of landing.hits) this.onHit(hit);
    // Those who strike land first: two at the same moment both do, before either is knocked out of it.
    for (const { by } of landing.hits) this.men[by].land();
    for (const hit of landing.hits) this.strike(hit);
    this.seen = this.look();
    return seconds - over;
  }

  private strike(hit: Hit): void {
    this.frozen = Math.max(this.frozen, FREEZE[hit.force]);
    this.men[hit.on].take(hit);
  }

  private look(): Pair<Presence> {
    return [this.men[0].presence, this.men[1].presence];
  }
}
