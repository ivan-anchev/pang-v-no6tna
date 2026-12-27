import { Group, Vector3, type Object3D } from 'three';
import { createRandom } from '../geometry/noise';
import type { Zone } from '../fight/presence';
import type { Vec3 } from '../geometry/sdf';
import type { Happening } from '../match/happenings';
import { Bursts } from './bursts';
import { Puffs, type Colour, type PuffLook } from './puffs';

/** What comes up from the paving when somebody lands on it. */
const DUST: PuffLook = {
  most: 90, drag: 3.6, rises: -0.012, wanders: 0.03, lasts: [0.9, 2.1],
  size: { from: 0.05, grows: 0.24, perSecond: 1.7 }, high: 0.4, colour: [0.62, 0.59, 0.54], opacity: 0.17,
};
/** How fast something has to come down for the dust to rise, in metres a second, and how many puffs each metre a second more is good for. Above `most` it rolls out no faster, however hard he lands: it is dust and not a blast. */
const RAISES = { from: 0.5, perSpeed: 4, most: 8 };

/** A man as the air knows him: how wet he is, from 0 to 1, and what colour he wears where. */
export interface Struck { wet: number; wears: (zone: Zone) => Colour }

/** Everything the fight throws into the air: what a blow knocks off a man, and the dust of the square. */
export class Air {
  readonly object: Object3D;
  private readonly random = createRandom(61);
  private readonly dust = new Puffs(DUST, this.random);
  private readonly bursts = new Bursts(this.random);

  constructor() {
    this.object = new Group().add(this.dust.object, this.bursts.object);
  }

  clear(): void {
    this.dust.clear();
    this.bursts.clear();
  }

  advance(seconds: number): void {
    this.dust.advance(seconds);
    this.dust.show();
    this.bursts.advance(seconds);
  }

  /** A blow has got to somebody. A man who was thrown raises dust instead, as he comes down. */
  strike(news: Extract<Happening, { what: 'landed' | 'guarded' | 'knocked-out' }>, { wet, wears }: Struck): void {
    if (!('force' in news)) return;
    if (news.what === 'guarded') this.bursts.guard(news, wears(news.zone));
    else this.bursts.land(news, news.what === 'landed' ? news.force : 'last', wet, wears(news.zone));
  }

  /** Somebody, or a foot of his, has come down on the paving. */
  comeDown(news: Extract<Happening, { what: 'came-down' | 'hit-the-floor' }>): void {
    if (news.what === 'came-down') this.raise(news.at, news.speed, 0.14);
    else this.raise(news.at, news.speed * (news.zone === 'chest' || news.zone === 'belly' ? 2.2 : 1), 0.2);
  }

  /** Dust rolls out along the floor from under whatever came down there. */
  private raise([x, , z]: Vec3, speed: number, reach: number): void {
    const puffs = Math.min(12, Math.round((speed - RAISES.from) * RAISES.perSpeed));
    for (let i = 0; i < puffs; i++) {
      const round = this.random() * Math.PI * 2;
      const out = new Vector3(Math.cos(round), 0.04 + 0.08 * this.random(), Math.sin(round) * 0.7);
      this.dust.add(new Vector3(x, 0.03, z).addScaledVector(out, reach * this.random()), out.multiplyScalar(0.35 + 0.22 * Math.min(speed, RAISES.most) * this.random()), { thick: Math.min(1, 0.35 + speed / 5) });
    }
  }
}
