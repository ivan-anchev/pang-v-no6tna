import { PerspectiveCamera, Vector3 } from 'three';
import type { Bounds } from '../character';
import { TOWARDS } from '../character/facing';
import { across, type Corner, type Pair } from '../fight/presence';
import { lerp } from '../geometry/sdf';
import type { Filming } from '../stage/cameras';
import { LaidOut } from '../match/laid-out';
import type { MatchView } from '../match/match';
import { KNOCKED_OUT } from '../match/rules';
import type { Focus } from '../stage/lens';
import { besideWinner } from './beside-winner';
import { entranceShot } from './entrance-shot';
import { Glide } from './glide';
import { Recoil } from './recoil';
import { eased, sharpIn, towards, type Shot } from './shot';

/** Someone it films. */
interface Filmed {
  readonly place: number;
  readonly rise: number;
  /** How far up the jump he is in takes him, in metres, from when he sets off until he lands: 0 on the floor. */
  readonly risesTo: number;
  /** The end of him that is furthest from the other man, as when he lies on his back. */
  readonly farEnd: number;
  /** All of him. */
  readonly bounds: Bounds;
}

/** How far along the stage a picture from the side is taken, and from how far off, in metres. */
interface Framing {
  middle: number;
  distance: number;
  /** How much higher than usual it is taken from, and looks. */
  lift: number;
  /** How far up either of them is, or is about to be. */
  highest: number;
}

/** For a place that says nothing of its own. */
const USUAL: Shot = { from: new Vector3(0, 0.95, 5.6), at: new Vector3(0, 1.15, 0), lens: 32, aperture: 0 };

/** How near it goes and how far off, in metres, and how much it leaves free beside whoever is at the edge of the picture. */
const REACH = { least: 4.7, most: 6.9, beside: 0.95 };
/** How long it takes to close most of the way to where it wants to be, in seconds. It pulls back quicker than it goes in, and goes up with a jump quicker than it comes down after it, so that it doesn't bob with one jump after another. */
const LAGS = { along: 0.16, back: 0.18, closer: 0.7, up: 0.18, down: 0.45 };
/** What has to fit from top to bottom: a man's height with his hair and the floor below him, in metres, up to the lower edge of the health bars, which is so far up from the middle of the picture, as a share of half its height. */
const FITS = { man: 1.87, floor: 0.36, bars: 0.86 };
/** How much of that floor it gives up at most as it goes up with a jump, in metres, before it has to go further off as well. */
const LIFTS = 0.2;

/**
 * It leans in on the last blow while time goes slow: how near, from how high and at what height, in metres, how much of the way over to
 * where it landed, across and up, how long that takes, and when it sets off back, in seconds. It is there again as time picks up.
 */
const LEANS_IN = { distance: 2.9, from: 1, at: 1.24, over: { across: 0.6, up: 0.3 }, takes: 0.32, until: KNOCKED_OUT.lasts - 0.33 };
/**
 * How it films the other man's fall: from how high, and how long it takes to get there, in seconds. It is as near as it can be with all of both men in
 * the picture, `beside` and `above` them so much to spare, in metres, and `nearer` for what of them is nearer to it than the middle of the stage.
 */
const FALLS = { height: 0.5, takes: 0.35, beside: 0.3, above: 0.14, nearer: 0.35, least: 3.8 };
/** How long it takes to give them more room, and to close in on what they leave, in seconds. */
const ROOM = { more: 0.035, less: 0.5 };
/** The winner on his own from the middle of his thighs up, with room beside him, less of it behind him than before him, where his hands are: how near, how far round to his front, in radians, and how open its lens is then. It is `further` off at first, in metres, and `takes` so many seconds to come up to him. */
const WINNER = { distance: 2.25, further: 0.3, takes: 2.4, round: 0.42, from: 1.5, at: 1.3, aside: { before: 0.77, behind: 0.45 }, aperture: 0.026 };
/** How long after a round has ended on the clock it cuts to him, and how long after the other man has hit the floor, in seconds. */
export const CUTS_TO_HIM = { time: 1.7, lies: 0.95 };
/** When the clock has run out it steps back so far, in metres, to leave room above their heads for what is called out, and takes so long, in seconds. */
const TIME_IS_UP = { distance: 6.4, takes: 0.5 };

