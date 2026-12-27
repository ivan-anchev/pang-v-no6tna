import { Vector3 } from 'three';
import { mix, vec3, vec4 } from 'three/tsl';
import { BREEZE } from './in-the-air';
import { Slivers } from './slivers';

const MOST = 90;
/** Half as thick as the smallest is, and how much thicker the biggest, in metres. */
const [RADIUS, THICKER] = [0.0005, 0.0013];
/** How quickly the air has one going along with it, per second, and how fast it falls, in metres a second each second. */
const [DRAG, FALLS] = [2.6, 3.4];
/** For how many seconds one glows, at the least and at the most. */
const LASTS = [0.18, 0.9] as const;
/** For how long the film is open, in seconds: what glows leaves a line that long. */
const OPEN = 0.012;

interface Spark {
  at: Vector3;
  velocity: Vector3;
  radius: number;
  age: number;
  life: number;
}

/** Bits of burning leaf that a blow sends flying: they fly, fall, and go from yellow to a dull red before they are out. */
export class Embers {
  /** How hot one is, from 0 to 1, is all it is told. */
  readonly object = new Slivers(MOST, ({ own }) => vec4(mix(vec3(1.4, 0.12, 0.01), vec3(9, 2.7, 0.3), own.x).mul(own.y), own.y));
  private sparks: Spark[] = [];
  private readonly line = new Vector3();

  constructor(private readonly random: () => number) {
    this.object.name = 'embers';
  }

  clear(): void {
    this.sparks = [];
    this.object.show(0);
  }

  add(at: Vector3, velocity: Vector3): void {
    if (this.sparks.length >= MOST) return;
    this.sparks.push({ at: at.clone(), velocity: velocity.clone(), radius: RADIUS + THICKER * this.random() ** 3, age: 0, life: LASTS[0] + (LASTS[1] - LASTS[0]) * this.random() });
  }

  advance(seconds: number): void {
    this.sparks = this.sparks.filter(({ age, life }) => age + seconds < life);
    this.sparks.forEach((spark, i) => {
      const { at, velocity, radius, life } = spark;
      spark.age += seconds;
      velocity.lerp(BREEZE, 1 - Math.exp(-DRAG * seconds));
      velocity.y -= FALLS * seconds;
      at.addScaledVector(velocity, seconds);
      const left = 1 - spark.age / life;
      this.object.put(i, at, this.line.copy(velocity).multiplyScalar(-OPEN), { radius, waist: 1, own: [left ** 1.5, Math.min(1, left * 3), 0, 0] });
    });
    this.object.show(this.sparks.length);
  }
}
