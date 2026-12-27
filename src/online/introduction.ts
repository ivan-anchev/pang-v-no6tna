import type { OnlineBout } from './bout';
import { RoundTrip } from './round-trip';
import { KINDS } from './wire';

/** Two pages have found each other. Before they play, each finds out how far off the other is. */
export class Introduction {
  /** What they play, once this page is through with that. */
  bout: OnlineBout | null = null;
  private readonly roundTrip: RoundTrip;
  /** What the other page has already played, if it was faster. */
  private readonly early: Uint8Array[] = [];

  /** `begin` is told how many ticks the orders from here have to be held back. */
  constructor(private readonly send: (message: Uint8Array<ArrayBuffer>) => void, clock: () => number, private readonly begin: (delay: number) => OnlineBout) {
    this.roundTrip = new RoundTrip(send, clock);
  }

  start(): void {
    this.roundTrip.start();
  }

  /** Takes in a message from the other page. Throws if no page of ours sends such a thing. */
  hear(message: Uint8Array): void {
    if (message[0] === KINDS.probe) this.send(Uint8Array.of(KINDS.echo));
    else if (message[0] === KINDS.echo) this.hearEcho();
    else if (this.bout) this.bout.hear(message);
    else this.early.push(message);
  }

  private hearEcho(): void {
    if (this.bout || !this.roundTrip.isBack()) return;
    this.bout = this.begin(this.roundTrip.delay);
    for (const message of this.early) this.bout.hear(message);
  }
}
