import type { Figure } from '../../character';
import type { Spot } from '../../character/motion/stroll';
import { CORNERS, across, type Corner, type Pair } from '../../fight/presence';
import type { Breather } from '../../match/breather';
import type { AtThePillar, Happening } from '../../match/happenings';
import { BREATHER } from '../../match/rules';
import { Witness } from '../../match/witness';
import type { Lit } from '../../stage/lights';
import type { Shot } from '../shot';
import { PILLAR } from '../../stage/kostnitsa/pillar';
import { HEARD, goesAndComesBack, waits, wetBy, type Act } from './acting';
import { shotOf } from './shot';
import { SPELLING } from './spelling';

/** Where he stands at the pillar behind them, in metres: right up to it, and to one side, so that some of it is to be seen past him. */
export const THERE = { along: 2.6, near: PILLAR.face(2.6) + 0.45 };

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
  /** What there is of it that can be heard, for whoever listens. */
  readonly happenings: Happening[] = [];
  /** How wet the pillar is by now, from 0 to 1. It stays so for the rest of the match. */
  wet = 0;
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
    this.wet = Math.max(this.wet, wetBy(time));
    for (const corner of CORNERS) this.men[corner].act(acts[corner](time));
    for (const witness of witnesses) for (const news of witness.watch(time - before)) this.happenings.push({ time, ...news });
    this.hearAtThePillar(breather.by, before, time);
    for (const { says, lands } of SPELLING) if (before < lands && lands <= time) this.happenings.push({ time, what: 'spelled', says });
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

  /** A new match finds nobody away, and the pillar dry. */
  startOver(): void {
    this.end();
    this.wet = 0;
  }

  /** What can be heard of him at the pillar between two moments of it. */
  private hearAtThePillar(by: Corner, before: number, time: number): void {
    for (const does of AT_THE_PILLAR) {
      if (before < HEARD[does] && HEARD[does] <= time) this.happenings.push({ time, what: 'at-the-pillar', by, does, at: this.men[by].whereIs(FROM[does]) });
    }
  }

  private begin(by: Corner, side: Shot): Showing {
    const [goes, stays] = [this.men[by].asActor, this.men[across(by)].asActor];
    const [going, waiting] = [goesAndComesBack(goes, { ...THERE, heading: Math.sign(goes.at.heading) * Math.PI }), waits(stays)];
    return {
      acts: by === 0 ? [going, waiting] : [waiting, going], shot: shotOf(side, { stays: stays.at, goes: goes.at, pillar: THERE }), lit: litAll(stays.at), time: 0,
      witnesses: [new Witness(CORNERS[0], this.men[0], { charge: null }), new Witness(CORNERS[1], this.men[1], { charge: null })],
    };
  }
}

/** Where on him each of these is heard. */
const FROM = { begins: 'hips', sighs: 'lips', ends: 'hips', zips: 'hips' } as const satisfies Record<AtThePillar, string>;
const AT_THE_PILLAR = Object.keys(FROM) as AtThePillar[];

/** With no more than this left of it, in seconds, he is as he was to anybody who looks. */
const NEARLY_OVER = 0.11;

/** The light is on all the way from the man who waits to the pillar at once, with some to spare round either, in metres. */
const litAll = ({ along, near }: Spot): Lit => ({
  along: (along + THERE.along) / 2, near: (near + THERE.near) / 2, reach: Math.hypot(along - THERE.along, near - THERE.near) / 2 + 2,
});
