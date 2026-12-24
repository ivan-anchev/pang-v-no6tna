import { lerp, smoothstep } from '../../geometry/sdf';
import { createRandom } from '../../geometry/noise';

/** Seconds a lid takes to fall, stays down, and takes to open again. */
const BLINK = { falls: 0.065, stays: 0.03, opens: 0.13 };
const BLINK_LASTS = BLINK.falls + BLINK.stays + BLINK.opens;
/** Seconds between one blink and the next; now and then a second one follows at once. */
const [SOONEST, LATEST, TWICE] = [1.8, 5.5, 0.14];

/** He blinks by himself, never quite regularly. */
export class Blinking {
  private readonly random = createRandom(31);
  /** Seconds until the next one starts; negative while it lasts. */
  private due = 2;

  settle(): void {
    this.due = 2;
  }

  advance(seconds: number): void {
    this.due -= seconds;
    if (this.due < -BLINK_LASTS) this.due = this.random() < TWICE ? 0.12 : lerp(SOONEST, LATEST, this.random());
  }

  /** How far his lids are down, from 0 to 1. */
  get closed(): number {
    const since = -this.due;
    return smoothstep(0, BLINK.falls, since) * smoothstep(BLINK_LASTS, BLINK_LASTS - BLINK.opens, since);
  }
}
