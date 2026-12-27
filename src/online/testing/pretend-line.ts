import { randomFrom } from '../../match/random';

/** How a pretend connection behaves. Times are in milliseconds. */
export interface Weather {
  /** From one page to the other. */
  takes: number;
  /** Up to so much more, by chance. */
  jitter: number;
  /** How likely a message is to be stuck, and for how long at most. As on a real one, all that come after it wait behind it. */
  stalls: { chance: number; upTo: number };
}

/** Time that only goes by when it is told to: whatever is due happens in its order. */
export class PretendTime {
  now = 0;
  private readonly due: { at: number; order: number; run: () => void }[] = [];
  private count = 0;

  at(when: number, run: () => void): void {
    this.due.push({ at: Math.max(when, this.now), order: this.count++, run });
  }

  /** Goes on to whatever is due next. */
  goOn(): void {
    const next = this.due.reduce((first, each) => (each.at < first.at || (each.at === first.at && each.order < first.order) ? each : first));
    this.due.splice(this.due.indexOf(next), 1);
    this.now = next.at;
    next.run();
  }
}

/** One way of a connection. Nothing gets lost on it or overtakes anything else. */
export function pretendLine(time: PretendTime, { takes, jitter, stalls }: Weather, seed: number, deliver: (message: Uint8Array) => void): (message: Uint8Array<ArrayBuffer>) => void {
  const chance = randomFrom(seed);
  let last = 0;
  return (message) => {
    const stuck = chance() < stalls.chance ? chance() * stalls.upTo : 0;
    last = Math.max(last, time.now + takes + chance() * jitter + stuck);
    const copy = message.slice();
    time.at(last, () => deliver(copy));
  };
}
