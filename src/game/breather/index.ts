import type { Figure } from '../../character';
import type { Spot } from '../../character/motion/stroll';
import { CORNERS, across, type Corner, type Pair } from '../../fight/presence';
import type { Breather } from '../../match/breather';
import type { Happening } from '../../match/happenings';
import { BREATHER } from '../../match/rules';
import { Witness } from '../../match/witness';
import type { Lit } from '../../stage/lights';
import type { Shot } from '../shot';
import { goesAndComesBack, waits, type Act } from './acting';
import { shotOf } from './shot';

/** Where the right one of the two pillars of the monument behind them is walked up to, in front of its lowest step, in metres. */
const PILLAR = { along: 2.45, near: -8.55 };

/** One breather, as it is shown. */
interface Showing {
  acts: Pair<Act>;
  shot: (time: number) => Shot;
  lit: Lit;
  /** Seconds into it. */
  time: number;
  witnesses: Pair<Witness>;
}

/**
 * The secret, as it is seen: one man asks the other for a moment, goes over to the pillar behind them and comes back, while that one waits.
 * It only shows. The fight has stopped, both men are where they were in it, and that is where they are again once this is over.
 */
export class BreatherScene {
  /** What the men do in it that can be heard, for whoever listens. */
  readonly happenings: Happening[] = [];
  private showing: Showing | null = null;

  constructor(readonly men: Pair<Figure>) {}

  /** What the camera sees and what the light is on, or nothing while the fight is on. */
  get now(): { shot: Shot; lit: Lit } | null {
    return this.showing && { shot: this.showing.shot(this.showing.time), lit: this.showing.lit };
  }

  /** Shows a breather as it is now, filmed from the `side` where it starts and ends. Returns whether the picture has just jumped, with a man somewhere else than he was. */
  follow(breather: Breather | null, side: () => Shot): boolean {
    if (!breather || breather.isBack) return this.end();
    this.showing ??= this.begin(breather.by, side());
    const { acts, witnesses, time: before } = this.showing;
    const { time } = breather;
    this.showing.time = time;
    for (const corner of CORNERS) this.men[corner].act(acts[corner](time));
    for (const witness of witnesses) for (const news of witness.watch(time - before)) this.happenings.push({ time, ...news });
    return false;
  }

  /** Both are back in the fight at once. Returns whether that is a jump: it is none if it was all but over. */
  end(): boolean {
    if (!this.showing) return false;
    const { time } = this.showing;
    this.showing = null;
    for (const man of this.men) man.act(null);
    return time < BREATHER.lasts - NEARLY_OVER;
  }

  private begin(by: Corner, side: Shot): Showing {
    const [goes, stays] = [this.men[by].asActor, this.men[across(by)].asActor];
    const [going, waiting] = [goesAndComesBack(goes, { ...PILLAR, heading: Math.sign(goes.at.heading) * Math.PI }), waits(stays)];
    return {
      acts: by === 0 ? [going, waiting] : [waiting, going], shot: shotOf(side, { stays: stays.at, goes: goes.at, pillar: PILLAR }), lit: litAll(stays.at), time: 0,
      witnesses: [new Witness(CORNERS[0], this.men[0], { charge: null }), new Witness(CORNERS[1], this.men[1], { charge: null })],
    };
  }
}

/** With no more than this left of it, in seconds, he is as he was to anybody who looks. */
const NEARLY_OVER = 0.11;

/** The light is on all the way from the man who waits to the pillar at once, with some to spare round either, in metres. */
const litAll = ({ along, near }: Spot): Lit => ({
  along: (along + PILLAR.along) / 2, near: (near + PILLAR.near) / 2, reach: Math.hypot(along - PILLAR.along, near - PILLAR.near) / 2 + 2,
});
