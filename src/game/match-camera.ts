import { PerspectiveCamera, Vector3 } from 'three';
import { across, type Pair } from '../fight/presence';
import type { Filming } from '../stage/cameras';
import { Listener, type Happening } from '../match/happenings';
import type { MatchView } from '../match/match';
import type { Focus } from '../stage/lens';
import { eased, sharpIn, towards, type Shot } from './shot';

/** Someone it films. */
interface Filmed {
  readonly place: number;
  readonly rise: number;
  /** Where he will come down, while he is in the air over the other man. */
  readonly landsAt: number | null;
  /** The end of him that is furthest from the other man, as when he lies on his back. */
  readonly farEnd: number;
}

/** How far along the stage a picture from the side is taken, and from how far off, in metres. */
interface Framing {
  middle: number;
  distance: number;
}

/** For a place that says nothing of its own. */
const USUAL: Shot = { from: new Vector3(0, 0.95, 5.6), at: new Vector3(0, 1.15, 0), lens: 32, aperture: 0 };

/** How near it goes and how far off, in metres, and how much it leaves free beside whoever is at the edge of the picture. */
const REACH = { least: 4.7, most: 6.9, beside: 0.95 };
/** How long it takes to close most of the way to where it wants to be, in seconds. It pulls back quicker than it goes in. */
const LAGS = { along: 0.16, back: 0.15, closer: 0.7 };
/** What has to fit from top to bottom: a man's height, the floor below him, and how high he is about to be when he sets off over the other man, in metres. */
const FITS = { man: 1.95, floor: 0.36, over: 1.5 };

/** How a blow kicks it: how far for how hard, in radians, how much of that when it is guarded, how fast it swings, and how quickly it is over, in seconds. */
const KICK = { by: { light: 0.0014, heavy: 0.0062, last: 0.0095 }, guarded: 0.4, swings: 34, dies: 0.11 };
/** What a man's back on the paving does to it, for each metre a second he comes down with, and at most. */
const THUD = { perSpeed: 0.0011, most: 0.0042 };

/** How it goes in on the last blow: how near, in metres, and for how long, in seconds. Then it makes room for him to fall. */
const GOES_IN = { to: 3.3, takes: 0.45, height: 0.6 };
const FALLS = { from: 0.85, takes: 0.65, beside: 0.45 };
/** The winner on his own, with room on the side he looks to: how near, how far round to his front, in radians, since when, and how long it takes to get there. */
const WINNER = { distance: 3, round: 0.42, height: 1.36, aside: 0.8, from: 2.15, takes: 1.3, aperture: 0.026 };

/** How long it takes to get from wherever it was to where the fight is filmed from, in seconds. */
const ARRIVES = 1.5;
/** Round two who stand still in the middle of a fight: how far, in radians, how near, how low and with how open a lens, how far to the right of the picture they are, in metres, how long it takes to get there, how long back, and how it drifts on from there. */
const LINGERS = { round: 0.62, near: 0.78, height: 0.85, aperture: 0.03, aside: 0.8, takes: 3.2, back: 0.4, drifts: 0.16, every: 19 };

/** Films a match from the side like a broadcast does: it keeps both in the picture, near when they are near, and takes its time. */
export class MatchCamera {
  readonly camera: PerspectiveCamera;
  private readonly base: Shot;
  private framed: Framing = { middle: 0, distance: 5.6 };
  /** Radians it is kicked by, and since when. */
  private kick = { by: 0, time: 0 };
  private readonly listener = new Listener();
  private shown: Shot;
  /** How it filmed the fight when it last did. */
  private ofFight: Shot;
  /** Where it was told to leave. */
  private left: Shot;

  constructor(filming?: Filming) {
    const side = filming?.views.side;
    this.base = side ? { from: side.from, at: side.at, lens: side.lens ?? USUAL.lens, aperture: 0 } : USUAL;
    this.shown = this.ofFight = this.left = this.base;
    this.camera = new PerspectiveCamera(this.base.lens, 1, 0.05, 1200);
  }

  /** How its lens is set. */
  get focus(): Focus {
    return { distance: this.camera.position.distanceTo(sharpIn(this.shown)), aperture: this.shown.aperture };
  }

  resize(width: number, height: number): void {
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }

  /** Cuts to where it wants to be. */
  settle(men: Pair<Filmed>): void {
    this.framed = this.framing(men);
    this.kick.by = 0;
    this.ofFight = this.sideShot(this.framed);
    this.put(this.ofFight);
  }

  /** Follows the fight for `seconds` of the clock on the wall. */
  follow(men: Pair<Filmed>, match: MatchView, seconds: number): void {
    const wanted = this.framing(men);
    const glide = (from: number, to: number, lag: number) => to + (from - to) * Math.exp(-seconds / lag);
    const { middle, distance } = this.framed;
    this.framed = { middle: glide(middle, wanted.middle, LAGS.along), distance: glide(distance, wanted.distance, wanted.distance > distance ? LAGS.back : LAGS.closer) };
    this.feel(match, seconds);
    this.ofFight = this.ending(men, match);
    this.put(this.ofFight);
  }

  /** Films something else than a fight. */
  film(shot: Shot): void {
    this.kick.by = 0;
    this.put(shot);
  }

  /** From where it is now it sets off for the fight. */
  leave(): void {
    this.left = this.shown;
  }

  /** `time` seconds after it left for two men who are about to fight. Returns whether it is there. */
  arrive(men: Pair<Filmed>, time: number): boolean {
    this.framed = this.framing(men);
    this.put(towards(this.left, this.sideShot(this.framed), eased(time, ARRIVES)));
    return time >= ARRIVES;
  }

  /** Goes round the two while neither moves, for `time` seconds by now. */
  linger(time: number): void {
    this.put(towards(this.ofFight, this.roundBoth(time), eased(time, LINGERS.takes)));
  }

