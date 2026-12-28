import type { Force, Pair, Presence } from './presence';
import { Referee, type Hit } from './referee';

/** What a blow does to the man it lands on. */
export type Effect =
  /** He reels from it, `back` metres away, or as far as it comes to him. After `stun` seconds he can do something else, or once he is through it if that isn't said. One that `shoves` throws him about as a heavy one does. */
  | { kind: 'reels'; stun?: number; back?: number; shoves?: boolean }
  /** He has his guard up, and takes it on his arms. He who threw it is free `behind` seconds after him, or once he is through with it if that isn't said. */
  | { kind: 'guards'; stun: number; back?: number; behind?: number }
  /** It hurts him and doesn't stop him: he goes on with what he was at. */
  | { kind: 'shrugs' }
  /** He goes down, whatever it was, and gets up again. One that `sends` him flying carries him so many metres through the air first. */
  | { kind: 'falls'; sends?: number }
  /** The same, and he stays there, so he may go so many metres `beyond` the end of the stage. One that `knocksOver` a man on his feet has him go all the way he would if he got up again. */
  | { kind: 'beaten'; sends?: number; knocksOver?: boolean; beyond?: number };

/** What a hit comes to. It holds both of them for `held` seconds where it lands. */
export type Verdict = Effect & { held: number };

/** Without any rules but those of a hit, he reels from it as it comes. */
export const REELS_FROM_IT: Verdict = { kind: 'reels', held: 0.12 };

/** One that glances off a man snaps back as if off his guard, and leaves him alone. */
const GLANCES: Effect = { kind: 'guards', stun: 0 };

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

/** From the lightest on. */
const WEIGHTS: readonly Force[] = ['light', 'medium', 'heavy'];
/** Of blows that land together the heaviest, or all that are as heavy. */
const winning = (hits: readonly Hit[]): readonly Hit[] => {
  const heaviest = Math.max(...hits.map(({ force }) => WEIGHTS.indexOf(force)));
  return hits.filter(({ force }) => WEIGHTS.indexOf(force) === heaviest);
};

/** A blow that has got there with one of the other man's still under way: it waits for that one, for so many seconds more. */
interface Meeting {
  hit: Hit;
  left: number;
}

/** Two men trading blows. It moves them on in small steps, and stops the clock at the very moment one lands. */
export class Exchange {
  private readonly referee = new Referee();
  /** Seconds left until they move again. */
  private frozen = 0;
  /** Where they were at the last look, if anybody was striking. */
  private seen: Pair<Presence> | null = null;
  private meeting: Meeting | null = null;

  /** `judge` says what each hit does, and is told whether each man has landed one. Two blows that land within so many seconds land `together`: the heavier one wins, and as heavy ones both count. */
  constructor(private readonly men: Pair<Combatant>, private readonly judge: (hit: Hit, traded: boolean) => Verdict, private readonly together = 0) {}

  /** Whether nothing holds the two, nor any blow that has got there waits for another. */
  get isOpen(): boolean {
    return this.frozen === 0 && !this.meeting;
  }

  /** Holds both men where they are for so many seconds, as a blow would. */
  pause(seconds: number): void {
    this.frozen = Math.max(this.frozen, seconds);
  }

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
    const { meeting } = this;
    // He whose blow is there already waits with it.
    const moving = meeting ? [this.men[meeting.hit.on]] : this.men;
    for (const man of moving) man.advance(seconds);
    this.seen = this.men.some(({ isStriking }) => isStriking) ? this.look() : null;
    // No strike is on its way the moment it starts, so the first look at one misses nothing.
    if (were && this.seen) for (const by of this.referee.glances(were, this.seen)) this.men[by].land(GLANCES);
    const landing = were && this.seen && this.referee.watch(were, this.seen);
    if (meeting) meeting.left -= seconds;
    if (!landing) {
      if (meeting && (meeting.left <= 0 || !this.seen)) this.settle([meeting.hit]);
      return seconds;
    }
    const over = seconds * (1 - landing.share);
    for (const man of moving) man.takeBack(over);
    const [first] = landing.hits;
    if (!meeting && landing.hits.length === 1 && this.isAnswered(first!)) {
      this.meeting = { hit: first!, left: this.together };
      this.seen = this.look();
    } else this.settle([...(meeting ? [meeting.hit] : []), ...landing.hits]);
    return seconds - over;
  }

  /** Whether the man it lands on has a blow of his own under way, and no lighter one: it may get there with it. */
  private isAnswered({ on, force }: Hit): boolean {
    const answer = this.men[on].presence.strike;
    return this.together > 0 && !!answer?.live && WEIGHTS.indexOf(answer.force) >= WEIGHTS.indexOf(force);
  }

  /** Has all of that land now, or the heaviest of it. */
  private settle(hits: readonly Hit[]): void {
    this.meeting = null;
    const landed = winning(hits);
    const effects = landed.map((hit) => this.judge(hit, landed.length > 1));
    // Those who strike land first: two at the same moment both do, before either is knocked out of it.
    landed.forEach(({ by }, i) => this.men[by].land(effects[i]!));
    landed.forEach((hit, i) => this.strike(hit, effects[i]!));
    this.seen = this.look();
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
