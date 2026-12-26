import { PerspectiveCamera, Vector3 } from 'three';
import type { Bounds } from '../character';
import { TOWARDS } from '../character/facing';
import { across, type Corner, type Pair } from '../fight/presence';
import type { Filming } from '../stage/cameras';
import { Listener, type Happening } from '../match/happenings';
import { LaidOut } from '../match/laid-out';
import type { MatchView } from '../match/match';
import type { Focus } from '../stage/lens';
import { besideWinner } from './beside-winner';
import { eased, sharpIn, towards, type Shot } from './shot';

/** Someone it films. */
interface Filmed {
  readonly place: number;
  readonly rise: number;
  /** Where he will come down, while he is in the air over the other man. */
  readonly landsAt: number | null;
  /** The end of him that is furthest from the other man, as when he lies on his back. */
  readonly farEnd: number;
  /** All of him. */
  readonly bounds: Bounds;
}

/** How far along the stage a picture from the side is taken, and from how far off, in metres. */
interface Framing {
  middle: number;
  distance: number;
  /** How far up either of them is, or is about to be. */
  highest: number;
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
const KICK = { by: { light: 0.0014, medium: 0.004, heavy: 0.0062, last: 0.0095 }, guarded: 0.4, swings: 34, dies: 0.11 };
/** What a man's back on the paving does to it, for each metre a second he comes down with, and at most. */
const THUD = { perSpeed: 0.0011, most: 0.0042 };

/**
 * How it goes in on the last blow: from how high, and for how long, in seconds. It goes as near as it can with all of both men in the
 * picture, `beside` and `above` them so much to spare, in metres, and `nearer` for what of them is nearer to it than the middle of the stage.
 */
const GOES_IN = { height: 0.5, takes: 0.5, beside: 0.3, above: 0.14, nearer: 0.35, least: 3.8 };
/** How long it takes to give them more room, and to close in on what they leave, in seconds. */
const ROOM = { more: 0.035, less: 0.5 };
/** The winner on his own from the middle of his thighs up, with room beside him, less of it behind him than before him, where his hands are: how near, how far round to his front, in radians, and how open its lens is then. It is `further` off at first, in metres, and `takes` so many seconds to come up to him. */
const WINNER = { distance: 2.25, further: 0.3, takes: 2.4, round: 0.42, from: 1.5, at: 1.3, aside: { before: 0.77, behind: 0.45 }, aperture: 0.026 };
/** How long after a round has ended on the clock it cuts to him, and how long after the other man has hit the floor, in seconds. */
export const CUTS_TO_HIM = { time: 1.7, lies: 0.95 };
/** When the clock has run out it steps back so far, in metres, to leave room above their heads for what is called out, and takes so long, in seconds. */
const TIME_IS_UP = { distance: 6.4, takes: 0.5 };

/** How long it takes to get from wherever it was to where the fight is filmed from, in seconds. */
const ARRIVES = 1;
/** Round two who stand still in the middle of a fight: how far, in radians, how near, how low, what height it looks at and with how open a lens, how far to the right of the picture they are, in metres, how long it takes to get there, how long back, and how it drifts on from there. */
const LINGERS = { round: 0.62, near: 0.78, height: 0.85, at: 1.02, aperture: 0.03, aside: 0.8, takes: 3.2, back: 0.4, drifts: 0.16, every: 19 };

/** Films a match from the side like a broadcast does: it keeps both in the picture, near when they are near, and takes its time. */
export class MatchCamera {
  readonly camera: PerspectiveCamera;
  private readonly base: Shot;
  private framed: Framing = { middle: 0, distance: 5.6, highest: 0 };
  /** Radians it is kicked by, and since when. */
  private kick = { by: 0, time: 0 };
  private readonly listener = new Listener();
  /** What both men take up of the picture once a round is over, as it follows it. */
  private both: Bounds | null = null;
  private readonly laidOut = new LaidOut();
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
    this.both = null;
    this.ofFight = this.sideShot(this.framed);
    this.put(this.ofFight);
  }