  /** `time` seconds after it left them for the fight again. Returns whether it is back. */
  comeBack(time: number): boolean {
    this.put(towards(this.left, this.ofFight, eased(time, LINGERS.back)));
    return time >= LINGERS.back;
  }

  /** Where along the stage it has both of them in the picture, whole, and from how far off. */
  private framing([one, other]: Pair<Filmed>, { least: nearest, beside }: Pick<typeof REACH, 'least' | 'beside'> = REACH): Framing {
    const [least, most] = [Math.min(one.farEnd, other.farEnd, one.place, other.place), Math.max(one.farEnd, other.farEnd, one.place, other.place)];
    const highest = Math.max(0, ...[one, other].map(({ rise, landsAt }) => (landsAt === null ? rise : FITS.over)));
    const wide = ((most - least) / 2 + beside) / (this.halfHeight * this.camera.aspect);
    const high = (FITS.man + FITS.floor + highest) / (2 * this.halfHeight);
    return { middle: (least + most) / 2, distance: Math.min(REACH.most, Math.max(nearest, wide, high)) };
  }

  /** How much it takes in up from the middle of the picture, a metre away. */
  private get halfHeight(): number {
    return Math.tan((this.base.lens * Math.PI) / 360);
  }

  /** From the side, from as low as the place wants it, along the stage with the two and as far off as they need. However far that is, there is as much floor below them. */
  private sideShot({ middle, distance }: Framing): Shot {
    const { from, at, lens } = this.base;
    const height = distance * this.halfHeight - FITS.floor;
    return { from: new Vector3(from.x + middle, from.y, distance), at: new Vector3(at.x + middle, height, 0), lens, aperture: 0 };
  }

  private roundBoth(time: number): Shot {
    const { middle, distance } = this.framed;
    const round = LINGERS.round + LINGERS.drifts * Math.sin((2 * Math.PI * time) / LINGERS.every);
    const beside = new Vector3(-Math.cos(round), 0, Math.sin(round)).multiplyScalar(LINGERS.aside);
    const at = new Vector3(middle, 1.15, 0).add(beside);
    const from = new Vector3(middle + Math.sin(round) * distance * LINGERS.near, LINGERS.height, Math.cos(round) * distance * LINGERS.near).add(beside);
    return { from, at, sharpAt: new Vector3(middle, 1.15, 0), lens: this.base.lens, aperture: LINGERS.aperture };
  }

  /** Goes in as the last blow lands, back to have all of him as he falls, and then round to whoever has won. */
  private ending(men: Pair<Filmed>, { phase, blows }: MatchView): Shot {
    const side = this.sideShot(this.framed);
    if (phase.name !== 'over' && phase.name !== 'finished') return side;
    const shot = phase.name === 'over' && phase.how === 'knockout' ? this.knockout(men, side, blows.at(-1)!.at[0], phase.time) : side;
    if (phase.winner === null) return shot;
    const share = phase.name === 'finished' ? 1 : eased(phase.time - WINNER.from, WINNER.takes);
    return towards(shot, this.ofWinner(men[phase.winner], men[across(phase.winner)]), share);
  }

  private knockout(men: Pair<Filmed>, side: Shot, where: number, time: number): Shot {
    const height = GOES_IN.to * this.halfHeight + 0.35;
    const near: Shot = { from: new Vector3(where + 0.3, GOES_IN.height, GOES_IN.to), at: new Vector3(where, height, 0), lens: side.lens, aperture: 0 };
    const whole = this.sideShot(this.framing(men, { least: GOES_IN.to, beside: FALLS.beside }));
    whole.from.y = GOES_IN.height;
    return towards(towards(side, near, eased(time, GOES_IN.takes)), whole, eased(time - FALLS.from, FALLS.takes));
  }

  /** From the side he looks to, which is where the other man is. */
  private ofWinner(winner: Filmed, other: Filmed): Shot {
    const way = Math.sign(other.place - winner.place) || 1;
    const at = new Vector3(winner.place + way * WINNER.aside, WINNER.height, 0);
    const from = at.clone().add(new Vector3(Math.sin(WINNER.round * way), -0.08, Math.cos(WINNER.round)).multiplyScalar(WINNER.distance));
    return { at, from, lens: this.base.lens, aperture: WINNER.aperture, sharpAt: new Vector3(winner.place, 1.6, 0) };
  }

  /** Whatever is hard enough kicks it, unless something harder still does. */
  private feel(match: MatchView, seconds: number): void {
    this.kick.time += seconds;
    for (const news of this.listener.hear(match)) {
      const by = kickOf(news);
      if (by > this.kick.by * Math.exp(-this.kick.time / KICK.dies)) this.kick = { by, time: 0 };
    }
  }

  private put(shot: Shot): void {
    const { from, at, lens } = shot;
    this.shown = shot;
    this.camera.fov = lens;
    this.camera.updateProjectionMatrix();
    this.camera.position.copy(from);
    this.camera.lookAt(at);
    const { by, time } = this.kick;
    const swing = by * Math.exp(-time / KICK.dies);
    this.camera.rotateX(swing * Math.cos(time * KICK.swings));
    this.camera.rotateZ(swing * 0.6 * Math.sin(time * KICK.swings * 0.8));
  }
}

function kickOf(news: Happening): number {
  switch (news.what) {
    case 'landed': return KICK.by[news.force];
    case 'guarded': return KICK.by[news.force] * KICK.guarded;
    case 'knocked-out': return KICK.by.last;
    case 'hit-the-floor': return news.zone === 'chest' || news.zone === 'belly' ? Math.min(THUD.most, THUD.perSpeed * news.speed) : 0;
    default: return 0;
  }
}
