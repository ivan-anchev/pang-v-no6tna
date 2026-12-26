import { Vector3 } from 'three';
import type { Vec3 } from '../../geometry/sdf';
import { noise3 } from '../../geometry/noise';
import { BREEZE } from '../in-the-air';
import { Eddies } from '../smoke/eddies';
import { Wisps, type Wisp } from '../smoke/wisps';
import type { SmokeLook } from '../smoke/smoke-material';
import type { Beside, Limb } from './limb';

/** Wisps round one man at once. */
const MOST = 2600;
/** How many each limb gives off a second as he stands, and for each metre his fist or his foot goes. */
const GIVES_OFF = { perSecond: 420, perMetre: 560 };
/** How much more of the threads come off near the fist or the foot than further up, and over what share of the limb, from there on back, a plume does. */
const TOWARDS_FIST = { threads: 2, plume: 0.16 };
/** How much less smoke there is in the thinnest stretch of a plume, and how many of them there are to a metre. */
const UNEVEN = { by: 0.85, perMetre: 7 };
/** From how fast to how fast it goes at the other man it leaves a plume behind instead of threads, in metres a second. As he draws it back, all of it stays with him. */
const FAST = { from: 1.5, to: 5 };

/** Threads wind round each limb: how often they go round it on the way down, how fast they turn, in radians a second, about as the air there does, how far they stray, in radians, how far from it they are, and how long each piece of one is, in metres. */
const WINDS = { threads: 3, turns: 1.6, speed: 0.6, strays: 0.22, away: [0.004, 0.024], long: 0.05 } as const;
/** How wide a wisp is and gets, in metres, and how long it lasts, in seconds: of the threads round a limb, of the plume behind it, and of what a blow tears off. */
const THREAD = { from: 0.0078, grows: 0.02, lasts: [0.8, 1.8], smoke: 1.55, makesWay: 0, round: 0.6 } as const;
const PLUME = { from: 0.024, grows: 0.055, lasts: [0.2, 0.85], smoke: 0.85, makesWay: 0.92, round: 0 } as const;
const TORN = { from: 0.02, grows: 0.1, lasts: [0.35, 1.2], makesWay: 0.6, round: 0 } as const;

/** Up to how far from a limb air sticks to it, in metres, how soon that air rolls round him, per second, and from what speed on it can't keep up, in metres a second. */
const STICKS = { reach: 0.09, soon: 14, slips: 3.2 };
/** How air that sticks to him goes round a limb, back up it from his fist, and up as it is warm, in metres a second, and how soon it is back at the distance it should have, per second. */
const ROLLS = { round: 0.3, upIt: 0.2, rises: 0.1, back: 5 };
/** The share of its life after which a wisp lets go of him and drifts off. */
const LETS_GO = { from: 0.55, to: 0.95 };
/** How much of his speed goes on with what he leaves behind. */
const TAKES_ALONG = [0.08, 0.3] as const;
/** How long a wisp is drawn out by moving, in seconds of the way it goes, and how soon that is gone, per second. */
const DRAWN_OUT = { by: 0.0065, fades: 3 };
/** How soon the air stops it, per second, and how fast it rises. */
const AIR = { stops: 4.6, rises: 0.09 };
/** The eddies in it: how big, in metres, and how fast against how fast it goes, and in still air, in metres a second. */
const TURNS = [{ size: 0.11, share: 0.16, still: 0.13 }, { size: 0.04, share: 0.2, still: 0.09 }] as const;

/** With fewer wisps each is the thicker for it. */
const FEWER = { thicker: 0.8 };

/** His breath keeps it off his mouth: how near, in metres, how much sooner it is gone there, and how old that breath itself has to be for it, in seconds. */
const OFF_HIS_FACE = { reach: 0.17, sooner: 6, breathFrom: 0.28 };

