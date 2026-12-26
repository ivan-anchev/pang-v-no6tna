import { Group, Vector3, type Object3D } from 'three';
import type { Force } from '../fight/presence';
import { createRandom } from '../geometry/noise';
import type { Vec3 } from '../geometry/sdf';
import type { Happening } from '../match/happenings';
import type { Blow } from '../match/match';
import { Drops } from './drops';
import { Puffs, type PuffLook } from './puffs';

/** What comes up from the paving when somebody lands on it. */
const DUST: PuffLook = {
  most: 90, drag: 3.6, rises: -0.012, wanders: 0.03, lasts: [0.9, 2.1],
  size: { from: 0.05, grows: 0.24, perSecond: 1.7 }, high: 0.4, colour: [0.62, 0.59, 0.54], opacity: 0.17,
};
/** What is beaten out of cloth. */
const LINT: PuffLook = {
  most: 50, drag: 5.5, rises: -0.03, wanders: 0.02, lasts: [0.5, 1.1],
  size: { from: 0.025, grows: 0.11, perSecond: 3.5 }, high: 1, colour: [0.66, 0.68, 0.7], opacity: 0.18,
};
/** The finest of what flies off a wet face, too small to see one by one. */
const MIST: PuffLook = {
  most: 40, drag: 5, rises: -0.1, wanders: 0.01, lasts: [0.28, 0.6],
  size: { from: 0.018, grows: 0.12, perSecond: 6 }, high: 1, colour: [0.68, 0.74, 0.84], opacity: 0.13,
};

/** How many drops a blow to the face throws off a man who is dry, and how many more when he is wet through, and how fast, in metres a second. */
const SPRAY: Record<Force | 'last', { dry: number; wet: number; speed: number; mist: number }> = {
  light: { dry: 3, wet: 10, speed: 2.1, mist: 1 },
  medium: { dry: 6, wet: 18, speed: 2.9, mist: 2 },
  heavy: { dry: 9, wet: 26, speed: 3.6, mist: 4 },
  last: { dry: 26, wet: 34, speed: 4.4, mist: 9 },
};
const LINT_OF: Record<Force, number> = { light: 2, medium: 4, heavy: 6 };
/** How fast something has to come down for the dust to rise, in metres a second, and how many puffs each metre a second more is good for. */
const RAISES = { from: 0.5, perSpeed: 4 };

/** Everything the fight throws into the air: dust, lint and sweat. */
export class Air {
  readonly object: Object3D;
  private readonly random = createRandom(61);
  private readonly dust = new Puffs(DUST, this.random);
  private readonly lint = new Puffs(LINT, this.random);
  private readonly mist = new Puffs(MIST, this.random);
  private readonly drops = new Drops();

  constructor() {
    this.object = new Group().add(this.dust.object, this.lint.object, this.mist.object, this.drops.object);
  }

  clear(): void {
    for (const each of [this.dust, this.lint, this.mist, this.drops]) each.clear();
  }

  advance(seconds: number): void {
    for (const puffs of [this.dust, this.lint, this.mist]) {
      puffs.advance(seconds);
      puffs.show();
    }
    this.drops.advance(seconds);
  }

  /** `wet` is how wet he is who has been hit, from 0 to 1. */
  stir(news: Happening, wet: number): void {
    switch (news.what) {
      case 'landed': return news.zone === 'head' ? this.spray(news, SPRAY[news.force], wet) : this.beat(news, LINT_OF[news.force]);
      case 'guarded': return this.beat(news, LINT_OF[news.force] / 2);
      case 'knocked-out': return news.zone === 'head' ? this.spray(news, SPRAY.last, wet) : this.beat(news, LINT_OF.heavy);
      case 'came-down': return this.raise(news.at, news.speed, 0.14);
      case 'hit-the-floor': return this.raise(news.at, news.speed * (news.zone === 'chest' || news.zone === 'belly' ? 2.2 : 1), 0.2);
    }
  }

  /** Sweat and spit fly on the way the blow was going, spread out like a fan, and up. */
  private spray({ at, way }: Blow, { dry, wet: more, speed, mist }: (typeof SPRAY)[keyof typeof SPRAY], wet: number): void {
    const [from, along] = [new Vector3(...at), new Vector3(...way)];
    for (let i = 0; i < dry + more * wet; i++) {
      const fast = speed * (0.35 + 0.95 * this.random() ** 1.6);
      const velocity = along.clone().multiplyScalar(0.75).add(this.anyWay(0.85)).add(new Vector3(0, 0.28, 0)).normalize().multiplyScalar(fast);
      this.drops.add(from.clone().add(this.anyWay(0.055)).addScaledVector(along, 0.02), velocity, 0.0009 + 0.0015 * this.random() ** 2, this.random() * 100);
    }
    for (let i = 0; i < mist; i++) this.mist.add(from.clone().add(this.anyWay(0.05)), along.clone().multiplyScalar(speed * 0.4 * this.random()).add(this.anyWay(0.7)), { thick: 0.5 + 0.5 * wet });
  }

  private beat({ at, way }: Blow, puffs: number): void {
    for (let i = 0; i < puffs; i++) this.lint.add(new Vector3(...at).add(this.anyWay(0.05)), new Vector3(...way).multiplyScalar(-0.35).add(this.anyWay(0.7)));
  }

  /** Dust rolls out along the floor from under whatever came down there. */
  private raise([x, , z]: Vec3, speed: number, reach: number): void {
    const puffs = Math.min(12, Math.round((speed - RAISES.from) * RAISES.perSpeed));
    for (let i = 0; i < puffs; i++) {
      const round = this.random() * Math.PI * 2;
      const out = new Vector3(Math.cos(round), 0.04 + 0.08 * this.random(), Math.sin(round) * 0.7);
      this.dust.add(new Vector3(x, 0.03, z).addScaledVector(out, reach * this.random()), out.multiplyScalar(0.35 + 0.22 * speed * this.random()), { thick: Math.min(1, 0.35 + speed / 5) });
    }
  }

  private anyWay(by: number): Vector3 {
    return new Vector3(this.random() - 0.5, this.random() - 0.5, this.random() - 0.5).multiplyScalar(2 * by);
  }
}