/** Round two who stand still in the middle of a fight: how far, in radians, how near, how low, what height it looks at and with how open a lens, how far to the right of the picture they are, in metres, how long it takes to get there, how long back, and how it drifts on from there. */
const LINGERS = { round: 0.62, near: 0.78, height: 0.85, at: 1.02, aperture: 0.03, aside: 0.8, takes: 3.2, back: 0.4, drifts: 0.16, every: 19 };

/** Films a match from the side like a broadcast does: it keeps both in the picture, near when they are near, and takes its time. */
export class MatchCamera {
  readonly camera: PerspectiveCamera;
  private readonly base: Shot;
  private framed: Framing = { middle: 0, distance: 5.6, lift: 0, highest: 0 };
  private readonly distance = new Glide({ up: LAGS.back, down: LAGS.closer });
  private readonly lift = new Glide({ up: LAGS.up, down: LAGS.down });
  private readonly recoil = new Recoil();
  /** What both men take up of the picture once a round is over, as it follows it. */
  private both: Bounds | null = null;
  private readonly laidOut = new LaidOut();
  private shown: Shot;
  /** How it filmed the fight when it last did. */
  private ofFight: Shot;
  /** Where it was told to leave. */
  private left: Shot;

  /** A `calm` one is neither shoved nor leans in, for whoever wants less motion. */
  constructor(filming?: Filming, private readonly calm = false) {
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
    this.distance.jumpTo(this.framed.distance);
    this.lift.jumpTo(this.framed.lift);
    this.recoil.stop();
    this.both = null;
    this.ofFight = this.sideShot(this.framed);
    this.put(this.ofFight);
  }

  /** Follows the fight for `seconds` of the clock on the wall. */
  follow(men: Pair<Filmed>, match: MatchView, seconds: number): void {
    const wanted = this.framing(men);
    this.distance.follow(wanted.distance, seconds);
    this.lift.follow(wanted.lift, seconds);
    const middle = wanted.middle + (this.framed.middle - wanted.middle) * Math.exp(-seconds / LAGS.along);
    this.framed = { middle, distance: this.distance.at, lift: this.lift.at, highest: wanted.highest };
    if (!this.calm) this.recoil.feel(match, seconds);
    this.both = match.phase.name === 'over' ? this.makingRoom(aroundBoth(men), seconds) : null;
    this.ofFight = this.shotOf(men, match);
    this.put(this.ofFight);
  }

  /** Films something else than a fight. */
  film(shot: Shot): void {
    this.recoil.stop();
    this.put(shot);
  }

  /** From where it is now it sets off back to the fight. */
  leave(): void {
    this.left = this.shown;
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
    const highest = Math.max(0, ...[one, other].flatMap(({ rise, risesTo }) => [rise, risesTo]));
    const wide = ((most - least) / 2 + REACH.beside) / (this.halfHeight * this.camera.aspect);
    const upToBars = (1 + FITS.bars) * this.halfHeight;
    const needs = FITS.man + FITS.floor + highest;
    const lift = Math.min(LIFTS, Math.max(0, needs - Math.max(REACH.least, wide) * upToBars));
    return { middle: (least + most) / 2, distance: Math.min(REACH.most, Math.max(REACH.least, wide, (needs - lift) / upToBars)), lift, highest };
  }

  /** How much it takes in up from the middle of the picture, a metre away. */
  private get halfHeight(): number {
    return Math.tan((this.base.lens * Math.PI) / 360);
  }

  /** From the side, from as low as the place wants it, along the stage with the two and as far off as they need. However far that is, there is as much floor below them, but for what it is lifted. */
  private sideShot({ middle, distance, lift = 0 }: Pick<Framing, 'middle' | 'distance'> & Partial<Framing>): Shot {
    const { from, at, lens } = this.base;
    const height = distance * this.halfHeight - FITS.floor + lift;
    return { from: new Vector3(from.x + middle, from.y + lift, distance), at: new Vector3(at.x + middle, height, 0), lens, aperture: 0 };
  }

