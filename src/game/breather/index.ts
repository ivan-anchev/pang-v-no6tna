import type { Figure } from '../../character';
import { CORNERS, across, type Corner, type Pair } from '../../fight/presence';
import type { Breather } from '../../match/breather';
import type { Happening } from '../../match/happenings';
import { Witness } from '../../match/witness';
import type { Shot } from '../shot';
import { takesOf, type Take } from './takes';

/** One breather, as it is shown. */
interface Showing {
  by: Corner;
  takes: readonly Take[];
  take: Take;
  /** Seconds into all of it. */
  time: number;
  witnesses: Pair<Witness>;
}

/**
 * The secret, as it is seen: one man asks the other for a moment, walks off to the pillar behind them and comes back, while that one waits.
 * It only shows. The fight has stopped, both men are where they were in it, and that is where they are again once this is over.
 */
export class BreatherFilm {
  /** What the men do in it that can be heard, for whoever listens. */
  readonly happenings: Happening[] = [];
  private showing: Showing | null = null;

  constructor(readonly men: Pair<Figure>) {}

  /** What the camera sees and what the light is on, or nothing while the fight is on. */
  get now(): { shot: Shot; lit: Take['lit'] } | null {
    if (!this.showing) return null;
    const { take, takes, time } = this.showing;
    return { shot: take.shot(time - startOf(take, takes)), lit: take.lit };
  }

  /** Shows a breather as it is now, filmed from the `side` where it starts and ends. Returns whether the picture has just jumped, with a man somewhere else than he was. */
  follow(breather: Breather | null, side: () => Shot): boolean {
    if (!breather || breather.isBack) return this.end();
    const { by, time } = breather;
    this.showing ??= this.begin(by, side());
    const { takes, take: was, time: before, witnesses } = this.showing;
    const take = takes.findLast((each) => time >= startOf(each, takes))!;
    Object.assign(this.showing, { take, time });
    const into = time - startOf(take, takes);
    this.men[by].act(take.goes(into));
    this.men[across(by)].act(take.stays(into));
    for (const witness of witnesses) for (const news of witness.watch(time - before)) this.happenings.push({ time, ...news });
    return take !== was;
  }

  /** Both are back in the fight at once. Returns whether that is a jump: it is none if he has walked all the way back. */
  end(): boolean {
    if (!this.showing) return false;
    const { takes, take, time } = this.showing;
    this.showing = null;
    for (const man of this.men) man.act(null);
    return take !== takes.at(-1) || time < startOf(take, takes) + take.lasts - NEARLY_OVER;
  }

  private begin(by: Corner, side: Shot): Showing {
    const takes = takesOf({ goes: this.men[by].asActor, stays: this.men[across(by)].asActor }, side);
    return { by, takes, take: takes[0]!, time: 0, witnesses: [new Witness(CORNERS[0], this.men[0], { charge: null }), new Witness(CORNERS[1], this.men[1], { charge: null })] };
  }
}

/** With no more than this left of it, in seconds, he is as he was to anybody who looks. */
const NEARLY_OVER = 0.11;

/** When a take starts, in seconds into all of it. */
const startOf = (take: Take, takes: readonly Take[]): number => takes.slice(0, takes.indexOf(take)).reduce((sum, { lasts }) => sum + lasts, 0);
