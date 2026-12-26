import { Vector3 } from 'three';
import { cameraViewMatrix, float, mix, normalize, smoothstep, vec3, vec4 } from 'three/tsl';
import type { Node } from 'three/webgpu';
import { SUN } from '../stage/kostnitsa/taken';
import { Slivers, type Spot } from './slivers';

const MOST = 5200;
/** How fast they fall, in metres a second each second, and how quickly air stops one that is a millimetre thick, per second. It stops a finer one sooner. */
const [GRAVITY, DRAG] = [9.8, 3.4];
/** For how much of each picture the camera's eye is open. A drop is as long in the picture as it flies in that, so in slow motion it is a bead. */
const SHUTTER = 0.2;
/** How long the finest are to be seen, and the thickest, in seconds, and for how much of that they go on fading. */
const LASTS = { fine: 0.2, thick: 0.55, fades: 0.45 };
/** Between two beads of a thread there is this much of their thickness left, less and less until it breaks. Drawn out further than this, in metres, it breaks at once. */
const [WAIST, STRETCHES] = [0.55, 0.022];

/** How it starts out. Once it flies, its vectors are its own. */
export interface Drop {
  at: Vector3;
  /** In metres a second. */
  velocity: Vector3;
  /** Half as thick as it is, in metres. */
  radius: number;
  /** From 0 to 1: how it is turned, and so how much of the sun it throws back. */
  seed: number;
}

interface Flying extends Drop {
  age: number;
  /** How long it is to be seen, in seconds. */
  life: number;
  /** The next bead of the same thread, and how long that holds, in seconds. */
  thread?: { next: Flying; holds: number };
}

/** Sweat and spit in the air: clear drops, most of them too fine to see one by one, and threads that break up into beads. */
export class Drops {
  readonly object = new Slivers(MOST, water);
  private drops: Flying[] = [];
  private readonly reach = new Vector3();

  constructor() {
    this.object.name = 'sweat';
  }

  add(drop: Drop): void {
    this.fly(drop);
  }

  /** Beads in a row that hang together for `holds` seconds. */
  addThread(beads: readonly Drop[], holds: number): void {
    beads.reduce<Flying | null>((last, bead) => {
      const next = this.fly(bead);
      // It breaks in one place after another.
      if (last) last.thread = { next, holds: holds * (0.6 + 0.8 * bead.seed) };
      return next;
    }, null);
  }

  clear(): void {
    this.drops = [];
    this.object.show(0);
  }

  /** Lets them fly for so many seconds, and has the next picture show them. */
  advance(seconds: number): void {
    this.drops = this.drops.filter(({ at, age, life }) => at.y > 0 && age + seconds < life);
    for (const drop of this.drops) {
      drop.age += seconds;
      drop.velocity.y -= GRAVITY * seconds;
      drop.velocity.multiplyScalar(Math.exp((-DRAG * 0.0005 * seconds) / drop.radius));
      drop.at.addScaledVector(drop.velocity, seconds);
    }
    this.drops.forEach((drop, i) => {
      const { at, velocity, radius, seed, age, life, thread } = drop;
      const holds = thread && age < thread.holds && at.distanceTo(thread.next.at) < STRETCHES;
      if (holds) this.reach.subVectors(thread.next.at, at);
      else this.reach.copy(velocity).multiplyScalar(seconds * SHUTTER);
      const there = Math.min(1, (1 - age / life) / LASTS.fades);
      this.object.put(i, at, this.reach, { radius, waist: holds ? WAIST * (1 - age / thread.holds) : 1, own: [seed, there, holds ? 0 : 1, 0] });
    });
    this.object.show(this.drops.length);
  }

  private fly({ at, velocity, radius, seed }: Drop): Flying {
    const drop = { at, velocity, radius, seed, age: 0, life: Math.min(LASTS.thick, LASTS.fine + radius * 200) };
    if (this.drops.length < MOST) this.drops.push(drop);
    return drop;
  }
}

/** Clear water shows what is behind it, bent away round its edge, which so is darker. */
const WATER = { shade: [0.1, 0.14, 0.2], middle: 0.06, edge: 0.75 } as const;
/** The sun in it: one small hard glint where it is thrown back, and across from there the light that came through. */
const [GLINT, THROUGH] = [[34, 32, 28], [1.5, 1.45, 1.35]] as const;
/** What a drop shines with that is too small to have a glint of its own: every other one, and how much more one in many. The rest are only a little darker than what is behind them. */
const TWINKLE = { half: 0.95, few: 7 };
/** From how many pixels to how many half its thickness takes for the glint to be a spot of its own. */
const SPOT_SHOWS = { from: 1, to: 2.4 };

function water({ facing, pixels, along, slender, own }: Spot): Node<'vec4'> {
  const sun = cameraViewMatrix.transformDirection(vec3(...SUN.towards.toArray()));
  const halfway = normalize(sun.add(vec3(0, 0, 1)));
  const spot = smoothstep(0.972, 0.99, facing.dot(halfway));
  const through = smoothstep(0.35, 0.8, facing.xy.dot(normalize(sun.xy).negate()));
  const [seed, there, flies] = [own.x, own.y, own.z];
  // What light there is of one that flies is spread over its way, most of it where it was half way.
  const blurred = mix(float(1), along.mul(2).sub(1).pow(2).oneMinus().max(0.05).div(slender.mul(0.25).add(1)), flies.mul(smoothstep(0.3, 1.5, slender)));
  // Few of the finest are turned so that they flash.
  const flashes = seed.pow(9).mul(TWINKLE.few).add(smoothstep(0.35, 0.8, seed).mul(TWINKLE.half));
  const alone = smoothstep(SPOT_SHOWS.from, SPOT_SHOWS.to, pixels);
  const light = vec3(...GLINT).mul(spot).add(vec3(...THROUGH).mul(through)).mul(alone).add(vec3(1, 0.96, 0.88).mul(flashes.mul(alone.oneMinus())));
  const hides = smoothstep(0.35, 1, facing.z.oneMinus()).mul(WATER.edge).add(WATER.middle);
  return vec4(vec3(...WATER.shade).mul(hides).add(light), hides).mul(there).mul(blurred);
}
