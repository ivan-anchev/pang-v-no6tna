import { PerspectiveCamera, Vector3 } from 'three';
import { smoothstep } from '../geometry/sdf';
import { across, type Pair } from '../fight/presence';
import type { Filming } from '../stage/cameras';
import { Listener, type Happening } from '../match/happenings';
import type { MatchView } from '../match/match';

/** Someone it films. */
interface Filmed {
  readonly place: number;
  readonly rise: number;
  /** Where he will come down, while he is in the air over the other man. */
  readonly landsAt: number | null;
  /** The end of him that is furthest from the other man, as when he lies on his back. */
  readonly farEnd: number;
}

/** Where a camera stands, what it looks at, in metres, and how much it takes in from top to bottom, in degrees. */
interface Shot {
  from: Vector3;
  at: Vector3;
  lens: number;
}

/** How far along the stage a picture from the side is taken, and from how far off, in metres. */
interface Framing {
  middle: number;
  distance: number;
}

/** For a place that says nothing of its own. */
const USUAL: Shot = { from: new Vector3(0, 0.95, 5.6), at: new Vector3(0, 1.15, 0), lens: 32 };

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
const WINNER = { distance: 3, round: 0.42, height: 1.36, aside: 0.62, from: 2.15, takes: 1.3 };

/** How it comes in over the square: where from, as seen from where it ends up, and for how long. */
const ARRIVAL = { from: new Vector3(-10.5, 6.2, 11), at: new Vector3(3.5, 2.6, -9), lasts: 4.2 };

/** Films a match from the side like a broadcast does: it keeps both in the picture, near when they are near, and takes its time. */
export class MatchCamera {
  readonly camera: PerspectiveCamera;
  private readonly base: Shot;
  private framed: Framing = { middle: 0, distance: 5.6 };
  /** Radians it is kicked by, and since when. */
  private kick = { by: 0, time: 0 };
  private readonly listener = new Listener();
  private readonly target = new Vector3();

  constructor(filming?: Filming) {
    const side = filming?.views.side;
    this.base = side ? { from: side.from, at: side.at, lens: side.lens ?? USUAL.lens } : USUAL;
    this.camera = new PerspectiveCamera(this.base.lens, 1, 0.05, 1200);
  }

  /** How far off what it looks at is, in metres. */
  get focus(): number {
    return this.camera.position.distanceTo(this.target);
  }

  resize(width: number, height: number): void {
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }

  /** Cuts to where it wants to be. */
  settle(men: Pair<Filmed>): void {
    this.framed = this.framing(men);
    this.kick.by = 0;
    this.put(this.sideShot(this.framed));
  }

  /** Follows the fight for `seconds` of the clock on the wall. */
  follow(men: Pair<Filmed>, match: MatchView, seconds: number): void {
    const wanted = this.framing(men);
    const glide = (from: number, to: number, lag: number) => to + (from - to) * Math.exp(-seconds / lag);
    const { middle, distance } = this.framed;
    this.framed = { middle: glide(middle, wanted.middle, LAGS.along), distance: glide(distance, wanted.distance, wanted.distance > distance ? LAGS.back : LAGS.closer) };
    this.feel(match, seconds);
    this.put(this.ending(men, match));
  }

  /** `time` seconds into its way in over the square. Returns whether it is there. */
  arrive(time: number): boolean {
    const side = this.sideShot(this.framed);
    const left = 1 - smoothstep(0, 1, Math.min(1, time / ARRIVAL.lasts));
    // It sinks later than it comes in, over the heads of whoever stands about.
    const height = left ** 0.8;
    const from = side.from.clone().add(new Vector3(ARRIVAL.from.x * left, ARRIVAL.from.y * height, ARRIVAL.from.z * left));
    this.put({ from, at: side.at.clone().addScaledVector(ARRIVAL.at, left), lens: side.lens + 8 * left });
    return time >= ARRIVAL.lasts;
  }

  /** Stands off to one side for the first screen, which has the other side to itself, and sways a little. */
  wait(time: number): void {
    const sway = Math.sin(time * 0.21);
    this.put({ from: new Vector3(-1.85 + sway * 0.16, 0.95 + Math.sin(time * 0.17) * 0.05, 4.7), at: new Vector3(-1.02 + sway * 0.05, 1.32, 0), lens: this.base.lens });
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
    return { from: new Vector3(from.x + middle, from.y, distance), at: new Vector3(at.x + middle, height, 0), lens };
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
    const near: Shot = { from: new Vector3(where + 0.3, GOES_IN.height, GOES_IN.to), at: new Vector3(where, height, 0), lens: side.lens };
    const whole = this.sideShot(this.framing(men, { least: GOES_IN.to, beside: FALLS.beside }));
    whole.from.y = GOES_IN.height;
    return towards(towards(side, near, eased(time, GOES_IN.takes)), whole, eased(time - FALLS.from, FALLS.takes));
  }

  /** From the side he looks to, which is where the other man is. */
  private ofWinner(winner: Filmed, other: Filmed): Shot {
    const way = Math.sign(other.place - winner.place) || 1;
    const at = new Vector3(winner.place + way * WINNER.aside, WINNER.height, 0);
    const from = at.clone().add(new Vector3(Math.sin(WINNER.round * way), -0.08, Math.cos(WINNER.round)).multiplyScalar(WINNER.distance));
    return { at, from, lens: this.base.lens };
  }

  /** Whatever is hard enough kicks it, unless something harder still does. */
  private feel(match: MatchView, seconds: number): void {
    this.kick.time += seconds;
    for (const news of this.listener.hear(match)) {
      const by = kickOf(news);
      if (by > this.kick.by * Math.exp(-this.kick.time / KICK.dies)) this.kick = { by, time: 0 };
    }
  }

  private put({ from, at, lens }: Shot): void {
    this.target.copy(at);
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

/** How far something is that takes so many seconds, starting and stopping gently. */
const eased = (time: number, takes: number) => smoothstep(0, 1, Math.min(1, Math.max(0, time / takes)));

const towards = (one: Shot, other: Shot, share: number): Shot => ({
  from: one.from.clone().lerp(other.from, share), at: one.at.clone().lerp(other.at, share), lens: one.lens + (other.lens - one.lens) * share,
});
