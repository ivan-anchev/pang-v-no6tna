import { FEET, type Foot } from '../character/facing';
import { ZONES, type Corner, type Zone } from '../fight/presence';
import type { Charging } from './charge';
import type { Contestant } from './contestant';
import type { News } from './happenings';

/** From how high something counts as off the floor, and from how low as back on it, in metres. In between it is whatever it was. */
interface Counts {
  off: number;
  on: number;
}
const FOOT: Counts = { off: 0.012, on: 0.003 };
/** The rest of him never quite touches it, as his clothes are in between. */
const BODY: Counts = { off: 0.12, on: 0.045 };
/** How hard he has to be blowing or pulling for it to be seen, from 0 to 1. */
const BLOWS = 0.15;
const DRAWS = 0.5;
/** From how fast on a man on the floor slides, in metres a second, how often that is told, in seconds, and what of him does. */
const SCRAPES = { from: 0.8, every: 1 / 30, zones: new Set<Zone>(['chest', 'belly']) };

/** Watches one man from step to step, and says what he does that can be heard or felt. */
export class Witness {
  private readonly feet: Record<Foot, Touchdown> = { front: new Touchdown(FOOT), back: new Touchdown(FOOT) };
  private readonly parts = Object.fromEntries(ZONES.map((zone) => [zone, new Touchdown(BODY)])) as Record<Zone, Touchdown>;
  /** All of him, as he comes down from a jump. */
  private readonly plunge = new Plunge();
  private readonly slides = new Slide();
  private flown: number | null = null;
  private isUp = false;
  private isDown = false;
  private isBlowing = false;
  private isDrawing = false;
  private isReaching = false;

  constructor(private readonly by: Corner, private readonly man: Contestant, private readonly charging: Pick<Charging, 'charge'>) {}

  /** What he has done in the last `seconds`. */
  watch(seconds: number): News[] {
    if (seconds <= 0) return [];
    return [...this.throws(), ...this.reaches(), ...(this.man.isDown ? this.falls(seconds) : this.treads(seconds)), ...this.smokes()];
  }

  private throws(): News[] {
    const { thrown } = this.man;
    if (!thrown?.flies || thrown.id === this.flown) return [];
    this.flown = thrown.id;
    const { force, height, with: limb, special } = thrown;
    return [{ what: 'thrown', by: this.by, at: this.man.presence.strike!.shapes.at(-1)!.to, force, height, with: limb, special, charged: this.charging.charge !== null }];
  }

  private reaches(): News[] {
    const wasReaching = this.isReaching;
    this.isReaching = this.man.doing.legs === 'grab';
    return this.isReaching && !wasReaching ? [{ what: 'reached', by: this.by, at: this.man.whereIs('free-hand') }] : [];
  }

  private treads(seconds: number): News[] {
    const { feet, by, man } = this;
    if (this.isDown) for (const foot of FEET) feet[foot].settle(man.feet[foot]);
    this.isDown = false;
    this.plunge.watch(man.rise, seconds);
    const touched = FEET.flatMap((foot) => {
      const speed = feet[foot].watch(man.feet[foot], seconds);
      return speed === null ? [] : [{ foot, by, at: man.whereIs(foot), speed }];
    });
    if (this.isUp && touched.length > 0) {
      this.isUp = false;
      return [{ what: 'came-down', by, at: man.whereIs('hips'), speed: this.plunge.fastest }];
    }
    const how = man.doing.legs;
    if (!this.isUp && (how === 'jump' || how === 'over' || how === 'leap') && FEET.every((foot) => feet[foot].isOff)) {
      this.isUp = true;
      return [{ what: 'jumped', by, at: man.whereIs('hips'), how }];
    }
    return touched.map((touch): News => ({ what: 'stepped', ...touch }));
  }