/** What a blow does to the smoke: how many wisps burst out, how fast they go on, in metres a second, from the slowest to the fastest, how far to the side against that, from how far round where it lands, in metres, how drawn out they are, in seconds of the way they go, how much smoke is in each, and how much of its speed it takes from what trails behind the blow. One that gets through tears it along with it. A guard has it roll round both forearms. */
const BURSTS = {
  through: { wisps: 300, speed: 9.5, onwards: [0.1, 1], aside: 0.32, round: 0.09, drawnOut: 0.022, smoke: 2.8, stops: 0 },
  guarded: { wisps: 520, speed: 2.6, onwards: [-0.3, 0.7], aside: 0.6, round: 0.17, drawnOut: 0.024, smoke: 0.95, stops: 0.95 },
} as const;
/** How a man breathes out: how many wisps a second, how fast the slowest and the fastest of them go, in metres a second, how far to the side and down against that, how many of them leave by his nose, and what they are like. One lets out a slow, full cloud, and the other blows a jet. */
export const BREATHS = {
  cloud: { perSecond: 460, speed: [0.45, 1.6], aside: 0.4, falls: 0.16, byNose: 0.4, drawnOut: 0.014, from: 0.015, grows: 0.085, lasts: [0.65, 1.3], smoke: 1.5, makesWay: 0.45, round: 0.6 },
  jet: { perSecond: 950, speed: [1.3, 3.3], aside: 0.12, falls: 0.13, byNose: 0, drawnOut: 0.02, from: 0.011, grows: 0.06, lasts: [0.3, 0.8], smoke: 1.6, makesWay: 0.45, round: 0.6 },
} as const;
/** How far his nose is over his lips, in metres, and how steeply he breathes down out of it. */
const NOSE = { over: 0.032, falls: 0.75 };

/** How near where it lands smoke is torn along, in metres. */
const TEARS = 0.55;
/** How much shorter and sooner gone it is if it is driven straight down: it would hang from his head to his hip like a wing. */
const DRIVEN_DOWN = 0.8;

/** A wisp, and the limb it winds round until it lets go. */
interface Clinging extends Wisp {
  limb: Limb | null;
  /** Whether he has just breathed it out himself, and it may be at his mouth. */
  isBreath: boolean;
}

/** The smoke that stays with a man once he has smoked: it winds down what he strikes with, trails behind it, and bursts where it lands. */
export class Shroud {
  private readonly wisps: Clinging[] = [];
  private readonly drawn: Wisps;
  private readonly eddies = TURNS.map((_, i) => new Eddies(140 + i * 3));
  private readonly due: number[];
  private clock = 0;
  private breathDue = 0;
  /** How many wisps there is time for, as a share of them all. Each has the more smoke in it. */
  wispiness = 1;

  /** `clings` is how much smoke there is in what stays round him, as a share of what is usual. */
  constructor(look: Pick<SmokeLook, 'thick' | 'colour'>, private readonly limbs: readonly Limb[], private readonly clings: number, private readonly lips: () => Vector3, private readonly random: () => number) {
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
    this.clearHisFace(seconds);
    this.forgetTheOld();
    if (smoke > 0) this.limbs.forEach((limb, i) => this.giveOff(limb, i, seconds, smoke));
    this.drawn.show(this.wisps);
  }

  /** He breathes out for so many `seconds`, so hard, from 0 to 1, towards one end of the stage. What gets near his arms stays with them. */
  breathe(seconds: number, how: keyof typeof BREATHS, hard: number, towards: number): void {
    const { perSecond, speed, aside, falls, byNose, drawnOut, ...wisp } = BREATHS[how];
    const lips = this.lips();
    this.breathDue += perSecond * hard * seconds * this.wispiness;
    for (; this.breathDue >= 1; this.breathDue--) {
      const isByNose = this.random() < byNose;
      const out = this.anyWay();
      const velocity = new Vector3(towards, -(isByNose ? NOSE.falls : falls), 0).addScaledVector(out, aside).multiplyScalar(this.oneOf(speed));
      const at = lips.clone().addScaledVector(out, wisp.from * 0.5);
      if (isByNose) at.y += NOSE.over;
      this.add({ ...wisp, at, velocity, streak: velocity.clone().multiplyScalar(drawnOut), outwards: out, limb: this.limbs[Math.floor(this.random() * this.limbs.length)]!, isBreath: true }, this.random() * seconds);
    }
  }

