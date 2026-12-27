import type { Corner } from '../fight/presence';
import { BREAKS } from './rules';

/** One man has got hold of the other: from then on it goes one way, unless that one breaks it. */
export class Hold {
  private time = 0;

  /** `floor` is when the back of him who is held hits the floor, in seconds. */
  constructor(readonly by: Corner, private readonly floor: number) {}

  get canBeBroken(): boolean {
    return this.time < BREAKS.within;
  }

  /** Lets so many seconds go by. Returns whether he hits the floor in them. */
  pass(seconds: number): boolean {
    const before = this.time;
    this.time += seconds;
    return before < this.floor && this.time >= this.floor;
  }
}
