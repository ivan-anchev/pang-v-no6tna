import { Vector3 } from 'three';
import type { Vec3 } from '../../geometry/sdf';
import { noise3 } from '../../geometry/noise';
import { smoothstep } from '../../geometry/sdf';
import { BREEZE } from '../in-the-air';
import { Eddies } from '../smoke/eddies';
import { Wisps, type Wisp } from '../smoke/wisps';
import type { SmokeLook } from '../smoke/smoke-material';
import type { Limb } from './limb';

/** Wisps round one man at once. */
const MOST = 2400;
/** What a wisp starts as: how wide it is and gets, in metres, how long it lasts, in seconds, how much smoke is in it, how fast it rises, in metres a second, how round its ends are, and how brightly it glows. */
type Kind = Pick<Wisp, 'from' | 'grows' | 'smoke' | 'round' | 'glows'> & { lasts: readonly [number, number]; rises: number };

/** A stream goes up from each fist and from what he smokes, about as long as a forearm, and stays behind as he moves. */
const STREAM: Kind = { from: 0.012, grows: 0.026, lasts: [0.55, 1.25], smoke: 1.9, rises: 0.36, round: 0.6, glows: 0 };
/** How many pieces of it leave each place a second and how many more for each metre that goes, how long each is, in metres, how far from the middle of it they start, how much of his speed goes along with them, how drawn out that leaves them, in seconds of the way he goes, and at most, in metres, how much thinner it is for each metre a second he goes, and how many times as many come off what he smokes. */
const STREAMS = { perSecond: 110, perMetre: 170, long: 0.026, astray: 0.012, takesAlong: 0.3, drawnOut: { by: 0.022, most: 0.035 }, thins: 0.45, smoulders: 1.6 };
/** What trails behind a blow: torn and see-through, and still there for the eye to follow as the blow lands. */
const TRAIL: Kind = { from: 0.026, grows: 0.06, lasts: [0.5, 0.95], smoke: 0.4, rises: 0.09, round: 0.6, glows: 0.3 };
/** How many wisps of it come off for each metre his fist or his foot goes, over what share of the limb, from there on back, how far to the side of it, in metres, and how fast the big and the small eddies behind it turn, in metres a second. */
const TRAILS = { perMetre: 340, share: 0.13, aside: [0, 0.05], tumbles: [1.6, 1.6] } as const;
/** How much less smoke there is in the thinnest stretch of a trail, and how many of them there are to a metre. */
const UNEVEN = { by: 1.1, perMetre: 24 };
/** What bursts out goes in strands with clear air between them: how many there are from its middle to its edge, how many times one comes and goes on its way, and how much smoke there is in the thinnest of them and in the thickest, as a share of what is usual. */
const STRANDS = { across: 3.4, along: 2.2, smoke: [0.06, 1.4] } as const;

/** How much of his speed goes on with what he leaves behind. */
const TAKES_MOVES = [0.08, 0.3] as const;
/** How long a wisp is drawn out by moving, in seconds of the way it goes, and how soon that is gone, per second. */
const DRAWN_OUT = { by: 0.005, fades: 3 };
/** How soon the air stops it, per second. */
const STOPS = 4.6;
/** The eddies in it: how big, in metres, and how fast against how fast it goes, and in still air, in metres a second. */
const TURNS = [{ size: 0.11, share: 0.16, still: 0.11 }, { size: 0.04, share: 0.2, still: 0.06 }] as const;

/** With fewer wisps each is the thicker for it. */
const FEWER = { thicker: 0.8 };