  /** A blow of his has landed `at` a place on its `way`. All he has on him goes with it. */
  burst(at: Vec3, way: Vec3, how: keyof typeof BURSTS): void {
    const { wisps, speed, onwards: [slowest, fastest], aside, round, drawnOut, smoke, stops } = BURSTS[how];
    const [from, on] = [new Vector3(...at), new Vector3(...way)];
    for (const wisp of this.wisps) {
      wisp.limb = null;
      const near = Math.exp(-((wisp.at.distanceTo(from) / TEARS) ** 2));
      wisp.velocity.multiplyScalar(1 - stops * near).addScaledVector(on, speed * near * (0.25 + 0.5 * this.random())).addScaledVector(this.anyWay().projectOnPlane(on), speed * aside * near * 0.5);
    }
    for (let i = 0; i < wisps * this.wispiness; i++) {
      const out = this.anyWay().projectOnPlane(on).normalize().multiplyScalar(this.random() ** 0.6);
      const velocity = on.clone().multiplyScalar(slowest + (fastest - slowest) * this.random() ** 1.6).addScaledVector(out, aside).multiplyScalar(speed);
      const stays = 1 - DRIVEN_DOWN * Math.max(0, -velocity.y / velocity.length());
      const [least, most] = TORN.lasts;
      this.add({ ...TORN, lasts: [least * stays, most * stays], smoke, at: from.clone().addScaledVector(out, round).addScaledVector(velocity, 0.012), velocity, streak: velocity.clone().multiplyScalar(drawnOut * stays), outwards: out, limb: null, isBreath: false }, 0);
    }
  }

  /** Lets go of what comes off a limb on its way since the last picture. */
  private giveOff(limb: Limb, which: number, seconds: number, smoke: number): void {
    const { swept, smokes, thrownAt } = limb;
    const fast = between(thrownAt, FAST.from, FAST.to);
    this.due[which]! += (GIVES_OFF.perSecond * smokes.still * seconds + GIVES_OFF.perMetre * smokes.fast * swept * fast) * smoke * this.wispiness;
    for (; this.due[which]! >= 1; this.due[which]!--) {
      const ago = this.random();
      const isPlume = this.random() < fast;
      const share = 1 - (isPlume ? TOWARDS_FIST.plume * this.random() : 0.92 * this.random() ** TOWARDS_FIST.threads);
      const at = new Vector3();
      const thick = limb.middle(share, isPlume ? ago : 0, at, BESIDE);
      const out = isPlume ? this.anyWay().projectOnPlane(BESIDE.along).normalize() : this.windingAt(share, BESIDE.along);
      at.addScaledVector(out, thick * (isPlume ? 0.7 : 1) + this.oneOf(WINDS.away));
      const velocity = BESIDE.velocity.clone().multiplyScalar(this.oneOf(TAKES_ALONG) * fast);
      this.add({ ...(isPlume ? { ...PLUME, smoke: PLUME.smoke * this.stretchAt(at) } : { ...THREAD, smoke: THREAD.smoke * this.clings }), at, velocity, streak: BESIDE.velocity.clone().multiplyScalar(DRAWN_OUT.by), outwards: out, limb, isBreath: false }, isPlume ? ago * seconds : 0);
    }
  }

  /** How much of a plume there is in one stretch of it, from 0 to 1 and a little over: no smoke is even. */
  private stretchAt({ x, y, z }: Vector3): number {
    return 1.25 - UNEVEN.by * (0.5 + noise3(x * UNEVEN.perMetre, y * UNEVEN.perMetre, z * UNEVEN.perMetre + this.clock));
  }

