import type { Corner } from '../fight/presence';
import type { Happening } from '../match/happenings';
import { scrapeOf, streamAt, type Ongoing } from './cues';

/** For how long a man still slides after he was last said to, in seconds of the match: that is said thirty times in each of them. */
const SLIDES_ON = 0.07;

/** What goes on for a while instead of being over at once: a man who slides over the paving, and one who stands at the pillar. */
export type Lasts = `slide-${Corner}` | 'stream';

/** Follows what goes on, for as long as it is told. */
export class Lasting {
  private readonly on = new Map<Lasts, { heard: Ongoing; left: number }>();

  /** What goes on now, and how it sounds by now. */
  get now(): { what: Lasts; heard: Ongoing }[] {
    return [...this.on].map(([what, { heard }]) => ({ what, heard }));
  }

  follow(news: readonly Happening[], seconds: number): void {
    for (const [what, sound] of this.on) {
      sound.left -= seconds;
      if (sound.left < 0) this.on.delete(what);
    }
    for (const each of news) {
      if (each.what === 'scraped') this.on.set(`slide-${each.by}`, { heard: scrapeOf(each.by, each.at, each.speed), left: SLIDES_ON });
      if (each.what !== 'at-the-pillar') continue;
      if (each.does === 'begins') this.on.set('stream', { heard: streamAt(each.at), left: Infinity });
      if (each.does === 'ends') this.on.delete('stream');
    }
  }

  stop(): void {
    this.on.clear();
  }
}