/** What a blow does to the smoke: what bursts out is like, how many wisps, how fast they go on, in metres a second, from the slowest to the fastest, how far to the side against that, from how far round where it lands, in metres, over which stretch of its way, from where it lands on, and how far behind it, as the camera sees it, they start, how drawn out they are, in seconds of the way they go, and how much of its speed it takes from what trails behind the blow. One that gets through tears it along with it, out past the man it hits and behind his head. A guard has it roll round both forearms. */
const BURSTS = {
  through: { from: 0.028, grows: 0.095, lasts: [0.6, 1], smoke: 0.6, rises: 0.09, round: 0.2, glows: 0.35, wisps: 300, speed: 7, onwards: [0.06, 1], aside: 0.2, about: 0.08, along: [0.2, 0.55], behind: 0.18, drawnOut: 0.018, stops: 0 },
  guarded: { from: 0.009, grows: 0.07, lasts: [0.2, 0.62], smoke: 1, rises: 0.09, round: 0, glows: 0.4, wisps: 170, speed: 3.4, onwards: [-0.4, 0.5], aside: 0.8, about: 0.15, along: [0, 0], behind: 0, drawnOut: 0.022, stops: 0.95 },
} as const;
/** How a man breathes out: what his breath is like, how many wisps of it a second, how fast the slowest and the fastest of them go, in metres a second, how far to the side and down against that, and how many of them leave by his nose. One lets out a slow, full cloud, and the other blows a jet. */
export const BREATHS = {
  cloud: { from: 0.015, grows: 0.085, lasts: [0.65, 1.3], smoke: 0.8, rises: 0.09, round: 0.6, glows: 0, perSecond: 460, speed: [0.45, 1.6], aside: 0.4, falls: 0.16, byNose: 0.4, drawnOut: 0.014 },
  jet: { from: 0.009, grows: 0.075, lasts: [0.3, 0.85], smoke: 0.62, rises: 0.09, round: 0.6, glows: 0, perSecond: 850, speed: [1.1, 3.3], aside: 0.1, falls: -0.1, byNose: 0, drawnOut: 0.018 },
} as const;
/** How far his nose is over his lips, in metres, and how steeply he breathes down out of it. */
const NOSE = { over: 0.032, falls: 0.75 };

/** How near where it lands smoke is torn along, in metres, and how soon all that hung about before is gone, per second, or it would stay behind in lumps. */
const TEARS = { within: 0.55, thins: 5 };

interface Rising extends Wisp {
  rises: number;
  /** How soon it loses its smoke, per second. */
  thins: number;
}

/** The smoke of a man who has smoked: he breathes it out, it streams off his fists and what he smokes while he waits, trails behind his blow, and bursts where that lands. */
export class Fumes {
  private readonly wisps: Rising[] = [];
  private readonly drawn: Wisps;
  private readonly eddies = TURNS.map((_, i) => new Eddies(140 + i * 3));
  private readonly due: number[];
  /** What he smokes: where it was in the last picture, unless he has only just been put here. */
  private readonly smoulders = { due: 0, at: new Vector3(), isHeld: false };
  private clock = 0;
  private breathDue = 0;
  /** How many wisps there is time for, as a share of them all. Each has the more smoke in it. */
  wispiness = 1;

  constructor(look: Pick<SmokeLook, 'thick' | 'colour'>, private readonly limbs: readonly Limb[], private readonly random: () => number) {
    this.drawn = new Wisps(look, MOST);
    this.due = limbs.map(() => 0);
  }

  get object() {
    return this.drawn.object;
  }

  clear(): void {
    this.wisps.length = this.breathDue = 0;
    this.smoulders.isHeld = false;
    for (const limb of this.limbs) limb.settle();
    this.drawn.show(this.wisps);
  }

  /** He has moved for so many `seconds`, with so much smoke on him, from 0 to 1. */
  advance(seconds: number, smoke: number): void {
    if (seconds === 0) return;
    this.clock += seconds;
    for (const limb of this.limbs) limb.advance(seconds);
    for (const wisp of this.wisps) this.carry(wisp, seconds);
    this.forgetTheOld();
    if (smoke > 0) this.limbs.forEach((limb, i) => this.giveOff(limb, i, seconds, smoke));
    this.drawn.show(this.wisps);
  }

  /** What he smokes gives off smoke for so many `seconds` from its end, which is `at` a place now, so much of it, from 0 to 1, and lights it up so brightly. */
  smoulder(seconds: number, at: Vector3, smoke: number, glows: number): void {
    if (seconds === 0) return;
    const { smoulders } = this;
    if (!smoulders.isHeld) smoulders.at.copy(at);
    smoulders.isHeld = true;
    const moved = at.clone().sub(smoulders.at);
    smoulders.due += streamed(seconds, moved.length()) * STREAMS.smoulders * smoke * this.wispiness;
    MOVES.copy(moved).divideScalar(seconds);
    for (; smoulders.due >= 1; smoulders.due--) {
      const ago = this.random();
      this.stream(at.clone().addScaledVector(moved, -ago), ago * seconds, glows);
    }
    smoulders.at.copy(at);
  }