  /** Follows the fight for `seconds` of the clock on the wall. */
  follow(men: Pair<Filmed>, match: MatchView, seconds: number): void {
    const wanted = this.framing(men);
    const glide = (from: number, to: number, lag: number) => to + (from - to) * Math.exp(-seconds / lag);
    const { middle, distance } = this.framed;
    this.framed = { middle: glide(middle, wanted.middle, LAGS.along), distance: glide(distance, wanted.distance, wanted.distance > distance ? LAGS.back : LAGS.closer), highest: wanted.highest };
    this.feel(match, seconds);
    this.both = match.phase.name === 'over' ? this.makingRoom(aroundBoth(men), seconds) : null;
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
  private framing([one, other]: Pair<Filmed>): Framing {
    const [least, most] = [Math.min(one.farEnd, other.farEnd, one.place, other.place), Math.max(one.farEnd, other.farEnd, one.place, other.place)];
    const highest = Math.max(0, ...[one, other].map(({ rise, landsAt }) => (landsAt === null ? rise : FITS.over)));
    const wide = ((most - least) / 2 + REACH.beside) / (this.halfHeight * this.camera.aspect);
    const high = (FITS.man + FITS.floor + highest) / (2 * this.halfHeight);
    return { middle: (least + most) / 2, distance: Math.min(REACH.most, Math.max(REACH.least, wide, high)), highest };
  }

  /** How much it takes in up from the middle of the picture, a metre away. */
  private get halfHeight(): number {
    return Math.tan((this.base.lens * Math.PI) / 360);
  }

  /** From the side, from as low as the place wants it, along the stage with the two and as far off as they need. However far that is, there is as much floor below them. */
  private sideShot({ middle, distance }: Omit<Framing, 'highest'>): Shot {
    const { from, at, lens } = this.base;
    const height = distance * this.halfHeight - FITS.floor;
    return { from: new Vector3(from.x + middle, from.y, distance), at: new Vector3(at.x + middle, height, 0), lens, aperture: 0 };
  }

  /** From in front of them on one side, further off and looking up when one of them is in the air. */
  private roundBoth(time: number): Shot {
    const { middle, distance, highest } = this.framed;
    const away = distance * LINGERS.near + highest / (2 * this.halfHeight);
    const round = LINGERS.round + LINGERS.drifts * Math.sin((2 * Math.PI * time) / LINGERS.every);
    const beside = new Vector3(-Math.cos(round), 0, Math.sin(round)).multiplyScalar(LINGERS.aside);
    const at = new Vector3(middle, LINGERS.at + highest / 2, 0).add(beside);
    const from = new Vector3(middle + Math.sin(round) * away, LINGERS.height, Math.cos(round) * away).add(beside);
    return { from, at, sharpAt: new Vector3(middle, 1.15, 0), lens: this.base.lens, aperture: LINGERS.aperture };
  }

  /**
   * Goes in as the last blow lands, with all of both men in the picture until one lies there, and then cuts to whoever has won.
   * Going over to him instead, the edge of the picture would pass through the other man.
   */
  private ending(men: Pair<Filmed>, match: MatchView): Shot {
    const { phase } = match;
    const side = this.sideShot(this.framed);
    if (phase.name === 'finished') return this.ofWinner(men, match, phase.winner, WINNER.takes);
    if (phase.name !== 'over' || !this.both) return side;
    const cutsToHim = phase.how === 'knockout' ? this.laidOut.in(match) + CUTS_TO_HIM.lies : CUTS_TO_HIM.time;
    if (phase.winner !== null && phase.time >= cutsToHim) return this.ofWinner(men, match, phase.winner, phase.time - cutsToHim);
    return phase.how === 'knockout'
      ? towards(side, this.ofBoth(this.both), eased(phase.time, GOES_IN.takes))
      : towards(side, this.sideShot({ ...this.framed, distance: Math.max(TIME_IS_UP.distance, this.framed.distance) }), eased(phase.time, TIME_IS_UP.takes));
  }

  /** From low down and as near as it gets with all of them in it. */
  private ofBoth({ left, right, top }: Bounds): Shot {
    const wide = ((right - left) / 2 + GOES_IN.beside) / (this.halfHeight * this.camera.aspect);
    const high = (top + GOES_IN.above + FITS.floor) / (2 * this.halfHeight);
    const shot = this.sideShot({ middle: (left + right) / 2, distance: Math.max(GOES_IN.least, Math.max(wide, high) + GOES_IN.nearer) });
    shot.from.y = GOES_IN.height;
    return shot;
  }

  /** Follows what the two of them take up: at once where they need more, and gently where they leave some. */
  private makingRoom(now: Bounds, seconds: number): Bounds {
    const was = this.both ?? now;
    const follow = (from: number, to: number, more: boolean) => to + (from - to) * Math.exp(-seconds / (more ? ROOM.more : ROOM.less));
    return { left: follow(was.left, now.left, now.left < was.left), right: follow(was.right, now.right, now.right > was.right), top: follow(was.top, now.top, now.top > was.top) };
  }

  /** From in front of him, with room beside him on the side that is free, `time` seconds after it cut to him: a man who still stands before him is out of the picture. */
  private ofWinner(men: Pair<Filmed>, { health }: MatchView, corner: Corner, time: number): Shot {
    const { place } = men[corner];
    const front = Math.sign(men[across(corner)].place - place) || 1;
    const free = TOWARDS[besideWinner({ men, health }, corner)];
    const at = new Vector3(place + free * (free === front ? WINNER.aside.before : WINNER.aside.behind), WINNER.at, 0);
    const distance = WINNER.distance + WINNER.further * (1 - eased(time, WINNER.takes));
    const from = new Vector3(at.x + Math.sin(WINNER.round * front) * distance, WINNER.from, Math.cos(WINNER.round) * distance);
    return { at, from, lens: this.base.lens, aperture: WINNER.aperture, sharpAt: new Vector3(place, 1.6, 0) };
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

const aroundBoth = ([{ bounds: one }, { bounds: other }]: Pair<Filmed>): Bounds => (
  { left: Math.min(one.left, other.left), right: Math.max(one.right, other.right), top: Math.max(one.top, other.top) }
);

function kickOf(news: Happening): number {
  switch (news.what) {
    case 'landed': return KICK.by[news.force];
    case 'guarded': return KICK.by[news.force] * KICK.guarded;
    case 'knocked-out': return KICK.by.last;
    case 'hit-the-floor': return news.zone === 'chest' || news.zone === 'belly' ? Math.min(THUD.most, THUD.perSpeed * news.speed) : 0;
    default: return 0;
  }
}
