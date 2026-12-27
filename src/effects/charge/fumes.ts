import { Vector3 } from 'three';
import type { Vec3 } from '../../geometry/sdf';
import { noise3 } from '../../geometry/noise';
import { BREEZE } from '../in-the-air';
import { Eddies } from '../smoke/eddies';
import { Wisps, type Wisp } from '../smoke/wisps';
import type { SmokeLook } from '../smoke/smoke-material';
import type { Limb } from './limb';

/** Wisps round one man at once. */
const MOST = 1400;
/** What a wisp starts as: how wide it is and gets, in metres, how long it lasts, in seconds, how much smoke is in it, how fast it rises, in metres a second, how round its ends are, and how brightly it glows. */
type Kind = Pick<Wisp, 'from' | 'grows' | 'smoke' | 'round' | 'glows'> & { lasts: readonly [number, number]; rises: number };

/** A thread goes up from each fist as he waits. */
const THREAD: Kind = { from: 0.0042, grows: 0.02, lasts: [0.6, 1.5], smoke: 1.3, rises: 0.34, round: 0.6, glows: 0 };
/** How many pieces of it leave each fist a second, how long each is, in metres, and how far from the middle of it they start. */
const THREADS = { perSecond: 95, long: 0.022, astray: 0.006 };
/** What trails behind a blow: torn, see-through, and gone before he has his fist back. */
const TRAIL: Kind = { from: 0.007, grows: 0.05, lasts: [0.1, 0.42], smoke: 0.62, rises: 0.09, round: 0, glows: 0.55 };
/** How many wisps of it come off for each metre his fist or his foot goes, over what share of the limb, from there on back, and how far to the side of it, in metres. */
const TRAILS = { perMetre: 210, share: 0.13, aside: [0, 0.03] } as const;
/** From how fast to how fast it goes at the other man it leaves a trail, in metres a second. As he draws it back there is none. */
const FAST = { from: 1.5, to: 5 };
/** How much less smoke there is in the thinnest stretch of a trail, and how many of them there are to a metre. */
const UNEVEN = { by: 1.5, perMetre: 9 };

/** How much of his speed goes on with what he leaves behind. */
const TAKES_MOVES = [0.08, 0.3] as const;
/** How long a wisp is drawn out by moving, in seconds of the way it goes, and how soon that is gone, per second. */
const DRAWN_OUT = { by: 0.009, fades: 3 };
/** How soon the air stops it, per second. */
const STOPS = 4.6;
/** The eddies in it: how big, in metres, and how fast against how fast it goes, and in still air, in metres a second. */
const TURNS = [{ size: 0.11, share: 0.16, still: 0.11 }, { size: 0.04, share: 0.2, still: 0.06 }] as const;

/** With fewer wisps each is the thicker for it. */
const FEWER = { thicker: 0.8 };

/** What a blow does to the smoke: what bursts out is like, how many wisps, how fast they go on, in metres a second, from the slowest to the fastest, how far to the side against that, from how far round where it lands, in metres, how drawn out they are, in seconds of the way they go, and how much of its speed it takes from what trails behind the blow. One that gets through tears it along with it, out past the man it hits. A guard has it roll round both forearms. */
const BURSTS = {
  through: { from: 0.006, grows: 0.07, lasts: [0.1, 0.45], smoke: 0.5, rises: 0.09, round: 0, glows: 0.7, wisps: 110, speed: 13, onwards: [0.12, 1], aside: 0.3, about: 0.07, drawnOut: 0.017, stops: 0 },
  guarded: { from: 0.009, grows: 0.07, lasts: [0.15, 0.55], smoke: 0.6, rises: 0.09, round: 0, glows: 0.4, wisps: 110, speed: 3.4, onwards: [-0.4, 0.5], aside: 0.8, about: 0.15, drawnOut: 0.022, stops: 0.95 },
} as const;
/** How a man breathes out: what his breath is like, how many wisps of it a second, how fast the slowest and the fastest of them go, in metres a second, how far to the side and down against that, and how many of them leave by his nose. One lets out a slow, full cloud, and the other blows a jet. */
export const BREATHS = {
  cloud: { from: 0.015, grows: 0.085, lasts: [0.65, 1.3], smoke: 0.8, rises: 0.09, round: 0.6, glows: 0, perSecond: 460, speed: [0.45, 1.6], aside: 0.4, falls: 0.16, byNose: 0.4, drawnOut: 0.014 },
  jet: { from: 0.009, grows: 0.075, lasts: [0.3, 0.85], smoke: 0.62, rises: 0.09, round: 0.6, glows: 0, perSecond: 850, speed: [1.1, 3.3], aside: 0.13, falls: 0.13, byNose: 0, drawnOut: 0.018 },
} as const;
/** How far his nose is over his lips, in metres, and how steeply he breathes down out of it. */
const NOSE = { over: 0.032, falls: 0.75 };

/** How near where it lands smoke is torn along, in metres. */
const TEARS = 0.55;

interface Rising extends Wisp {
  rises: number;
}