  /** He breathes out from his `lips` for so many `seconds`, so hard, from 0 to 1, towards one end of the stage. */
  breathe(seconds: number, how: keyof typeof BREATHS, hard: number, [x, y, z]: Vec3, towards: number): void {
    const { perSecond, speed, aside, falls, byNose, drawnOut, ...kind } = BREATHS[how];
    this.breathDue += perSecond * hard * seconds * this.wispiness;
    for (; this.breathDue >= 1; this.breathDue--) {
      const isByNose = this.random() < byNose;
      const out = this.anyWay();
      const velocity = new Vector3(towards, -(isByNose ? NOSE.falls : falls), 0).addScaledVector(out, aside).multiplyScalar(this.oneOf(speed));
      const at = new Vector3(x, isByNose ? y + NOSE.over : y, z).addScaledVector(out, kind.from * 0.5);
      this.add(kind, { at, velocity, streak: velocity.clone().multiplyScalar(drawnOut), outwards: out }, this.random() * seconds);
    }
  }

  /** A blow of his has landed `at` a place on its `way`. All the smoke he has goes with it. */
  burst(at: Vec3, way: Vec3, how: keyof typeof BURSTS): void {
    const { wisps, speed, onwards: [slowest, fastest], aside, about, along, behind, drawnOut, stops, ...kind } = BURSTS[how];
    const [from, on] = [new Vector3(...at), new Vector3(...way)];
    for (const wisp of this.wisps) {
      const { at: place, velocity } = wisp;
      const near = Math.exp(-((place.distanceTo(from) / TEARS.within) ** 2));
      wisp.thins = TEARS.thins;
      velocity.multiplyScalar(1 - stops * near).addScaledVector(on, speed * near * (0.25 + 0.5 * this.random())).addScaledVector(this.anyWay().projectOnPlane(on), speed * aside * near * 0.5);
    }
    for (let i = 0; i < wisps * this.wispiness; i++) {
      const out = this.anyWay().projectOnPlane(on).normalize().multiplyScalar(this.random() ** 0.6);
      const fast = this.random() ** 1.6;
      const velocity = on.clone().multiplyScalar(slowest + (fastest - slowest) * fast).addScaledVector(out, aside).multiplyScalar(speed);
      const start = from.clone().addScaledVector(out, about).addScaledVector(on, this.oneOf(along));
      start.z -= behind;
      this.add({ ...kind, smoke: kind.smoke * strandAt(out, fast) }, { at: start, velocity, streak: velocity.clone().multiplyScalar(drawnOut), outwards: out }, 0);
    }
  }

  /** Lets go of what comes off a limb on its way since the last picture. */
  private giveOff(limb: Limb, which: number, seconds: number, smoke: number): void {
    const { swept, smokes, thrown: fast } = limb;
    this.due[which]! += (streamed(seconds, swept) * smokes.still * (1 - fast) + TRAILS.perMetre * smokes.fast * swept * fast) * smoke * this.wispiness;
    for (; this.due[which]! >= 1; this.due[which]!--) {
      if (this.random() < fast) this.trail(limb, fast, seconds);
      else this.rise(limb, seconds);
    }
  }

  /** One piece of the stream that goes up from his fist. */
  private rise(limb: Limb, seconds: number): void {
    const [at, ago] = [new Vector3(), this.random()];
    const thick = limb.middle(1, ago, at, MOVES);
    at.y += thick;
    this.stream(at, ago * seconds, 0);
  }

  /** One piece of a stream that has left a place which moves as MOVES says, so long `ago`. */
  private stream(at: Vector3, ago: number, glows: number): void {
    const velocity = MOVES.clone().multiplyScalar(STREAMS.takesAlong);
    velocity.y += STREAM.rises;
    const streak = MOVES.clone().multiplyScalar(-STREAMS.drawnOut.by).clampLength(0, STREAMS.drawnOut.most).add(new Vector3(0, STREAMS.long, 0));
    const smoke = STREAM.smoke / (1 + STREAMS.thins * MOVES.length());
    // Its sides face away from its middle, so the sun lights one of them and leaves the other in the shade.
    const out = this.anyWay();
    this.add({ ...STREAM, smoke, glows }, { at: at.addScaledVector(out, STREAMS.astray), velocity, streak, outwards: out }, ago);
  }

