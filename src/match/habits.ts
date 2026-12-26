import type { Force, Height } from '../fight/presence';

/** What someone may keep doing: quick punches, heavy blows on his feet, ones from down in a crouch, and ones out of the air. */
const HABITS = ['quick', 'heavy', 'low', 'flying'] as const;
type Habit = (typeof HABITS)[number];

/** How long it takes to forget half of what was seen of each, in seconds: quick punches come thick and fast. */
const REMEMBERS: Record<Habit, number> = { quick: 1.5, heavy: 5, low: 5, flying: 5 };
/** One sort of blow is a habit from this share of all he throws on, and the more so the more of them it is. */
const FROM = 0.5;

/** What has been seen of a man's blows of late, and what to expect of him for that. */
export class Habits {
  /** Each blow counts for less as time goes by. */
  private readonly seen: Record<Habit, number> = { quick: 0, heavy: 0, low: 0, flying: 0 };

  /** `learns` is how much likelier each blow makes the next of the same sort, if he throws little else. */
  constructor(private readonly learns: number) {}

  /** Lets so many seconds go by. */
  fade(seconds: number): void {
    for (const habit of HABITS) this.seen[habit] *= 0.5 ** (seconds / REMEMBERS[habit]);
  }

  note(habit: Habit): void {
    this.seen[habit]++;
  }

  /** How much more another blow of that sort is to be reckoned with than a stranger's would be. */
  expects(habit: Habit): number {
    const all = HABITS.reduce((sum, each) => sum + this.seen[each], 0);
    return all === 0 ? 0 : this.learns * this.seen[habit] * Math.max(0, this.seen[habit] / all - FROM) / (1 - FROM);
  }
}

export const habitOf = ({ force, height }: { force: Force; height: Height }): Habit => (height === 'flying' ? 'flying' : force === 'light' ? 'quick' : height === 'high' ? 'heavy' : 'low');
