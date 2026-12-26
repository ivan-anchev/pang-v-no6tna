import { Group, Vector3, type Object3D } from 'three';
import type { Force } from '../fight/presence';
import type { Vec3 } from '../geometry/sdf';
import type { Blow } from '../match/match';
import { Drops } from './drops';
import { Puffs, type PuffLook } from './puffs';

/** What is beaten out of cloth: a little sunlit dust, never so much that it hides who has been hit, and gone soon. */
const DUST: PuffLook = {
  most: 60, drag: 8, rises: -0.05, wanders: 0.02, lasts: [0.28, 0.8],
  size: { from: 0.04, grows: 0.15, perSecond: 7 }, high: 1, colour: [0.95, 0.93, 0.89], opacity: 0.55,
};
/** The finest of what flies off a wet face, too small to see one by one. Water throws back more of the sun than anything dry does. */
const SPRAY: PuffLook = {
  most: 60, drag: 7, rises: -0.18, wanders: 0.01, lasts: [0.1, 0.26],
  size: { from: 0.04, grows: 0.2, perSecond: 12 }, high: 1, colour: [1.3, 1.5, 1.72], opacity: 0.36,
};
/** What a guard gives off: little, dull, and gone almost at once. */
const CHAFF: PuffLook = {
  most: 40, drag: 9, rises: -0.04, wanders: 0.01, lasts: [0.24, 0.5],
  size: { from: 0.04, grows: 0.1, perSecond: 8 }, high: 1, colour: [0.8, 0.77, 0.72], opacity: 0.78,
};

/** The water a blow throws off, here a blow to the face: drops, of a man who is dry and how many more of one who is wet through, puffs of spray, how fast the fastest go, in metres a second, and how much of the blow's own way they take: off his face they fly on, and off his chest they come back. */
interface Splash { dry: number; wet: number; puffs: number; speed: number; along: number }
const SPLASH: Record<Force | 'last', Splash> = {
  light: { dry: 190, wet: 70, puffs: 9, speed: 4.6, along: 1 },
  medium: { dry: 340, wet: 140, puffs: 12, speed: 6, along: 1 },
  heavy: { dry: 560, wet: 240, puffs: 16, speed: 7.5, along: 1 },
  last: { dry: 950, wet: 250, puffs: 28, speed: 9, along: 1 },
};
/** What one to his body or his legs beats out of his clothes, and how fast. */
const BEATEN: Record<Force | 'last', { puffs: number; speed: number }> = {
  light: { puffs: 6, speed: 1.4 },
  medium: { puffs: 12, speed: 2.4 },
  heavy: { puffs: 24, speed: 3.4 },
  last: { puffs: 17, speed: 4.4 },
};
/** The sweat it shakes off him with that. */
const SHAKEN: Record<Force | 'last', Splash> = {
  light: { dry: 70, wet: 40, puffs: 0, speed: 3.4, along: -0.3 },
  medium: { dry: 200, wet: 120, puffs: 2, speed: 4.6, along: -0.3 },
  heavy: { dry: 400, wet: 200, puffs: 5, speed: 6.6, along: -0.3 },
  last: { dry: 440, wet: 180, puffs: 8, speed: 7.6, along: -0.3 },
};
/** And what a guard gives off. */
const BRUSHED: Record<Force, { puffs: number; speed: number }> = { light: { puffs: 8, speed: 1 }, medium: { puffs: 13, speed: 1.4 }, heavy: { puffs: 20, speed: 1.7 } };

/** Half as thick as a drop is, in metres. Most are fine, and a few are what he had in his mouth. */
const DROP = { least: 0.0007, more: 0.0032 };
/** How far round where a blow lands it all comes from, in metres: from all of a head, and out from behind a fist. */
const ROUND = { head: 0.11, fist: 0.12 };
/** How much of the dust comes out on the side the match is filmed from. What goes the other way is hidden behind the men. */
const THIS_SIDE = 0.8;
/** How much nearer than where a fist lands it is first seen, in metres: arms and fists are in front of that. */
const NEARER = 0.1;

/** What a blow throws into the air where it lands: sweat and spit off a face, dust out of clothes, and next to nothing off a guard. */
export class Bursts {
  readonly object: Object3D;
  private readonly dust: Puffs;
  private readonly spray: Puffs;
  private readonly chaff: Puffs;
  private readonly drops = new Drops();

  constructor(private readonly random: () => number) {
    [this.dust, this.spray, this.chaff] = [new Puffs(DUST, random), new Puffs(SPRAY, random), new Puffs(CHAFF, random)];
    this.object = new Group().add(this.dust.object, this.spray.object, this.chaff.object, this.drops.object);
  }

  clear(): void {
    for (const each of [this.dust, this.spray, this.chaff, this.drops]) each.clear();
  }

  advance(seconds: number): void {
    for (const puffs of [this.dust, this.spray, this.chaff]) {
      puffs.advance(seconds);
      puffs.show();
    }
    this.drops.advance(seconds);
  }

  /** `wet` is how wet he is who has been hit, from 0 to 1. */
  land(blow: Blow, force: Force | 'last', wet: number): void {
    if (blow.zone === 'head') this.splash(blow, SPLASH[force], wet);
    else {
      this.beat(this.dust, blow, BEATEN[force]);
      this.splash(blow, SHAKEN[force], wet);
    }
  }

  guard(blow: Blow): void {
    this.beat(this.chaff, blow, BRUSHED[blow.force]);
  }

  /** Sweat and spit spread out like a fan. The fastest go straightest. */
  private splash({ at, way }: Blow, { dry, wet: more, puffs, speed, along }: Splash, wet: number): void {
    const flyOff = (fast: number) => new Vector3(...way).multiplyScalar(along).addScaledVector(this.anyWay(), 1.7 - 0.95 * fast).add(new Vector3(0, 0.22, 0)).normalize().multiplyScalar(speed * (0.15 + 0.85 * fast));
    for (let i = 0; i < dry + more * wet; i++) {
      const thick = this.random() ** 7;
      this.drops.add(this.near(at, ROUND.head), flyOff(this.random()), DROP.least + DROP.more * thick, this.random() * 100);
    }
    for (let i = 0; i < puffs; i++) this.spray.add(this.near(at, ROUND.head), flyOff(this.random()), { thick: 0.7 + 0.3 * wet });
  }

  /** It is driven out sideways all round where the blow lands, and some of it back at whoever threw it. */
  private beat(out: Puffs, { at, way }: Blow, { puffs, speed }: { puffs: number; speed: number }): void {
    const along = new Vector3(...way);
    for (let i = 0; i < puffs; i++) {
      const aside = this.anyWay().projectOnPlane(along).normalize();
      if (this.random() < THIS_SIDE) aside.z = Math.abs(aside.z);
      out.add(new Vector3(...at).add(new Vector3(0, 0, NEARER)).addScaledVector(aside, ROUND.fist * this.random()), aside.addScaledVector(along, 0.35 - 0.8 * this.random()).multiplyScalar(speed * (0.25 + 0.75 * this.random())));
    }
  }

  private near(at: Vec3, by: number): Vector3 {
    return new Vector3(...at).addScaledVector(this.anyWay(), by);
  }

  /** Up to one metre long. */
  private anyWay(): Vector3 {
    const eitherWay = () => this.random() * 2 - 1;
    return new Vector3(eitherWay(), eitherWay(), eitherWay()).clampLength(0, 1);
  }
}
