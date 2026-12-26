import { Vector3 } from 'three';
import type { Vec3 } from '../../geometry/sdf';
import { BREEZE } from '../in-the-air';
import { Eddies } from '../smoke/eddies';
import { Wisps, type Wisp } from '../smoke/wisps';
import type { SmokeLook } from '../smoke/smoke-material';
import type { Beside, Limb } from './limb';

/** Wisps round one man at once. */
const MOST = 2600;
/** How many each limb gives off a second as he stands, and for each metre his fist or his foot goes. */
const GIVES_OFF = { perSecond: 230, perMetre: 420 };
/** How many of them come off near the fist or the foot, against all down the limb: the higher, the more, at rest and at full speed. */
const TOWARDS_FIST = { still: 1.7, fast: 6 };
/** From how fast to how fast it goes it leaves a plume behind instead of threads, in metres a second. */
const FAST = { from: 1.2, to: 5 };

/** Threads wind round each limb: how often they go round it on the way down, how fast they turn, in radians a second, about as the air there does, how far they stray, in radians, how far from it they are, and how long each piece of one is, in metres. */
const WINDS = { threads: 2, turns: 2.1, speed: 0.6, strays: 0.5, away: [0.008, 0.04], long: 0.05 } as const;
/** How wide a wisp is and gets, in metres, and how long it lasts, in seconds: of the threads round a limb, of the plume behind it, and of what a blow tears off. */
const THREAD = { from: 0.012, grows: 0.034, lasts: [0.8, 1.8], smoke: 1.7 } as const;
const PLUME = { from: 0.036, grows: 0.09, lasts: [0.6, 1.5], smoke: 0.62 } as const;
const TORN = { from: 0.032, grows: 0.17, lasts: [0.5, 1.5], smoke: 2.5 } as const;

/** Up to how far from a limb air sticks to it, in metres, how soon that air moves as he does, per second, and from what speed on it can't keep up, in metres a second. */
const STICKS = { reach: 0.075, soon: 34, slips: 3.2 };
/** How air that sticks to him goes round a limb and down it, in metres a second, and how soon it is back at the distance it should have, per second. */
const ROLLS = { round: 0.34, along: 0.24, back: 5 };
/** The share of its life after which a wisp lets go of him and drifts off. */
const LETS_GO = { from: 0.45, to: 0.85 };
/** How much of his speed goes on with what he leaves behind. */
const TAKES_ALONG = [0.1, 0.62] as const;
/** How long a wisp is drawn out by moving, in seconds of the way it goes, and how soon that is gone, per second. */
const DRAWN_OUT = { by: 0.0065, fades: 3 };
/** How soon the air stops it, per second, and how fast it rises. */
const AIR = { stops: 4.6, rises: 0.09 };
/** The eddies in it: how big, in metres, and how fast against how fast it goes, and in still air, in metres a second. */
const TURNS = [{ size: 0.11, share: 0.24, still: 0.1 }, { size: 0.04, share: 0.2, still: 0.05 }] as const;

/** What a blow does to the smoke: how many wisps burst out, how fast they go on, in metres a second, and how far to the side against that. */
const BURSTS = { through: { wisps: 320, speed: 8.5, aside: 0.42 }, guarded: { wisps: 220, speed: 3.6, aside: 1.5 } };
/** How near where it lands smoke is torn along, in metres. */
const TEARS = 0.55;

/** A wisp, and the limb it winds round until it lets go. */
interface Clinging extends Wisp {
  limb: Limb | null;
}

/** The smoke that stays with a man once he has smoked: it winds down what he strikes with, trails behind it, and bursts where it lands. */
export class Shroud {
  private readonly wisps: Clinging[] = [];
  private readonly drawn: Wisps;
  private readonly eddies = TURNS.map((_, i) => new Eddies(140 + i * 3));
  private readonly due: number[];
  private clock = 0;

  constructor(look: Pick<SmokeLook, 'thick' | 'colour'>, private readonly limbs: readonly Limb[], private readonly random: () => number) {
    this.drawn = new Wisps(look, MOST);
    this.due = limbs.map(() => 0);
  }

  get object() {
    return this.drawn.object;
  }

