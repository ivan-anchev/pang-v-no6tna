import { Group, Vector3, type Object3D } from 'three';
import { createRandom } from '../geometry/noise';
import type { Zone } from '../fight/presence';
import type { Vec3 } from '../geometry/sdf';
import type { Happening } from '../match/happenings';
import { Bursts } from './bursts';
import { Puffs, type Colour, type PuffLook } from './puffs';

/** What comes up from the paving under a foot, or an arm or a leg or a head that hits it. */
const DUST: PuffLook = {
  most: 90, drag: 3.6, rises: -0.012, wanders: 0.03, lasts: [0.9, 2.1],
  size: { from: 0.05, grows: 0.24, perSecond: 1.7 }, high: 0.4, colour: [0.62, 0.59, 0.54], opacity: 0.17,
};
/** How fast something has to come down for the dust to rise, in metres a second, and how many puffs each metre a second more is good for. Above `most` it rolls out no faster, however hard he lands: it is dust and not a blast. */
const RAISES = { from: 0.5, perSpeed: 4, most: 8 };

/** What rolls out from under his back, comes up all round him and thins out. It is paler than the paving, or nobody could tell it from that. None of it lies on him, not even where he lies on the floor himself. */
const BILLOWS: PuffLook = {
  most: 200, drag: 3.2, rises: 0.13, wanders: 0.04, lasts: [0.8, 1.7],
  size: { from: 0.08, grows: 0.36, perSecond: 1.7 }, high: 0.7, colour: [0.95, 0.9, 0.82], opacity: 0.15, round: { from: 0.2, all: 0.9, stands: [0.006, 0.03] },
};
/** It comes out all round him, so far from the middle of what came down, in metres: his back covers the rest. From `hardAt` metres a second on there is no more of it, and it goes no faster. */
const BACK = { puffs: 36, long: 0.34, wide: 0.24, hardAt: 3.6 };

/** How many puffs each of his places that slide is good for each time it is told, from `hardAt` metres a second on. */
const SCRAPED = { puffs: 6, hardAt: 1.6 };

/** A man as the air knows him: how wet he is, from 0 to 1, and what colour he wears where. */
export interface Struck { wet: number; wears: (zone: Zone) => Colour }

/** Everything the fight throws into the air: what a blow knocks off a man, and the dust of the square. */
export class Air {
  readonly object: Object3D;
  private readonly random = createRandom(61);
  private readonly dust = new Puffs(DUST, this.random);
  private readonly billows = new Puffs(BILLOWS, this.random);
  private readonly bursts = new Bursts(this.random);

  constructor() {
    this.object = new Group().add(this.dust.object, this.billows.object, this.bursts.object);
  }

  clear(): void {
    this.dust.clear();
    this.billows.clear();
    this.bursts.clear();
  }

  advance(seconds: number): void {
    for (const each of [this.dust, this.billows]) {
      each.advance(seconds);
      each.show();
    }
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
    else if (news.zone === 'chest' || news.zone === 'belly') this.billow(news.at, news.speed);
    else this.raise(news.at, news.speed, 0.2);
  }

  /** Dust comes out from under a man who slides over the paving there, and hangs where he has been. */
  scrape({ at: [x, , z], speed }: Extract<Happening, { what: 'scraped' }>): void {
    for (let i = 0; i < Math.round(SCRAPED.puffs * Math.min(1, speed / SCRAPED.hardAt)); i++) {
      const aside = this.random() * 2 - 1;
      const out = new Vector3((this.random() - 0.5) * 0.5, 0.25 + 0.6 * this.random(), aside * 0.8);
      this.billows.add(new Vector3(x + (this.random() - 0.5) * BACK.long, 0.04, z + aside * BACK.wide), out, { thick: 1.6 + 1.4 * this.random() });
    }
  }

  /** Dust rolls out on all sides of a man whose back came down there. */
  private billow([x, , z]: Vec3, speed: number): void {
    const hard = Math.min(1, speed / BACK.hardAt);
    const puffs = Math.round(BACK.puffs * hard);
    for (let i = 0; i < puffs; i++) {
      const round = ((i + this.random()) / puffs) * Math.PI * 2;
      const out = new Vector3(Math.cos(round), 0.03 + 0.12 * this.random(), Math.sin(round) * 0.8);
      const from = new Vector3(x + BACK.long * Math.cos(round), 0.05, z + BACK.wide * Math.sin(round));
      this.billows.add(from, out.multiplyScalar(0.3 + 1.6 * hard * this.random() ** 1.5), { thick: 0.5 + 0.5 * this.random() });
    }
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
