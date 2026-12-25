/** How large a picture is lit, as shares of the screen's width and height, from the best down. */
const SIZES = [1, 0.9, 0.8, 0.7] as const;
/** A picture later than this many seconds came too late for a screen that shows sixty a second. One later than the second was no fault of its size: the page was away. */
const LATE = 1 / 52;
const AWAY = 0.25;
/** How many pictures are judged together, and how many late ones among them are too many. */
const JUDGED = 24;
const TOO_MANY = 6;
/** How many seconds without trouble it takes to try the next size up. Each time that turns out too much, the wait doubles, up to the longest. */
const WAIT = { first: 4, longest: 64 };

/** Picks the size at which pictures come in time: smaller at once when they run late, larger again only after they have long been on time. */
export class Pace {
  private rank = 0;
  private late = 0;
  private seen = 0;
  private calm = 0;
  private wait = WAIT.first;
  private hasTriedLarger = false;

  /** Tells it that the last picture took this many `seconds`. */
  tell(seconds: number): void {
    if (seconds > AWAY) return;
    this.seen++;
    this.calm += seconds;
    if (seconds > LATE) this.late++;
    if (this.late >= TOO_MANY) this.shrink();
    else if (this.seen >= JUDGED) this.judgeAfresh();
    if (this.calm >= this.wait && this.rank > 0) this.grow();
  }

  /** How large the next picture is to be, as a share of the screen's width and height. */
  get size(): number {
    return SIZES[this.rank]!;
  }

  private shrink(): void {
    if (this.hasTriedLarger) this.wait = Math.min(this.wait * 2, WAIT.longest);
    this.hasTriedLarger = false;
    this.rank = Math.min(this.rank + 1, SIZES.length - 1);
    this.calm = 0;
    this.judgeAfresh();
  }

  private grow(): void {
    this.hasTriedLarger = true;
    this.rank--;
    this.calm = 0;
    this.judgeAfresh();
  }

  private judgeAfresh(): void {
    this.late = 0;
    this.seen = 0;
  }
}
