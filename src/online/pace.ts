import { clamp } from '../geometry/sdf';

/** How much of what a message says of who is ahead is believed at once: one alone may have been held up on its way. */
const BELIEVES = 0.05;
/** How much slower whoever is ahead goes for every tick more than half a one that he is, and at most: too little to be felt. */
const SLOWS = { from: 0.5, perTick: 0.01, most: 0.03 };

/**
 * No two computers start at the same moment or have quite the same clock. Whoever is ahead would always be the one who has to wait for the
 * other, so he goes a little slower until both have as much in hand.
 */
export class Pace {
  private ahead = 0;

  /** The other had so many ticks in hand when he last sent some, and this page so many when it did. */
  hear(his: number, mine: number): void {
    this.ahead += ((his - mine) / 2 - this.ahead) * BELIEVES;
  }

  /** How fast time goes by here, as a share of what it does on the wall. */
  get speed(): number {
    return 1 - clamp((this.ahead - SLOWS.from) * SLOWS.perTick, 0, SLOWS.most);
  }
}
