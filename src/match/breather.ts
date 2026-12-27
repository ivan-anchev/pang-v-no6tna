import type { Corner, Pair } from '../fight/presence';
import type { Contestant } from './contestant';
import { BREATHER, STEP } from './rules';

/**
 * The secret: 4, P and his smoke key held down together have a man ask the other for a moment and walk off to the pillar behind them.
 * It is on no list of keys, on purpose.
 */
export interface Breather {
  /** Who has walked off. */
  by: Corner;
  /** How long he has been away, or back, in seconds. */
  time: number;
  /** Whether he is in his place again, with the two of them facing each other for a moment. */
  isBack: boolean;
}

/** Who has asked for one, until both men are through with whatever they were at. */
export class AskedForBreather {
  private asked: { by: Corner; isBusyFor: number } | null = null;
  /** How long both have stood in their guards by now, in seconds. */
  private readyFor = 0;

  by(corner: Corner): void {
    if (!this.asked) [this.asked, this.readyFor] = [{ by: corner, isBusyFor: 0 }, 0];
  }

  forget(): void {
    this.asked = null;
  }

  /** Whether neither starts anything any more. As long as whoever asked is busy the other fights on, or asking would get a man out of a string of blows. */
  stops(men: Pair<Contestant>): boolean {
    return this.asked !== null && men[this.asked.by].isFree;
  }

  /** Goes on by a step. Returns who walks off, once nobody is in the middle of anything. Whoever stays busy for too long doesn't get it any more. */
  pass(men: Pair<Contestant>): Corner | null {
    if (!this.asked) return null;
    const { by } = this.asked;
    this.asked.isBusyFor = men[by].isFree ? 0 : this.asked.isBusyFor + STEP;
    this.readyFor = men.every(standsReady) ? this.readyFor + STEP : 0;
    const isOff = this.readyFor >= BREATHER.settles;
    if (isOff || this.asked.isBusyFor > BREATHER.waits) this.forget();
    return isOff ? by : null;
  }
}

const standsReady = ({ isFree, doing }: Contestant): boolean => isFree && doing.legs === 'stand' && doing.hands === 'guard';
