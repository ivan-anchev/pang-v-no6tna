import { Vector3 } from 'three';
import { Lagging } from './lagging';

interface Softness {
  /** How often it swings a second when left alone. */
  perSecond: number;
  /** How soon it stops: at 1 it never swings past. */
  damping: number;
  /** Furthest it gets from where it rests, in metres. */
  give: number;
}

/** Something soft on something moving. It gives freely at first, then less and less. */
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
    return distance === 0 ? swing : swing.multiplyScalar((this.give * Math.tanh(distance / this.give)) / distance);
  }

  settle(rests: Vector3): void {
    this.bulk.settle(rests);
  }

  advance(seconds: number, rests: Vector3): void {
    this.bulk.advance(seconds, rests);
  }
}
