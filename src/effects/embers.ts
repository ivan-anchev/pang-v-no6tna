import { Vector3 } from 'three';
import { mix, vec3, vec4 } from 'three/tsl';
import { lerp } from '../geometry/sdf';
import { BREEZE } from './in-the-air';
import { Slivers } from './slivers';

const MOST = 90;
/** What the smallest are like and what the biggest: half as thick as one is, in metres, how quickly the air has it going along with it, per second, how fast it falls, in metres a second each second, and for how many seconds it glows. A big one is too heavy for the air to hold up. */
const [SMALL, BIG] = [{ radius: 0.0014, drag: 2.6, falls: 3.4, lasts: 0.4 }, { radius: 0.0034, drag: 0.9, falls: 9.2, lasts: 1.5 }];
/** By how much one may last longer or shorter than another as big, as a share. */
const LASTS = 0.5;
/** How much of its speed one still has after it has bounced off the stone, up and along. The next time it touches that it is out. */
const BOUNCES = { up: 0.42, along: 0.6 };
/** For how long the film is open, in seconds: what glows leaves a line that long. */
const OPEN = 0.012;

interface Spark {
  at: Vector3;
  velocity: Vector3;
  /** From 0 for the smallest to 1 for the biggest. */
  size: number;
  hasBounced: boolean;
  age: number;
  life: number;
}

/** Bits of burning leaf that a blow sends flying: they fly, fall, bounce off the stone, and go from yellow to a dull red before they are out. */
export class Embers {
  /** How hot one is, from 0 to 1, is all it is told. */
  readonly object = new Slivers(MOST, ({ own }) => vec4(mix(vec3(3, 0.24, 0.004), vec3(6, 0.85, 0.02), own.x).mul(own.y), own.y));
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
    const size = this.random() ** 3;
    this.sparks.push({ at: at.clone(), velocity: velocity.clone(), size, hasBounced: false, age: 0, life: lerp(SMALL.lasts, BIG.lasts, size) * (1 + LASTS * (this.random() * 2 - 1)) });
  }

  advance(seconds: number): void {
    this.sparks.forEach((spark) => this.fly(spark, seconds));
    this.sparks = this.sparks.filter(({ at, age, life }) => age < life && at.y > 0);
    this.sparks.forEach(({ at, velocity, size, age, life }, i) => {
      const left = 1 - age / life;
      this.object.put(i, at, this.line.copy(velocity).multiplyScalar(-OPEN), { radius: lerp(SMALL.radius, BIG.radius, size), waist: 1, own: [left ** 1.5, Math.min(1, left * 7), 0, 0] });
    });
    this.object.show(this.sparks.length);
  }

  private fly(spark: Spark, seconds: number): void {
    const { at, velocity, size } = spark;
    spark.age += seconds;
    velocity.lerp(BREEZE, 1 - Math.exp(-lerp(SMALL.drag, BIG.drag, size) * seconds));
    velocity.y -= lerp(SMALL.falls, BIG.falls, size) * seconds;
    at.addScaledVector(velocity, seconds);
    if (at.y > 0 || spark.hasBounced) return;
    spark.hasBounced = true;
    at.y *= -BOUNCES.up;
    velocity.multiply(new Vector3(BOUNCES.along, -BOUNCES.up, BOUNCES.along));
  }
}
