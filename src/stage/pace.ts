import type { Picked } from './picked';

/** What a change in the picture would fall into: a `cut` to another scene hides it, a `calm` moment draws no eyes to it, and while they are `fighting` it would be in the way. */
export type Moment = 'cut' | 'calm' | 'fighting';

/** How it went with one picture. */
export interface Went {
  /** How long after the one before it came, in seconds. */
  after: number;
  /** How long the graphics card took over the last one that is done, in seconds. */
  drawnIn: number;
  moment: Moment;
}

/** A picture later than this many seconds came too late for a screen that shows sixty a second. One later than the second was no fault of its own: the page was away. */
const LATE = 1 / 52;
const AWAY = 0.25;
/** A card that is done sooner than this isn't what made a picture late. A browser that saves power shows only thirty a second, and a cheaper picture would change nothing. */
const BUSY = 0.012;
/** How many pictures are judged together, and how many late ones among them are too many. */
const JUDGED = 24;
const TOO_MANY = 6;
/** With the card done this soon there is room for a better picture. */
const ROOM = 0.01;
/** How many of the last pictures that is judged by, about. */
const REMEMBERED = 60;
/** How many seconds without trouble it takes to try a better one. Each time that turns out too much, the wait doubles, up to the longest. */
const WAIT = { first: 20, longest: 320 };

/**
 * Picks how good a picture there is time for: one step cheaper as soon as they run late and nobody is in the middle of a blow, and one step
 * better only after they have long been in time, behind a cut. So nobody sees it get better, and it never goes back and forth.
 */
export class Pace {
  picked: Picked = 'automatic';
  /** How many steps below the best there is time for. */
  private found = 0;
  private late = 0;
  private seen = 0;
  private isTooMuch = false;
  private calm = 0;
  private drawnIn = 0;
  private wait = WAIT.first;
  private hasTriedBetter = false;

  /** There are so many `steps`, the best one among them. */
  constructor(private readonly steps: number) {}

  /** How many steps below the best the next picture is to be. */
  get step(): number {
    return { automatic: this.found, best: 0, fast: this.steps - 1 }[this.picked];
  }

  /** Whether they run late and there is nothing cheaper to go down to. */
  get isBeaten(): boolean {
    return this.isTooMuch && (this.picked !== 'automatic' || this.found === this.steps - 1);
  }

  tell({ after, drawnIn, moment }: Went): void {
    if (after > AWAY) return;
    this.drawnIn += (drawnIn - this.drawnIn) / REMEMBERED;
    this.judge(after > LATE && drawnIn > BUSY);
    this.calm = this.isTooMuch ? 0 : this.calm + after;
    if (this.picked !== 'automatic' || this.isBeaten) return;
    if (this.isTooMuch && moment !== 'fighting') this.goDown();
    else if (moment === 'cut' && this.calm >= this.wait && this.drawnIn < ROOM && this.found > 0) this.goUp();
  }

  private judge(isLate: boolean): void {
    this.seen++;
    if (isLate) this.late++;
    if (this.late >= TOO_MANY) this.isTooMuch = true;
    if (this.seen < JUDGED) return;
    // What was too much in the middle of a blow may be over by the end of it.
    this.isTooMuch = this.late >= TOO_MANY;
    [this.seen, this.late] = [0, 0];
  }

  private goDown(): void {
    if (this.hasTriedBetter) this.wait = Math.min(this.wait * 2, WAIT.longest);
    this.hasTriedBetter = false;
    this.goTo(this.found + 1);
  }

  private goUp(): void {
    this.hasTriedBetter = true;
    this.goTo(this.found - 1);
  }

  private goTo(step: number): void {
    this.found = step;
    [this.seen, this.late, this.calm, this.isTooMuch] = [0, 0, 0, false];
  }
}