  /** Which way out of a limb one of the threads is, at a share of the way down it. */
  private windingAt(share: number, along: Vector3): Vector3 {
    const thread = Math.floor(this.random() * WINDS.threads) / WINDS.threads;
    const angle = (thread + share * WINDS.turns) * 2 * Math.PI + this.clock * WINDS.speed + (this.random() - 0.5) * WINDS.strays;
    const side = new Vector3(0.31, 0.2, 0.93).cross(along).normalize();
    return side.clone().multiplyScalar(Math.cos(angle)).addScaledVector(new Vector3().crossVectors(along, side), Math.sin(angle));
  }

  private add({ lasts, ...wisp }: Pick<Clinging, 'at' | 'velocity' | 'streak' | 'outwards' | 'from' | 'grows' | 'smoke' | 'makesWay' | 'round' | 'limb' | 'isBreath'> & { lasts: readonly [number, number] }, ago: number): void {
    if (this.wisps.length >= MOST) return;
    const added = { ...wisp, smoke: wisp.smoke * (0.55 + 0.9 * this.random()) / this.wispiness ** FEWER.thicker, from: wisp.from * (0.7 + 0.7 * this.random()), age: 0, life: this.oneOf(lasts), seed: this.random() * 100 };
    this.carry(added, ago);
    this.wisps.push(added);
  }

  /** Has the air, and whoever it sticks to, take one along for so many `seconds`. */
  private carry(wisp: Clinging, seconds: number): void {
    const { at, velocity, limb } = wisp;
    wisp.age += seconds;
    wisp.streak.multiplyScalar(Math.exp(-DRAWN_OUT.fades * seconds));
    velocity.lerp(BREEZE, 1 - Math.exp(-AIR.stops * seconds));
    if (limb) this.stick(wisp, limb, seconds);
    const flow = FLOW.copy(velocity);
    const fast = velocity.distanceTo(BREEZE);
    flow.y += AIR.rises * between(wisp.age / wisp.life, 0.2, 0.7);
    TURNS.forEach(({ size, share, still }, i) => this.eddies[i]!.stir(flow, at.x / size, at.y / size + this.clock * 1.6, at.z / size, share * fast + still));
    at.addScaledVector(flow, seconds);
  }

  /** Air right next to him goes where he goes, round his arm and down it. What is further off, or can't keep up, stays behind. */
  private stick({ at, velocity, outwards, streak, age, life }: Clinging, limb: Limb, seconds: number): void {
    const away = limb.beside(at, BESIDE);
    const { along, out, velocity: his } = BESIDE;
    const holds = Math.exp(-((Math.max(0, away) / STICKS.reach) ** 2)) * (1 - between(age / life, LETS_GO.from, LETS_GO.to)) / (1 + (Math.max(0, limb.thrownAt) / STICKS.slips) ** 2);
    const rolls = ROLLING.crossVectors(along, out).multiplyScalar(ROLLS.round).addScaledVector(along, -ROLLS.upIt);
    rolls.y += ROLLS.rises;
    at.addScaledVector(his, holds * seconds);
    velocity.lerp(his.multiplyScalar(TAKES_ALONG[0]).add(rolls).addScaledVector(out, (WINDS.away[1] * 0.6 - away) * ROLLS.back), 1 - Math.exp(-STICKS.soon * holds * seconds));
    outwards.lerp(out, holds);
    streak.lerp(rolls.setLength(WINDS.long), holds);
  }

  private clearHisFace(seconds: number): void {
    const lips = this.lips();
    for (const wisp of this.wisps) if (!wisp.isBreath || wisp.age > OFF_HIS_FACE.breathFrom) wisp.age += OFF_HIS_FACE.sooner * Math.exp(-wisp.at.distanceToSquared(lips) / OFF_HIS_FACE.reach ** 2) * seconds * wisp.life;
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
const BESIDE: Beside = { along: new Vector3(), out: new Vector3(), velocity: new Vector3() };
const [ROLLING, FLOW] = [new Vector3(), new Vector3()];
