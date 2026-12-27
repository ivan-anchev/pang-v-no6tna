import type { Corner } from '../fight/presence';
import type { Happening } from '../match/happenings';
import { unhurried, type Cue } from './cues';

/** For how long after his trunk has come down, or a throw has put him on his back, what else of it gets to the floor is part of that, in seconds. */
const COMES_DOWN = { falls: 0.15, slammed: 0.17 };

/** Follows who throws whom and who comes down, which decides what of it is worth hearing, and how loud. */
export class Falls {
  /** Until when each man's trunk is already heard on the floor. */
  private readonly isDownUntil: [number, number] = [-Infinity, -Infinity];
  /** Who throws the other man and hasn't smoked on it yet, and whether he has let him fly by now. */
  private thrower: { who: Corner; hasLetGo: boolean } | null = null;

  /** What is left of the `cues` for something that has happened. */
  tune(news: Happening, cues: Cue[]): Cue[] {
    this.follow(news);
    if (news.what === 'hit-the-floor' && (news.zone === 'chest' || news.zone === 'belly')) return this.comesDown(news) ? cues : [];
    if (news.what === 'drew' || news.what === 'smoked') return this.smokes(news, cues);
    return cues;
  }

  private follow(news: Happening): void {
    switch (news.what) {
      case 'grabbed':
        this.thrower = { who: news.by, hasLetGo: false };
        break;
      case 'threw':
        if (news.beat.is !== 'lets-go') break;
        this.thrower = { who: news.by, hasLetGo: true };
        // The slam tells of his back, however much earlier a part of it gets there.
        this.isDownUntil[news.on] = Infinity;
        break;
      case 'slammed':
        this.isDownUntil[news.on] = news.time + COMES_DOWN.slammed;
        break;
      case 'broke-free': case 'round-called':
        this.thrower = null;
        this.isDownUntil.fill(-Infinity);
        break;
    }
  }

  /** Once he has let go of the other man, he has time for one drag. Before that he only puts it between his lips, to have both hands free. */
  private smokes({ what, by }: Extract<Happening, { what: 'drew' | 'smoked' }>, cues: Cue[]): Cue[] {
    if (by !== this.thrower?.who) return cues;
    if (!this.thrower.hasLetGo) return [];
    if (what === 'smoked') this.thrower = null;
    return cues.map((cue) => unhurried(cue, what));
  }

  /** A trunk comes down as one: whichever part of it is first is heard for all of it. */
  private comesDown({ by, time }: Extract<Happening, { what: 'hit-the-floor' }>): boolean {
    if (time < this.isDownUntil[by]) return false;
    this.isDownUntil[by] = time + COMES_DOWN.falls;
    return true;
  }
}
