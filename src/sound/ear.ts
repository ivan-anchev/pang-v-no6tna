import { CORNERS, type Corner, type Pair } from '../fight/presence';
import { Listener, type Happening } from '../match/happenings';
import { LaidOut } from '../match/laid-out';
import type { MatchView } from '../match/match';
import { breathOf, callsOf, cuesOf, drawsOnce, lightsUp, type Cue } from './cues';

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
  private readonly smoking: [boolean, boolean] = [false, false];
  private readonly drawing: [boolean, boolean] = [false, false];
  private readonly untilBreath: [number, number] = [0, 0];

  constructor(private readonly chance: () => number) {}

  /** What there is to hear of the last `seconds`. `tired` is how tired each of them is, from 0 to 1. */
  hear(match: Heard, seconds: number, tired: Pair<number>): Cue[] {
    if (match !== this.match) [this.match, this.waiting] = [match, []];
    const lips = (corner: Corner) => match.men[corner].whereIs('lips');
    for (const news of this.listener.hear(match)) {
      if (news.what === 'round-over') this.over = news;
      this.waiting.push(...cuesOf(news, lips, this.chance));
    }
    if (this.loserLies(match) && this.over) this.waiting.push(...callsOf(this.over, lips));
    for (const corner of CORNERS) {
      if (this.startsToSmoke(corner, match)) this.waiting.push(...lightsUp(corner, lips(corner)));
      if (this.startsToDraw(corner, match)) this.waiting.push(drawsOnce(corner, lips(corner)));
      if (this.breathes(corner, match, seconds, tired[corner])) this.waiting.push(breathOf(corner, lips(corner), tired[corner]));
    }
    return this.takeDue(seconds);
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

  /** He also takes a draw once a round is his, without ado. The one in his trick is already heard. */
  private startsToDraw(corner: Corner, { men }: Heard): boolean {
    const was = this.drawing[corner];
    this.drawing[corner] = men[corner].drawsIn > 0;
    return this.drawing[corner] && !was && !this.smoking[corner];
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