  /** From in front of them on one side, further off and looking up when one of them is in the air. */
  private roundBoth(time: number): Shot {
    const { middle, distance, lift, highest } = this.framed;
    const away = distance * LINGERS.near + (highest + lift) / (2 * this.halfHeight);
    const round = LINGERS.round + LINGERS.drifts * Math.sin((2 * Math.PI * time) / LINGERS.every);
    const beside = new Vector3(-Math.cos(round), 0, Math.sin(round)).multiplyScalar(LINGERS.aside);
    const at = new Vector3(middle, LINGERS.at + highest / 2, 0).add(beside);
    const from = new Vector3(middle + Math.sin(round) * away, LINGERS.height, Math.cos(round) * away).add(beside);
    return { from, at, sharpAt: new Vector3(middle, 1.15, 0), lens: this.base.lens, aperture: LINGERS.aperture };
  }

  private shotOf(men: Pair<Filmed>, match: MatchView): Shot {
    const { phase } = match;
    return phase.name === 'entering' ? entranceShot(men[phase.who].place, phase.who, this.calm ? Infinity : phase.time) : this.ending(men, match);
  }

  /**
   * Leans in on the last blow for as long as time goes slow, has all of both men in the picture as one falls, and then cuts to whoever has won.
   * Going over to him instead, the edge of the picture would pass through the other man.
   */
  private ending(men: Pair<Filmed>, match: MatchView): Shot {
    const { phase } = match;
    const side = this.sideShot({ ...this.framed, distance: this.framed.distance * (1 - this.recoil.nearer) });
    if (phase.name === 'finished') return this.ofWinner(men, match, phase.winner, WINNER.takes);
    if (phase.name !== 'over' || !this.both) return side;
    const cutsToHim = phase.how === 'knockout' ? this.laidOut.in(match) + CUTS_TO_HIM.lies : CUTS_TO_HIM.time;
    if (phase.winner !== null && phase.time >= cutsToHim) return this.ofWinner(men, match, phase.winner, phase.time - cutsToHim);
    return phase.how === 'knockout'
      ? towards(this.leaningIn(side, match, phase.time), this.ofBoth(this.both), eased(phase.time - LEANS_IN.until, FALLS.takes))
      : towards(side, this.sideShot({ ...this.framed, distance: Math.max(TIME_IS_UP.distance, this.framed.distance) }), eased(phase.time, TIME_IS_UP.takes));
  }

  /** On its way in to where the last blow landed, `time` seconds after it did. */
  private leaningIn(side: Shot, { blows }: MatchView, time: number): Shot {
    const last = blows.at(-1);
    if (this.calm || !last) return side;
    const { distance, from, over } = LEANS_IN;
    const middle = lerp(this.framed.middle, last.at[0], over.across);
    const near = { from: new Vector3(middle, from, distance), at: new Vector3(middle, lerp(LEANS_IN.at, last.at[1], over.up), 0), lens: side.lens, aperture: 0 };
    return towards(side, near, eased(time, LEANS_IN.takes));
  }

  /** From low down and as near as it gets with all of them in it. */
  private ofBoth({ left, right, top }: Bounds): Shot {
    const wide = ((right - left) / 2 + FALLS.beside) / (this.halfHeight * this.camera.aspect);
    const high = (top + FALLS.above + FITS.floor) / (2 * this.halfHeight);
    const shot = this.sideShot({ middle: (left + right) / 2, distance: Math.max(FALLS.least, Math.max(wide, high) + FALLS.nearer) });
    shot.from.y = FALLS.height;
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

  private put(shot: Shot): void {
    const { from, at, lens } = shot;
    this.shown = shot;
    this.camera.fov = lens;
    this.camera.updateProjectionMatrix();
    this.camera.position.copy(from);
    this.camera.lookAt(at);
    this.recoil.push(this.camera);
  }
}

const aroundBoth = ([{ bounds: one }, { bounds: other }]: Pair<Filmed>): Bounds => (
  { left: Math.min(one.left, other.left), right: Math.max(one.right, other.right), top: Math.max(one.top, other.top) }
);
