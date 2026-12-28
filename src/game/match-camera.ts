import { PerspectiveCamera, Vector3 } from 'three';
import type { Bounds } from '../character';
import { TOWARDS, type Facing } from '../character/facing';
import type { Corner, Pair } from '../fight/presence';
import { lerp } from '../geometry/sdf';
import type { Filming } from '../stage/cameras';
import { LaidOut } from '../match/laid-out';
import type { MatchView } from '../match/match';
import { KNOCKED_OUT } from '../match/rules';
import type { Focus } from '../stage/lens';
import { entranceShot } from './entrance-shot';
import { freeSide } from './free-side';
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
  /** Whether he has been taken off his feet. */
  readonly isDown: boolean;
  /** How far from him the other man goes as he swings him round and round, in metres: 0 when he doesn't. */
  readonly swings: number;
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

/** How near it goes and how far off, in metres, and how much it leaves free beside whoever is at the edge of the picture. A window so narrow that they wouldn't be whole in it takes it further off than that, for at least so much of it to their sides. */
const REACH = { least: 4.7, most: 6.9, beside: 0.95, atLeastBeside: 0.5 };
/** How long it takes to close most of the way to where it wants to be, in seconds. It pulls back quicker than it goes in, and goes up with a jump quicker than it comes down after it, so that it doesn't bob with one jump after another. */
const LAGS = { along: 0.16, back: 0.18, closer: 0.7, up: 0.18, down: 0.45 };
/** What has to fit from top to bottom: a man's height with his hair and the floor below him, in metres, up to the lower edge of the health bars, which is so far up from the middle of the picture, as a share of half its height. */
const FITS = { man: 1.87, floor: 0.36, bars: 0.86 };
/** How far up it goes with a man who is thrown, in metres: whoever goes higher leaves the picture, and comes back into it. */
const THROWN_UP = 0.6;
/** How much of that floor it gives up at most as it goes up with a jump, in metres, before it has to go further off as well. */
const LIFTS = 0.2;

/**
 * It leans in on the last blow while time goes slow: how near, from how high and at what height, in metres, how much of the way over to
 * where it landed, across and up, how long that takes, and when it sets off back, in seconds. It is there again as time picks up.
 * It has the heads of both, hair and all, under the health bars and the rounds below those: it looks up for that, and stays further off for one who hangs in the air.
 */
const LEANS_IN = { distance: 2.9, from: 1, at: 1.24, over: { across: 0.6, up: 0.3 }, takes: 0.32, until: KNOCKED_OUT.lasts - 0.6 };
/** How far up from the middle of the picture those heads may be until he lies there, as a share of half its height, with so much hair on them, and how high up a man the lower edge may be as it leans in, in metres. */
const HEADROOM = { under: 0.75, hair: 0.15, cutOffAt: 0.69 };
/**
 * How it films the other man's fall: from how high, and how long it takes to get there, in seconds. It is as near as it can be, but no nearer than `least`,
 * with all of both men in the picture, `beside` them so much to spare, in metres, and `nearer` for what of them is nearer to it than the middle of the stage.
 */
const FALLS = { height: 0.5, takes: 0.62, beside: 0.3, nearer: 0.35, least: 4.7 };
/** How long it takes to give them more room, and to close in on what they leave, in seconds. */
const ROOM = { more: 0.035, less: 0.5 };
/**
 * How it moves in on whoever has won, from the side as ever: how much of the picture's height he takes up in the end, how long it takes, and how long it waits before it sets off, after the other man
 * has hit the floor or the clock has run out, in seconds. It has all of both men in the picture, and him `aside` from its middle, as a share of half its width,
 * to leave the side that is free to the words.
 */
