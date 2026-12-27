import { CORNERS, type Corner, type Pair } from '../fight/presence';
import { Listener, type Happening } from '../match/happenings';
import { LaidOut } from '../match/laid-out';
import type { MatchView } from '../match/match';
import { breathOf, callsOf, cuesOf, lightsUp, type Cue } from './cues';
import { Falls } from './falls';
import { Lasting } from './lasting';

/** From how tired on a man is heard to breathe, from 0 to 1, and how many seconds lie between two breaths then and when he can't go on. */
const PANTS = { from: 0.3, every: { least: 1.15, most: 2.7 } };

/** All that is needed of a match to hear it. */
export type Heard = Pick<MatchView, 'men' | 'happenings'>;

/** Follows a match, and says what is to be heard of it now. */
export class Ear {
  private readonly listener = new Listener();
  private readonly laidOut = new LaidOut();
  private lies = false;
  /** How the last round ended. */
  private over: Extract<Happening, { what: 'round-over' }> | null = null;
  private match: Heard | null = null;
  private waiting: Cue[] = [];
  private falls = new Falls();
  private readonly going = new Lasting();
  private readonly smoking: [boolean, boolean] = [false, false];
  private readonly untilBreath: [number, number] = [0, 0];

  constructor(private readonly chance: () => number) {}

  /** What can be heard to go on now, and how it sounds by now. */
  get lasting(): Lasting['now'] {
    return this.going.now;
  }

  /** Nothing goes on any more, or is still to come. */
  hush(): void {
    this.waiting = [];
    this.going.stop();
  }

  /** What there is to hear of the last `seconds`, in which the match went on at that `pace`. `tired` is how tired each of them is, from 0 to 1. */
  hear(match: Heard, seconds: number, tired: Pair<number>, pace = 1): Cue[] {
    if (match !== this.match) this.turnTo(match);
    const lips = (corner: Corner) => match.men[corner].whereIs('lips');
    const all = this.listener.hear(match);
    this.going.follow(all, seconds * pace);
    for (const news of all) {
      if (news.what === 'round-over') this.over = news;
      this.waiting.push(...this.falls.tune(news, cuesOf(news, lips, this.chance)));
    }
    if (this.loserLies(match) && this.over) this.waiting.push(...callsOf(this.over, lips));
    for (const corner of CORNERS) {
      if (this.startsToSmoke(corner, match)) this.waiting.push(...lightsUp(corner, lips(corner)));
      if (this.breathes(corner, match, seconds, tired[corner])) this.waiting.push(breathOf(corner, lips(corner), tired[corner]));
    }
    return this.takeDue(seconds);
  }

  /** Nothing of one match is still to be heard in the next. */
  private turnTo(match: Heard): void {
    [this.match, this.falls] = [match, new Falls()];
    this.hush();
  }

  /** He has just come down for good. */
  private loserLies(match: Heard): boolean {
    const was = this.lies;
    this.lies = this.laidOut.in(match) < Infinity;
    return this.lies && !was;
  }

  /** Smoking is the trick of both. */
  private startsToSmoke(corner: Corner, { men }: Heard): boolean {
    const was = this.smoking[corner];
    this.smoking[corner] = men[corner].doing.hands === 'trick';
    return this.smoking[corner] && !was;
  }

  private breathes(corner: Corner, { men }: Heard, seconds: number, tired: number): boolean {
    this.untilBreath[corner] -= seconds;
    if (this.untilBreath[corner] > 0 || tired < PANTS.from || men[corner].isReeling) return false;
    const { least, most } = PANTS.every;
    this.untilBreath[corner] = (most + (least - most) * tired) * (0.85 + 0.3 * this.chance());
    return true;
  }

  private takeDue(seconds: number): Cue[] {
    const due = this.waiting.filter(({ after }) => after <= 0);
    this.waiting = this.waiting.filter(({ after }) => after > 0).map((cue) => ({ ...cue, after: cue.after - seconds }));
    return due;
  }
}
