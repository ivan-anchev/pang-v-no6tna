import { Vector3 } from 'three';
import { vec4 } from 'three/tsl';
import { BREEZE } from './in-the-air';
import type { Colour } from './puffs';
import { Slivers } from './slivers';

const MOST = 120;
/** Half as thick as one is, and how long the shortest is and how much longer the longest, in metres. */
const [RADIUS, LONG] = [0.0002, { least: 0.005, more: 0.016 }];
/** How quickly the air has one going along with it, per second, how fast it sinks, in metres a second, and how fast it turns over, in radians a second. */
const [DRAG, SINKS, TUMBLES] = [7, 0.12, 14];
/** For how many seconds one is to be seen, at the least and at the most. */
const LASTS = [0.35, 0.9] as const;
/** How much of the sun one throws back, for its colour. */
const CATCHES = 1.5;

interface Fibre {
  at: Vector3;
  velocity: Vector3;
  /** From one end to the other, and what it turns round. */
  along: Vector3;
  axis: Vector3;
  colour: Colour;
  age: number;
  life: number;
}

/** Fibres knocked out of cloth, which tumble and catch the sun as they do. */
export class Lint {
  readonly object = new Slivers(MOST, ({ own }) => vec4(own.rgb.mul(own.a), own.a.mul(0.6)));
  private fibres: Fibre[] = [];

  constructor(private readonly random: () => number) {
    this.object.name = 'lint';
  }

  add(at: Vector3, velocity: Vector3, colour: Colour): void {
    if (this.fibres.length >= MOST) return;
    const anyWay = () => new Vector3(this.random() - 0.5, this.random() - 0.5, this.random() - 0.5).normalize();
    const along = anyWay().multiplyScalar(LONG.least + LONG.more * this.random() ** 2);
    this.fibres.push({ at: at.clone(), velocity: velocity.clone(), along, axis: anyWay(), colour, age: 0, life: LASTS[0] + (LASTS[1] - LASTS[0]) * this.random() });
  }

  clear(): void {
    this.fibres = [];
    this.object.show(0);
  }

  advance(seconds: number): void {
    this.fibres = this.fibres.filter(({ age, life }) => age + seconds < life);
    this.fibres.forEach((fibre, i) => {
      const { at, velocity, along, axis, colour, life } = fibre;
      fibre.age += seconds;
      velocity.lerp(BREEZE, 1 - Math.exp(-DRAG * seconds));
      at.addScaledVector(velocity, seconds);
      at.y -= SINKS * seconds;
      along.applyAxisAngle(axis, TUMBLES * seconds);
      // Across the sun it is bright, and end on there is next to nothing of it.
      const bright = CATCHES * (0.35 + 0.65 * (Math.abs(along.x) + Math.abs(along.y)) / (along.length() * Math.SQRT2));
      this.object.put(i, at, along, { radius: RADIUS, waist: 1, own: [colour[0] * bright, colour[1] * bright, colour[2] * bright, 1 - (fibre.age / life) ** 2] });
    });
    this.object.show(this.fibres.length);
  }
}
