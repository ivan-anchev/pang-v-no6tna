import type { Force, Height, SpecialName } from '../fight/presence';
import type { Contestant } from './contestant';

/** What someone may keep doing: quick punches, heavy blows on his feet, the charge that a single blow doesn't stop, ones from down in a crouch, ones out of the air, going for a hold, and stopping whatever comes on his guard. */
const HABITS = ['quick', 'heavy', 'charge', 'low', 'flying', 'throw', 'guard'] as const;
export type Habit = (typeof HABITS)[number];

/** How long it takes to forget half of what was seen of each, in seconds: quick punches come thick and fast. */
const REMEMBERS: Record<Habit, number> = { quick: 1.5, heavy: 5, charge: 5, low: 5, flying: 5, throw: 5, guard: 5 };
/** Something is a habit from this share of all he does on, and the more so the more of them it is. */
const FROM = 0.5;

/** What has been seen of a man of late, and what to expect of him for that. */
export class Habits {
  /** Each time counts for less as time goes by. */
  private readonly seen: Record<Habit, number> = { quick: 0, heavy: 0, charge: 0, low: 0, flying: 0, throw: 0, guard: 0 };

  /** `learns` is how much likelier each time makes the next of the same sort, if he does little else. */
  constructor(private readonly learns: number) {}

  /** Lets so many seconds go by. */
  fade(seconds: number): void {
    for (const habit of HABITS) this.seen[habit] *= 0.5 ** (seconds / REMEMBERS[habit]);
  }

  note(habit: Habit): void {
    this.seen[habit]++;
  }

  /** How often he has done that of late. */
  times(habit: Habit): number {
    return this.seen[habit];
  }

  /** How much more another one of that sort is to be reckoned with than a stranger's would be. */
  expects(habit: Habit): number {
    const all = HABITS.reduce((sum, each) => sum + this.seen[each], 0);
    return all === 0 ? 0 : this.learns * this.seen[habit] * Math.max(0, this.seen[habit] / all - FROM) / (1 - FROM);
  }
}

/** Whoever does the same again and again looks like a machine: how much of the wish for one more is left after it came once, or twice and more, running. */
const LEFT_AFTER = [1, 0.4, 0.04];

/** What a man himself has done last, and how many times running. A string of quick punches is one thing. */
export class Lately {
  private last: Habit | null = null;
  private times = 0;
  /** The blow he was in the middle of when last looked at, and whether he was going for a hold. */
  private id: number | null = null;
  private wasReaching = false;

  /** Takes in what he is throwing now, if anything, or whether he goes for a hold. */
  watch({ thrown, isReaching }: Pick<Contestant, 'thrown' | 'isReaching'>): void {
    const [before, wasReaching] = [this.id, this.wasReaching];
    [this.id, this.wasReaching] = [thrown?.id ?? null, isReaching];
    if (isReaching && !wasReaching) this.note('throw');
    if (!thrown || thrown.id === before) return;
    const habit = habitOf(thrown);
    if (habit !== this.last || habit !== 'quick' || before === null) this.note(habit);
  }

  private note(habit: Habit): void {
    [this.times, this.last] = [habit === this.last ? this.times + 1 : 1, habit];
  }

  /** How much he feels like that one now, from 0 to 1. */
  wants(next: Habit): number {
    return next === this.last ? LEFT_AFTER[Math.min(this.times, LEFT_AFTER.length - 1)]! : 1;
  }
}

export function habitOf({ force, height, special }: { force: Force; height: Height; special: SpecialName | null }): Habit {
  if (special === 'shoulder-charge') return 'charge';
  if (height === 'flying') return 'flying';
  if (force === 'light') return 'quick';
  return height === 'high' ? 'heavy' : 'low';
}