  clear(): void {
    this.wisps.length = 0;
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

  /** A blow of his has landed `at` a place on its `way`. All he has on him goes with it. */
  burst(at: Vec3, way: Vec3, how: keyof typeof BURSTS): void {
    const { wisps, speed, aside } = BURSTS[how];
    const [from, on] = [new Vector3(...at), new Vector3(...way)];
    for (const wisp of this.wisps) {
      wisp.limb = null;
      const near = Math.exp(-((wisp.at.distanceTo(from) / TEARS) ** 2));
      wisp.velocity.addScaledVector(on, speed * near * (0.25 + 0.5 * this.random())).addScaledVector(this.anyWay().projectOnPlane(on), speed * aside * near * 0.5);
    }
    for (let i = 0; i < wisps; i++) {
      const out = this.anyWay().projectOnPlane(on);
      const velocity = on.clone().multiplyScalar(how === 'through' ? 0.1 + 0.9 * this.random() ** 1.6 : 0.5 * this.random() - 0.15).addScaledVector(out, aside).multiplyScalar(speed);
      this.add({ ...TORN, at: from.clone().addScaledVector(out, 0.09).addScaledVector(velocity, 0.012), velocity, outwards: out, limb: null }, 0);
    }
  }

  /** Lets go of what comes off a limb on its way since the last picture. */
  private giveOff(limb: Limb, which: number, seconds: number, smoke: number): void {
    const { swept, smokes } = limb;
    const fast = between(swept / seconds, FAST.from, FAST.to);
    this.due[which]! += (GIVES_OFF.perSecond * smokes.still * seconds + GIVES_OFF.perMetre * smokes.fast * swept * fast) * smoke;
    for (; this.due[which]! >= 1; this.due[which]!--) {
      const ago = this.random();
      const share = 1 - this.random() ** (TOWARDS_FIST.still + (TOWARDS_FIST.fast - TOWARDS_FIST.still) * fast) * 0.92;
      const at = new Vector3();
      const thick = limb.middle(share, ago, at);
      limb.beside(at, BESIDE);
      const out = this.random() < fast ? this.anyWay().projectOnPlane(BESIDE.along).normalize() : this.windingAt(share, BESIDE.along);
      at.addScaledVector(out, thick + this.oneOf(WINDS.away) * (1 + fast));
      const velocity = BESIDE.velocity.clone().multiplyScalar(this.oneOf(TAKES_ALONG) * fast);
      this.add({ ...(this.random() < fast ? PLUME : THREAD), at, velocity, outwards: out, limb }, ago * seconds);
    }
  }

  /** Which way out of a limb one of the threads is, at a share of the way down it. */
  private windingAt(share: number, along: Vector3): Vector3 {
    const thread = Math.floor(this.random() * WINDS.threads) / WINDS.threads;
    const angle = (thread + share * WINDS.turns) * 2 * Math.PI + this.clock * WINDS.speed + (this.random() - 0.5) * WINDS.strays;
    const side = new Vector3(0.31, 0.2, 0.93).cross(along).normalize();
    return side.clone().multiplyScalar(Math.cos(angle)).addScaledVector(new Vector3().crossVectors(along, side), Math.sin(angle));
  }

  private add({ lasts, ...wisp }: Pick<Clinging, 'at' | 'velocity' | 'outwards' | 'from' | 'grows' | 'smoke' | 'limb'> & { lasts: readonly [number, number] }, ago: number): void {
    if (this.wisps.length >= MOST) return;
    const added = { ...wisp, smoke: wisp.smoke * (0.4 + 1.2 * this.random()), from: wisp.from * (0.7 + 0.7 * this.random()), streak: new Vector3(), age: 0, life: this.oneOf(lasts), seed: this.random() * 100 };
    if (wisp.limb) added.streak.copy(BESIDE.velocity).multiplyScalar(DRAWN_OUT.by).addScaledVector(BESIDE.along, 0.012);
    else added.streak.copy(wisp.velocity).multiplyScalar(DRAWN_OUT.by);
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
    const holds = Math.exp(-((Math.max(0, away) / STICKS.reach) ** 2)) * (1 - between(age / life, LETS_GO.from, LETS_GO.to)) / (1 + (his.length() / STICKS.slips) ** 2);
    const rolls = ROLLING.crossVectors(along, out).multiplyScalar(ROLLS.round).addScaledVector(along, ROLLS.along);
    his.add(rolls).addScaledVector(out, (WINDS.away[1] * 0.6 - away) * ROLLS.back);
    velocity.lerp(his, 1 - Math.exp(-STICKS.soon * holds * seconds));
    outwards.lerp(out, holds);
    streak.lerp(rolls.setLength(WINDS.long), holds);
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