  /** One wisp torn off a fist or a foot that is thrown at the other man. */
  private trail(limb: Limb, fast: number, seconds: number): void {
    const [at, ago] = [new Vector3(), this.random()];
    limb.middle(1 - TRAILS.share * this.random(), ago, at, MOVES);
    const out = this.anyWay().projectOnPlane(MOVES).normalize();
    at.addScaledVector(out, this.oneOf(TRAILS.aside));
    const velocity = MOVES.clone().multiplyScalar(this.oneOf(TAKES_MOVES) * fast);
    // Without it a kick would leave a line as straight as if it had been ruled.
    TRAILS.tumbles.forEach((fast, i) => this.stirred(velocity, at, i, fast));
    this.add({ ...TRAIL, smoke: TRAIL.smoke * this.stretchAt(at) }, { at, velocity, streak: MOVES.clone().multiplyScalar(DRAWN_OUT.by), outwards: out }, ago * seconds);
  }

  /** How much of a trail there is in one stretch of it, from 0 to 1 and a little over: no smoke is even. */
  private stretchAt({ x, y, z }: Vector3): number {
    return Math.max(0, 1.3 - UNEVEN.by * (0.5 + noise3(x * UNEVEN.perMetre, y * UNEVEN.perMetre, z * UNEVEN.perMetre + this.clock)));
  }

  private add({ lasts, from, smoke, ...kind }: Kind, how: Pick<Wisp, 'at' | 'velocity' | 'streak' | 'outwards'>, ago: number): void {
    if (this.wisps.length >= MOST) return;
    const added = { ...kind, ...how, smoke: smoke * (0.55 + 0.9 * this.random()) / this.wispiness ** FEWER.thicker, from: from * (0.7 + 0.7 * this.random()), age: 0, life: this.oneOf(lasts), seed: this.random() * 100, thins: 0 };
    this.carry(added, ago);
    this.wisps.push(added);
  }

  /** Has the air take one along for so many `seconds`. */
  private carry(wisp: Rising, seconds: number): void {
    const { at, velocity, streak, rises } = wisp;
    wisp.age += seconds;
    wisp.smoke *= Math.exp(-wisp.thins * seconds);
    streak.multiplyScalar(Math.exp(-DRAWN_OUT.fades * seconds));
    velocity.lerp(BREEZE, 1 - Math.exp(-STOPS * seconds));
    const flow = FLOW.copy(velocity);
    const fast = velocity.distanceTo(BREEZE);
    flow.y += rises;
    TURNS.forEach(({ share, still }, i) => this.stirred(flow, at, i, share * fast + still));
    at.addScaledVector(flow, seconds);
  }

  /** Has the eddies of one size turn a `flow` at a place, so fast. */
  private stirred(flow: Vector3, { x, y, z }: Vector3, which: number, fast: number): void {
    const { size } = TURNS[which]!;
    this.eddies[which]!.stir(flow, x / size, y / size + this.clock * 1.6, z / size, fast);
  }

  private forgetTheOld(): void {
    let kept = 0;
    for (const wisp of this.wisps) if (wisp.age < wisp.life) this.wisps[kept++] = wisp;
    this.wisps.length = kept;
  }

  private oneOf([least, most]: readonly [number, number]): number {
    return least + (most - least) * this.random();
  }

  /** Up to one metre long. */
  private anyWay(): Vector3 {
    const eitherWay = () => this.random() * 2 - 1;
    return new Vector3(eitherWay(), eitherWay(), eitherWay()).clampLength(0, 1);
  }
}

/** How much smoke there is in what goes out that way and so fast. What goes the same way as fast stays together, so a strand holds as long as the smoke does. */
function strandAt({ x, y, z }: Vector3, fast: number): number {
  const { across, along, smoke: [thinnest, thickest] } = STRANDS;
  const there = 0.5 + noise3(x * across + fast * along, y * across, z * across);
  return thinnest + (thickest - thinnest) * smoothstep(0.3, 0.85, there);
}

/** How many pieces of a stream come off a place that has gone so many `metres` in so many `seconds`. */
const streamed = (seconds: number, metres: number): number => STREAMS.perSecond * seconds + STREAMS.perMetre * metres;
const [MOVES, FLOW] = [new Vector3(), new Vector3()];