const WINNER = { fills: 0.7, takes: 2.2, after: 0.45, aside: 0.5 };
/** How much floor it leaves below him then, in metres: a man who lies there has his legs nearer to it than the winner's, and above two who stand the words have to fit. */
const FLOOR_BELOW = { lying: 0.32, standing: 0.12 };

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
  /** Whom it has to himself, as he shows himself before a match. */
  private alone: Corner | null = null;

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

  /** Follows the fight for `seconds` of the clock on the wall. Returns whether it has cut, from one man who shows himself to the other or from him to the fight. */
  follow(men: Pair<Filmed>, match: MatchView, seconds: number): boolean {
    const wanted = this.framing(men);
    this.distance.follow(wanted.distance, seconds);
    this.lift.follow(wanted.lift, seconds);
    const middle = wanted.middle + (this.framed.middle - wanted.middle) * Math.exp(-seconds / LAGS.along);
    this.framed = { middle, distance: this.distance.at, lift: this.lift.at, highest: wanted.highest };
    if (!this.calm) this.recoil.feel(match, seconds);
    this.both = match.phase.name === 'over' || match.phase.name === 'finished' ? this.makingRoom(aroundBoth(men), seconds) : null;
    this.ofFight = this.shotOf(men, match);
    this.put(this.ofFight);
    const wasAlone = this.alone;
    this.alone = match.phase.name === 'entering' ? match.phase.who : null;
    return this.alone !== wasAlone;
  }

  /** Films something else than a fight. */
  film(shot: Shot): void {
    this.recoil.stop();
    this.put(shot);
  }

  /** How it films the fight, or would. */
  get side(): Shot {
    return this.ofFight;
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
    const { least, most } = one.swings > 0 ? around(one) : other.swings > 0 ? around(other) : between(one, other);
    const highest = Math.max(0, ...[one, other].map(({ rise, risesTo, isDown }) => (isDown ? Math.min(THROWN_UP, rise) : Math.max(rise, risesTo))));
    const farEnough = (beside: number) => ((most - least) / 2 + beside) / (this.halfHeight * this.camera.aspect);
    const [wide, furthest] = [farEnough(REACH.beside), Math.max(REACH.most, farEnough(REACH.atLeastBeside))];
    const upToBars = (1 + FITS.bars) * this.halfHeight;
    const needs = FITS.man + FITS.floor + highest;
    const lift = Math.min(LIFTS, Math.max(0, needs - Math.max(REACH.least, wide) * upToBars));
    return { middle: (least + most) / 2, distance: Math.min(furthest, Math.max(REACH.least, wide, (needs - lift) / upToBars)), lift, highest };
  }

  /** How much it takes in up from the middle of the picture, a metre away. */
  private get halfHeight(): number {
    return Math.tan((this.base.lens * Math.PI) / 360);
  }

  /** From the side, from as low as the place wants it, along the stage with the two and as far off as they need. However far that is, there is as much floor below them, but for what it is lifted. */
  private sideShot({ middle, distance, lift = 0, floor = FITS.floor }: Pick<Framing, 'middle' | 'distance'> & { lift?: number; floor?: number }): Shot {
    const { from, at, lens } = this.base;
    const height = distance * this.halfHeight - floor + lift;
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

  /** Leans in on the last blow for as long as time goes slow, has all of both men in the picture as one falls, and then moves in on whoever has won. */
  private ending(men: Pair<Filmed>, match: MatchView): Shot {
    const { phase } = match;
    const side = this.sideShot({ ...this.framed, distance: this.framed.distance * (1 - this.recoil.nearer) });
    if (!this.both || (phase.name !== 'over' && phase.name !== 'finished') || phase.winner === null) return side;
    const free = freeSide({ men, health: match.health }, phase.winner);
    const time = phase.name === 'finished' ? Infinity : phase.time;
    const before = free ? this.asHeFalls(side, this.ofBoth(this.both), match, time) : side;
    if (this.calm) return before;
    const setsOff = WINNER.after + (free ? this.laidOut.in(match) : 0);
    return towards(before, this.ofWinner(this.both, men[phase.winner].place, free), eased(time - setsOff, WINNER.takes));
  }

  /** `time` seconds after the end of him: in on the blow that was, and from there to `both`. A man who was thrown is on the floor already, all of him a long way from the other, so there it has both at once. */
  private asHeFalls(side: Shot, both: Shot, match: MatchView, time: number): Shot {
    const wasThrown = match.happenings.findLast(({ what }) => what === 'landed' || what === 'slammed')?.what === 'slammed';
    return wasThrown ? towards(side, both, eased(time, LEANS_IN.takes)) : towards(this.leaningIn(side, this.both!.top, match, time), both, eased(time - LEANS_IN.until, FALLS.takes));
  }

  /** On its way in to where the last blow landed, `time` seconds after it did. */
  private leaningIn(side: Shot, top: number, { blows }: MatchView, time: number): Shot {
    const last = blows.at(-1);
    if (this.calm || !last) return side;
    const { from, over } = LEANS_IN;
    const heads = top + HEADROOM.hair - from;
    const underBars = Math.atan(HEADROOM.under * this.halfHeight);
    const distance = Math.max(LEANS_IN.distance, seesFrom(heads, from - HEADROOM.cutOffAt, underBars + Math.atan(this.halfHeight)));
    const middle = lerp(this.framed.middle, last.at[0], over.across);
    const height = Math.max(lerp(LEANS_IN.at, last.at[1], over.up), from + distance * Math.tan(Math.atan(heads / distance) - underBars));
    const near = { from: new Vector3(middle, from, distance), at: new Vector3(middle, height, 0), lens: side.lens, aperture: 0 };
    return towards(side, near, eased(time, LEANS_IN.takes));
  }

  /** From low down and as near as it gets with all of them in it. */
  private ofBoth(both: Bounds): Shot {
    const high = (both.top + HEADROOM.hair + FITS.floor) / ((1 + HEADROOM.under) * this.halfHeight) + FALLS.nearer;
    const shot = this.sideShot({ middle: (both.left + both.right) / 2, distance: Math.max(high, this.farEnoughFor(both, FALLS.least)) });
    shot.from.y = FALLS.height;
    return shot;
  }

  /** How far off it has them from one end to the other, in metres, and no nearer than `least`. */
  private farEnoughFor({ left, right }: Bounds, least: number): number {
    return Math.max(least, ((right - left) / 2 + FALLS.beside) / (this.halfHeight * this.camera.aspect) + FALLS.nearer);
  }

  /** Follows what the two of them take up: at once where they need more, and gently where they leave some. */
  private makingRoom(now: Bounds, seconds: number): Bounds {
    const was = this.both ?? now;
    const follow = (from: number, to: number, more: boolean) => to + (from - to) * Math.exp(-seconds / (more ? ROOM.more : ROOM.less));
    return { left: follow(was.left, now.left, now.left < was.left), right: follow(was.right, now.right, now.right > was.right), top: follow(was.top, now.top, now.top > was.top) };
  }

  /** Whoever has won, who stands at `place`, and all of the other man, with the words' side free. */
  private ofWinner(both: Bounds, place: number, free: Facing | null): Shot {
    const distance = this.farEnoughFor(both, FITS.man / (WINNER.fills * 2 * this.halfHeight));
    const reaches = (distance - FALLS.nearer) * this.halfHeight * this.camera.aspect - FALLS.beside;
    const wished = free ? place + TOWARDS[free] * WINNER.aside * reaches : (both.left + both.right) / 2;
    const middle = Math.min(both.left + reaches, Math.max(both.right - reaches, wished));
    return this.sideShot({ middle, distance, floor: free ? FLOOR_BELOW.lying : FLOOR_BELOW.standing });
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

/** How far off something that reaches so far `up` and so far `down` from the height of the camera takes up an `angle` of its picture. */
const seesFrom = (up: number, down: number, angle: number) => {
  const [all, wide] = [up + down, Math.tan(angle)];
  return (all + Math.sqrt(all ** 2 + 4 * up * down * wide ** 2)) / (2 * wide);
};

/** From one end of the two to the other along the stage. */
const between = (one: Filmed, other: Filmed) => {
  const ends = [one.farEnd, other.farEnd, one.place, other.place];
  return { least: Math.min(...ends), most: Math.max(...ends) };
};
/** All of the round on which he swings the other man. It stays there however that one goes, or it would swing to and fro with him. */
const around = ({ place, swings }: Filmed) => ({ least: place - swings, most: place + swings });

const aroundBoth = ([{ bounds: one }, { bounds: other }]: Pair<Filmed>): Bounds => (
  { left: Math.min(one.left, other.left), right: Math.max(one.right, other.right), top: Math.max(one.top, other.top) }
);