/** The smoke of a man who has smoked: he breathes it out, it goes up from his fists while he waits, trails behind his blow, and bursts where that lands. */
export class Fumes {
  private readonly wisps: Rising[] = [];
  private readonly drawn: Wisps;
  private readonly eddies = TURNS.map((_, i) => new Eddies(140 + i * 3));
  private readonly due: number[];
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
    const { wisps, speed, onwards: [slowest, fastest], aside, about, drawnOut, stops, ...kind } = BURSTS[how];
    const [from, on] = [new Vector3(...at), new Vector3(...way)];
    for (const { at: place, velocity } of this.wisps) {
      const near = Math.exp(-((place.distanceTo(from) / TEARS) ** 2));
      velocity.multiplyScalar(1 - stops * near).addScaledVector(on, speed * near * (0.25 + 0.5 * this.random())).addScaledVector(this.anyWay().projectOnPlane(on), speed * aside * near * 0.5);
    }
    for (let i = 0; i < wisps * this.wispiness; i++) {
      const out = this.anyWay().projectOnPlane(on).normalize().multiplyScalar(this.random() ** 0.6);
      const velocity = on.clone().multiplyScalar(slowest + (fastest - slowest) * this.random() ** 1.6).addScaledVector(out, aside).multiplyScalar(speed);
      this.add(kind, { at: from.clone().addScaledVector(out, about), velocity, streak: velocity.clone().multiplyScalar(drawnOut), outwards: out }, 0);
    }
  }

  /** Lets go of what comes off a limb on its way since the last picture. */
  private giveOff(limb: Limb, which: number, seconds: number, smoke: number): void {
    const { swept, smokes, thrownAt } = limb;
    const fast = between(thrownAt, FAST.from, FAST.to);
    this.due[which]! += (THREADS.perSecond * smokes.still * (1 - fast) * seconds + TRAILS.perMetre * smokes.fast * swept * fast) * smoke * this.wispiness;
    for (; this.due[which]! >= 1; this.due[which]!--) {
      if (this.random() < fast) this.trail(limb, fast, seconds);
      else this.rise(limb, seconds);
    }
  }

  /** One piece of the thread that goes up from his fist. */
  private rise(limb: Limb, seconds: number): void {
    const [at, ago] = [new Vector3(), this.random()];
    const thick = limb.middle(1, ago, at, MOVES);
    at.addScaledVector(this.anyWay(), THREADS.astray).y += thick;
    const velocity = new Vector3(0, THREAD.rises, 0);
    this.add(THREAD, { at, velocity, streak: new Vector3(0, THREADS.long, 0), outwards: this.anyWay() }, ago * seconds);
  }

  /** One wisp torn off a fist or a foot that is thrown at the other man. */
  private trail(limb: Limb, fast: number, seconds: number): void {
    const [at, ago] = [new Vector3(), this.random()];
    limb.middle(1 - TRAILS.share * this.random(), ago, at, MOVES);
    const out = this.anyWay().projectOnPlane(MOVES).normalize();
    at.addScaledVector(out, this.oneOf(TRAILS.aside));
    const velocity = MOVES.clone().multiplyScalar(this.oneOf(TAKES_MOVES) * fast);
    this.add({ ...TRAIL, smoke: TRAIL.smoke * this.stretchAt(at) }, { at, velocity, streak: MOVES.clone().multiplyScalar(DRAWN_OUT.by), outwards: out }, ago * seconds);
  }

  /** How much of a trail there is in one stretch of it, from 0 to 1 and a little over: no smoke is even. */
  private stretchAt({ x, y, z }: Vector3): number {
    return Math.max(0, 1.3 - UNEVEN.by * (0.5 + noise3(x * UNEVEN.perMetre, y * UNEVEN.perMetre, z * UNEVEN.perMetre + this.clock)));
  }

  private add({ lasts, from, smoke, ...kind }: Kind, how: Pick<Wisp, 'at' | 'velocity' | 'streak' | 'outwards'>, ago: number): void {
    if (this.wisps.length >= MOST) return;
    const added = { ...kind, ...how, smoke: smoke * (0.55 + 0.9 * this.random()) / this.wispiness ** FEWER.thicker, from: from * (0.7 + 0.7 * this.random()), age: 0, life: this.oneOf(lasts), seed: this.random() * 100 };
    this.carry(added, ago);
    this.wisps.push(added);
  }

  /** Has the air take one along for so many `seconds`. */
  private carry(wisp: Rising, seconds: number): void {
    const { at, velocity, streak, rises } = wisp;
    wisp.age += seconds;
    streak.multiplyScalar(Math.exp(-DRAWN_OUT.fades * seconds));
    velocity.lerp(BREEZE, 1 - Math.exp(-STOPS * seconds));
    const flow = FLOW.copy(velocity);
    const fast = velocity.distanceTo(BREEZE);
    flow.y += rises;
    TURNS.forEach(({ size, share, still }, i) => this.eddies[i]!.stir(flow, at.x / size, at.y / size + this.clock * 1.6, at.z / size, share * fast + still));
    at.addScaledVector(flow, seconds);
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

const between = (value: number, from: number, to: number): number => Math.min(1, Math.max(0, (value - from) / (to - from)));
const [MOVES, FLOW] = [new Vector3(), new Vector3()];
