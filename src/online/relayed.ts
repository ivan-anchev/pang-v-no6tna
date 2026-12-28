import { NOTHING, type Orders } from '../match/contestant';
import type { Driver } from '../match/driver';
import { TICK } from './tick';

/** Plays a man by orders that come in a tick at a time, on both pages alike, whoever's they are. */
export class Relayed implements Driver {
  private held = NOTHING.held;
  private waiting: { press: Orders['presses'][number]; for: number }[] = [];

  /** A press may come so many seconds before orders are taken again and still count then. */
  constructor(private readonly early: number) {}

  turnTo({ held, presses }: Orders): void {
    this.held = held;
    const waited = this.waiting.map(({ press, for: ticks }) => ({ press, for: ticks + 1 })).filter((each) => each.for * TICK <= this.early);
    this.waiting = [...waited, ...presses.map((press) => ({ press, for: 0 }))];
  }

  next(): Orders {
    return { held: this.held, presses: this.waiting.splice(0).map(({ press }) => press) };
  }
}
