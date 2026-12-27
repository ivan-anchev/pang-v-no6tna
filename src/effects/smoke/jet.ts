import { Vector3 } from 'three';
import { createRandom, noise3 } from '../../geometry/noise';
import { clamp, smoothstep as eased } from '../../geometry/sdf';
import { BREEZE, type Stirs } from '../in-the-air';
import { Eddies } from './eddies';

/** How many mouthfuls are let go each second. */
export const PER_SECOND = 95;
/** What a jet loses of its speed on the way, per metre, how much wider it gets for each metre it goes, and how fast warm breath rises, in metres a second. */
const JET = { slows: 1.45, spreads: 0.21, rises: 0.06 };
/** The eddies it breaks up into: how big, in metres, how fast they turn against how fast it still goes, and in air that is all but still, in metres a second. */
const TURNS = [{ size: 0.14, share: 0.11, still: 0.17 }, { size: 0.055, share: 0.4, still: 0.1 }, { size: 0.026, share: 0.27, still: 0.05 }] as const;
/** How far one breath may be from the next: which way it goes, in radians, how fast it is, and how wide it opens, as shares of what is usual. */
const DIFFERS = { aim: 0.17, speed: 0.16, opens: 0.45 };
/** How much less smoke there is in the thinnest stretch of a breath, and how many stretches go by in a second. */
const UNEVEN = { by: 0.75, perSecond: 6.5 };
/** How soon the first of them have formed, in seconds, and how fast they give way to others, per second. */
const FORMS = { from: 0.01, to: 0.1 };
const CHANGES = 1.6;

/** How one breath is blown. */
interface Blow {
  /** Radians to the side, and up. */
  aside: number;
  up: number;
  speed: number;
  opens: number;
  /** How far round the roll starts, in radians. */
  rolled: number;
  /** Where in the pattern of thick and thin stretches it is. */
  stretch: number;
}

/** How much smoke there is in a breath, from 0 to 1 or more if it is thicker than usual, and how wide it opens, as a share of what is usual. */
export interface Puffed { strength: number; wide: number }

/** What leaves his lips at one moment. */
export interface Mouthful {
  lips: Vector3;
  velocity: Vector3;
  /** How fast it goes against `velocity`, as nothing is ever blown evenly. */
  speed: number;
  /** Across it to the side, and up. */
  side: Vector3;
  up: Vector3;
  /** How wide it opens, as a share of what is usual. */
  opens: number;
  /** How far round it is rolled up, in radians. */
  rolled: number;
  /** When it was let go, in seconds since the first. */
  at: number;
  /** How much smoke there is in it, from 0 to 1. */
  strength: number;
}

/** Points in a mouthful that the jet carries along. */
export interface Carried {
  places: Vector3[];
  velocities: Vector3[];
  /** Which way each point goes as the jet opens up. */
  outwards: Vector3[];
  age: number;
  /** How far it has come, in metres. */
  gone: number;
}

/** A breath on its way: what comes off his lips each moment, and how the air slows it down, opens it up and turns it over. */
export class Jet {
  private readonly random = createRandom(23);
  private readonly eddies = TURNS.map((_, i) => new Eddies(90 + i * 3));
  private clock = 0;
  private due = 0;
  /** The breath he is letting out. */
  private blow: Blow | null = null;

  /** What is breathed out in so many `seconds`: `velocity` is how it leaves the lips. Both ends of where the lips were are told, or it would come in steps. */
  breathe(seconds: number, [before, now]: readonly [Vector3, Vector3], velocity: Vector3, { strength, wide }: Puffed): Mouthful[] {
    const mouthfuls: Mouthful[] = [];
    this.due += seconds * PER_SECOND;
    for (; this.due >= 1; this.due--) {
      const ago = Math.min(1, (this.due - 1) / (seconds * PER_SECOND));
      const isFirst = !this.blow;
      this.blow ??= this.anotherBlow();
      mouthfuls.push(mouthfulOf({ ...this.blow, opens: this.blow.opens * wide }, now.clone().lerp(before, ago), velocity, isFirst ? 0 : strength, this.clock - ago * seconds));
    }
    return mouthfuls;
  }

  endBreath(): void {
    [this.due, this.blow] = [0, null];
  }

  advance(seconds: number): void {
    this.clock += seconds;
  }

  /** Has the air take them along for so many `seconds`. */
  carry(carried: Carried, seconds: number, stirs: Stirs): void {
    const { places, velocities, outwards } = carried;
    carried.age += seconds;
    const formed = eased(FORMS.from, FORMS.to, carried.age);
    const later = this.clock * CHANGES;
    // Whoever moves through it takes all of the mouthful along.
    const middle = places.length >> 1;
    const pushed = PUSHED.copy(velocities[middle]!);
    stirs(places[middle]!, pushed, seconds);
    pushed.sub(velocities[middle]!);
    carried.gone += velocities[middle]!.distanceTo(BREEZE) * seconds;
    for (let i = 0; i < places.length; i++) {
      const [at, velocity] = [places[i]!, velocities[i]!.add(pushed)];
      const fast = velocity.distanceTo(BREEZE);
      velocity.lerp(BREEZE, 1 - 1 / (1 + JET.slows * fast * seconds + 0.5 * seconds));
      const flow = FLOW.copy(velocity).addScaledVector(outwards[i]!, JET.spreads * fast);
      flow.y += JET.rises * eased(0.1, 0.8, carried.age);
      for (let k = 0; k < TURNS.length; k++) {
        const { size, share, still } = TURNS[k]!;
        this.eddies[k]!.stir(flow, at.x / size, at.y / size + later, at.z / size, formed * (share * fast + still));
      }
      at.addScaledVector(flow, seconds);
    }
  }

  /** Nobody blows the same way twice. */
  private anotherBlow(): Blow {
    const either = (most: number) => (this.random() * 2 - 1) * most;
    return { aside: either(DIFFERS.aim), up: either(DIFFERS.aim), speed: 1 + either(DIFFERS.speed), opens: 1 + either(DIFFERS.opens), rolled: this.random() * 2 * Math.PI, stretch: this.random() * 100 };
  }
}

const UP = new Vector3(0, 1, 0);
const [PUSHED, FLOW] = [new Vector3(), new Vector3()];

/** Not even one breath is even. */
function mouthfulOf(blow: Blow, lips: Vector3, blown: Vector3, full: number, at: number): Mouthful {
  const velocity = blown.clone().applyAxisAngle(UP, blow.aside);
  const side = new Vector3().crossVectors(UP, velocity).normalize();
  velocity.applyAxisAngle(side, -blow.up);
  const up = velocity.clone().normalize().cross(side);
  const stretch = blow.stretch + at * UNEVEN.perSecond;
  const strength = full * (1 - UNEVEN.by * clamp(0.5 - 0.9 * noise3(stretch, 7, 5), 0, 1));
  const speed = blow.speed * (0.92 + 0.22 * noise3(stretch, 0, 5));
  return { lips, velocity, speed, side, up, opens: blow.opens, rolled: blow.rolled, at, strength };
}
