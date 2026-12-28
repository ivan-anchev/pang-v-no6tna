import type { Corner } from '../fight/presence';
import type { Happening } from '../match/happenings';
import { FULL_HEALTH } from '../match/rules';

/** How much each thing takes out of him, from 0 to 1. */
const COSTS = { light: 0.035, medium: 0, heavy: 0.075, jumped: 0.07, struck: { light: 0.04, medium: 0.07, heavy: 0.1 } };
/** How much of it he gets back each second. */
const RECOVERS = 0.028;
/** How tired he is for good with no health left. */
const WORN = 0.6;
/** How wet he gets each second at his most tired, and how much of it dries each second. */
const SWEATS = { rises: 0.035, dries: 0.004 };

/** How one man is holding up through a match: how out of breath he is, and how wet. Both go from 0 to 1. */
export class Condition {
  wet = 0;
  private spent = 0;
  private worn = 0;

  constructor(private readonly corner: Corner) {}

  get tired(): number {
    return Math.min(1, this.spent + this.worn);
  }

  /** `health` is what he has left. */
  advance(seconds: number, news: readonly Happening[], health: number): void {
    for (const each of news) this.spent = Math.min(1, this.spent + this.costOf(each));
    this.spent = Math.max(0, this.spent - RECOVERS * seconds);
    this.worn = WORN * (1 - health / FULL_HEALTH);
    this.wet = Math.min(1, Math.max(0, this.wet + (SWEATS.rises * this.tired - SWEATS.dries) * seconds));
  }

  private costOf(news: Happening): number {
    if (news.what === 'landed') return news.on === this.corner ? COSTS.struck[news.force] : 0;
    if (!('by' in news) || news.by !== this.corner) return 0;
    return news.what === 'thrown' ? COSTS[news.force] : news.what === 'jumped' ? COSTS.jumped : 0;
  }
}
