import { CORNERS, type Pair } from '../fight/presence';
import type { Happening } from '../match/happenings';
import { scrapeOf, type Cue } from './cues';

/** For how long he still slides after he was last said to, in seconds of the match: that is said thirty times in each of them. */
const LASTS = 0.07;

/** Follows who slides over the paving. It goes on for as long as it is told, so there is no one moment to hear it at. */
export class Slides {
  private readonly heard: [Cue | null, Cue | null] = [null, null];
  private readonly since: [number, number] = [0, 0];

  /** How each man's slide sounds by now, or null for one who doesn't slide. */
  get now(): Pair<Cue | null> {
    return this.heard;
  }

  follow(news: readonly Happening[], seconds: number): void {
    for (const corner of CORNERS) {
      this.since[corner] += seconds;
      if (this.since[corner] > LASTS) this.heard[corner] = null;
    }
    for (const each of news) {
      if (each.what !== 'scraped') continue;
      this.heard[each.by] = scrapeOf(each.by, each.at, each.speed);
      this.since[each.by] = 0;
    }
  }

  stop(): void {
    this.heard.fill(null);
  }
}