  private falls(seconds: number): News[] {
    const lowest = this.lowest();
    if (!this.isDown) {
      for (const { zone, height } of lowest) this.parts[zone].settle(height);
      this.slides.settle(this.man.whereIs('hips')[0]);
    }
    [this.isDown, this.isUp] = [true, false];
    const hits = lowest.flatMap(({ zone, height, at }): News[] => {
      const speed = this.parts[zone].watch(height, seconds);
      return speed === null ? [] : [{ what: 'hit-the-floor', by: this.by, zone, at, speed }];
    });
    return [...hits, ...this.scrapes(lowest, seconds)];
  }

  /** All of him slides that is on the floor, so it takes no more than one place to know how fast. */
  private scrapes(lowest: ReturnType<Witness['lowest']>, seconds: number): News[] {
    const speed = this.slides.watch(this.man.whereIs('hips')[0], seconds);
    if (speed === null) return [];
    return lowest.flatMap(({ zone, at }): News[] => (SCRAPES.zones.has(zone) && !this.parts[zone].isOff ? [{ what: 'scraped', by: this.by, zone, at, speed }] : []));
  }

  /** The lowest point of each part of him. */
  private lowest() {
    const { targets } = this.man.presence;
    return ZONES.map((zone) => {
      const ends = targets.filter((target) => target.zone === zone).flatMap(({ shape: { from, to, fromRadius, toRadius } }) => [{ at: from, height: from[1] - fromRadius }, { at: to, height: to[1] - toRadius }]);
      return { zone, ...ends.reduce((least, end) => (end.height < least.height ? end : least)) };
    });
  }

  /** Whether the smoke of a drag he has seen through starts to leave his lips now, and nobody has knocked it out of him. */
  get finishesADrag(): boolean {
    return !this.isBlowing && this.blowsNow && this.man.doing.hands === 'trick';
  }

  /** A blow can check his breath for a moment. It is still the same one until it has all gone out. */
  private get blowsNow(): boolean {
    return this.man.breathesOut > (this.isBlowing ? 0 : BLOWS);
  }

  private smokes(): News[] {
    const [drew, blew] = [this.isDrawing, this.isBlowing];
    this.isDrawing = this.man.drawsIn > DRAWS;
    this.isBlowing = this.blowsNow;
    const news = (what: 'drew' | 'smoked'): News => ({ what, by: this.by, at: this.man.whereIs('lips') });
    return [...(this.isDrawing && !drew ? [news('drew')] : []), ...(this.isBlowing && !blew ? [news('smoked')] : [])];
  }
}

/** How fast something is on its way down, at its fastest, in metres a second. Whatever goes up again starts anew. */
class Plunge {
  fastest = 0;
  private was = 0;

  settle(height: number): void {
    [this.was, this.fastest] = [height, 0];
  }

  watch(height: number, seconds: number): void {
    const falling = (this.was - height) / seconds;
    this.fastest = falling < 0 ? 0 : Math.max(this.fastest, falling);
    this.was = height;
  }
}

/** How fast someone goes along the floor, asked every so often. */
class Slide {
  private was = 0;
  private since = 0;

  /** He has only just come down there. */
  settle(along: number): void {
    [this.was, this.since] = [along, 0];
  }

  /** Returns how fast he has gone, if it is time to tell and fast enough to. */
  watch(along: number, seconds: number): number | null {
    this.since += seconds;
    if (this.since < SCRAPES.every) return null;
    const speed = Math.abs(along - this.was) / this.since;
    this.settle(along);
    return speed > SCRAPES.from ? speed : null;
  }
}

/** Watches how high something is, and notices when it is back on the floor. */
class Touchdown {
  isOff = false;
  private readonly plunge = new Plunge();

  constructor(private readonly counts: Counts) {}

  settle(height: number): void {
    this.isOff = height > this.counts.off;
    this.plunge.settle(height);
  }

  /** Returns how fast it came down, if it got there just now. */
  watch(height: number, seconds: number): number | null {
    this.plunge.watch(height, seconds);
    const [wasOff, { off, on }] = [this.isOff, this.counts];
    this.isOff = height > (wasOff ? on : off);
    return wasOff && !this.isOff ? this.plunge.fastest : null;
  }
}
