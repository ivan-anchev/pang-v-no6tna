import { Listener } from './happenings';
import type { MatchView } from './match';

/** Keeps an eye on the end of a round for whoever films it, shows it and calls it: they all wait until the loser lies there. */
export class LaidOut {
  private readonly listener = new Listener();
  private over = 0;
  private since = Infinity;

  /** When his back came down on the floor for good, in seconds from when the round was over. `Infinity` as long as it has not. */
  in(match: Pick<MatchView, 'happenings'>): number {
    for (const news of this.listener.hear(match)) {
      if (news.what === 'round-over') [this.over, this.since] = [news.time, Infinity];
      if (news.what === 'hit-the-floor' && news.zone === 'chest') this.since = Math.min(this.since, news.time - this.over);
    }
    return this.since;
  }
}
