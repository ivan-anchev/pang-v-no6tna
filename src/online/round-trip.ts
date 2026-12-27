import { KINDS } from './wire';
import { TICK } from './tick';

/** How many times it goes there and back before anybody trusts it, one after the other. */
const PROBES = 8;
/** The least and the most ticks that a player's own orders are held back. Fewer than the least never feel different. */
const HELD_BACK = { least: 3, most: 8 };

/** Finds out how long a message takes to the other page and back. */
export class RoundTrip {
  private readonly took: number[] = [];
  private sentAt = 0;

  constructor(private readonly send: (message: Uint8Array<ArrayBuffer>) => void, private readonly clock: () => number) {}

  start(): void {
    this.sentAt = this.clock();
    this.send(Uint8Array.of(KINDS.probe));
  }

  /** The other page has sent a probe back. Returns whether that was the last of them. */
  isBack(): boolean {
    this.took.push(this.clock() - this.sentAt);
    if (this.took.length >= PROBES) return true;
    this.start();
    return false;
  }

  /** How long most of them took at most, in seconds: one that was held up doesn't count. */
  get seconds(): number {
    return this.took.toSorted((one, other) => one - other).at(-2)! / 1000;
  }

  /** How many ticks this page's own orders have to be held back for the other's to be here in time: as long as those take, and one for the two pages not starting a picture at the same moment. */
  get delay(): number {
    return Math.min(HELD_BACK.most, Math.max(HELD_BACK.least, Math.ceil(this.seconds / 2 / TICK) + 1));
  }
}
