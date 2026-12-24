import { Vector3 } from 'three';
import { Lagging } from './lagging';

export interface Softness {
  /** How often it swings a second when left alone. */
  perSecond: number;
  /** How soon it stops: at 1 it never swings past. */
  damping: number;
  /** Furthest it gets from where it rests, in metres. */
  give: number;
}

/** How many times further than it gives something would have to be flung for the last of its give to go. A walk uses about half. */
const HOLDS_BACK = 4;

/** Something soft on something moving. The further it has given, the less it gives. */
export class Soft {
  private readonly bulk: Lagging;
  private readonly give: number;

  constructor({ give, ...swing }: Softness) {
    this.give = give;
    this.bulk = new Lagging(swing);
  }

  /** How far it is from where it rests. */
  get swing(): Vector3 {
    const swing = this.bulk.behind;
    const distance = swing.length();
    return distance === 0 ? swing : swing.multiplyScalar((this.give * Math.tanh(distance / this.give / HOLDS_BACK)) / distance);
  }

  settle(rests: Vector3): void {
    this.bulk.settle(rests);
  }

  advance(seconds: number, rests: Vector3): void {
    this.bulk.advance(seconds, rests);
  }
}
