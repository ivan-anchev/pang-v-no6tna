import type { Pair, Presence } from './presence';
import { Referee, type Hit } from './referee';

/** What a blow does to the man it lands on. */
export type Effect =
  /** He reels from it, `back` metres away, or as far as it comes to him. After `stun` seconds he can do something else, or once he is through it if that isn't said. One that `shoves` throws him about as a heavy one does. */
  | { kind: 'reels'; stun?: number; back?: number; shoves?: boolean }
  /** He has his guard up, and takes it on his arms. */
  | { kind: 'guards'; stun: number; back?: number }
  /** He goes down, whatever it was, and gets up again. */
  | { kind: 'falls' }
  /** He goes down and stays there. */
  | { kind: 'beaten' };

/** What a hit comes to. It holds both of them for `held` seconds where it lands. */
export type Verdict = Effect & { held: number };

/** Without any rules but those of a hit, he reels from it as it comes. */
export const REELS_FROM_IT: Verdict = { kind: 'reels', held: 0.12 };

/** A man in a fight. */
export interface Combatant {
  /** Where he can be hit and what he strikes with, right now. */
  readonly presence: Presence;
  /** Whether he is in the middle of a strike. Nothing can land while nobody is. */
  readonly isStriking: boolean;
  advance: (seconds: number) => void;
  /** Undoes the end of the last `advance`: no more than all of it. */
  takeBack: (seconds: number) => void;
  /** Time goes by while a blow holds them both: he who took it starts to give way to it, and the other goes on after him. */
  hold: (seconds: number) => void;
  /** A blow of his has landed, and did that to the other man. */
  land: (effect: Effect) => void;
  /** The other man is there: what he struck him with stops at him, and doesn't go through. */
  stopAt: (other: Pick<Combatant, 'presence'>) => void;
  /** He has been hit. */
  take: (hit: Hit, effect: Effect) => void;
}

/** How often the men are looked at, in seconds: often enough that a limb goes straight in between. */
const LOOK = 1 / 240;

/** Two men trading blows. It moves them on in small steps, and stops the clock at the very moment one lands. */
export class Exchange {
  private readonly referee = new Referee();
  /** Seconds left until they move again. */
  private frozen = 0;
  /** Where they were at the last look, if anybody was striking. */
  private seen: Pair<Presence> | null = null;

  /** `judge` says what each hit does. */
  constructor(private readonly men: Pair<Combatant>, private readonly judge: (hit: Hit) => Verdict) {}

  /** Lets `seconds` pass. Returns for how many of them the men moved: none of the time they were frozen. */
  advance(seconds: number): number {
    let [left, moved] = [seconds, 0];
    while (left > 1e-9) {
      const still = Math.min(this.frozen, left);
      this.frozen -= still;
      left -= still;
      if (still > 0) {
        for (const man of this.men) man.hold(still);
        const seen = this.look();
        if (this.frozen === 0) this.seen = seen;
      }
      if (left <= 1e-9) break;
      const step = left / Math.max(1, Math.ceil(left / LOOK - 1e-6));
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
    this.seen = this.men.some(({ isStriking }) => isStriking) ? this.look() : null;
    // No strike is on its way the moment it starts, so the first look at one misses nothing.
    const landing = were && this.seen && this.referee.watch(were, this.seen);
    if (!landing) return seconds;
    const over = seconds * (1 - landing.share);
    for (const man of this.men) man.takeBack(over);
    const effects = landing.hits.map(this.judge);
    // Those who strike land first: two at the same moment both do, before either is knocked out of it.
    landing.hits.forEach(({ by }, i) => this.men[by].land(effects[i]!));
    landing.hits.forEach((hit, i) => this.strike(hit, effects[i]!));
    this.seen = this.look();
    return seconds - over;
  }

  private strike(hit: Hit, effect: Verdict): void {
    this.frozen = Math.max(this.frozen, effect.held);
    this.men[hit.on].take(hit, effect);
  }

  /** Both as they are, with what either has struck with stopped at the other. */
  private look(): Pair<Presence> {
    const [one, other] = this.men;
    other.stopAt(one);
    one.stopAt(other);
    return [one.presence, other.presence];
  }
}
