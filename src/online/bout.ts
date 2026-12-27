import { across, type Corner, type Pair } from '../fight/presence';
import { playStep, type Bout, type Passed } from '../match/bout';
import { NOTHING, type Orders } from '../match/contestant';
import type { Driver } from '../match/driver';
import type { Match } from '../match/match';
import { Steps } from '../match/steps';
import { checksumOf } from './checksum';
import { Pace } from './pace';
import { Relayed } from './relayed';
import { MOST_PRESSES, TICK, TICK_STEPS, readTicks, written, type Tick } from './tick';
import { KINDS } from './wire';

/** How many ticks lie between two checks that both pages play the same match: a second. */
const CHECKED_EVERY = Math.round(1 / TICK);

/** What two pages need to play each other. */
export interface Table {
  /** Which man is played from here. */
  corner: Corner;
  /** What whoever sits here wants now. It is asked once for every tick. */
  me: () => Orders;
  /** A press may come so many seconds before orders are taken and still count then. */
  early: number;
  /** Puts both men in their places for a match, the first one or `again`. */
  make: (drivers: Pair<Driver>, again: boolean) => Match;
  /** Gets a message to the other page, in the order they are sent. */
  send: (message: Uint8Array<ArrayBuffer>) => void;
  /** How many ticks the orders from here are held back. */
  delay: number;
}

/**
 * Matches between two pages. Both play the whole match and send each other only what their player wants, tick by tick. A tick is played once
 * both men's orders for it are there, and one's own are held back for so long that the other's have come by then. If they haven't, the match waits.
 */
export class OnlineBout implements Bout {
  match: Match;
  private readonly drivers: Pair<Relayed>;
  /** What each has asked for that is still to be played. */
  private readonly mine: Tick[] = [];
  private readonly his: Tick[] = [];
  private unsent: Tick[] = [];
  private steps = new Steps();
  /** How many steps are left of the tick that is being played. */
  private stepsLeft = 0;
  private ticks = 0;
  private readonly pace = new Pace();
  /** How many of his ticks were in hand as this page last sent some. */
  private hadInHand = 0;
  private isHurried = false;
  private isAskedAgain = false;
  private readonly wantAgain: [boolean, boolean] = [false, false];
  /** Checksums that only one of the two pages has got to yet, by their tick. */
  private readonly sums = new Map<number, number>();
  private isApart = false;

  constructor(private readonly table: Table) {
    this.drivers = [new Relayed(table.early), new Relayed(table.early)];
    this.match = table.make(this.drivers, false);
    for (let i = 0; i < table.delay; i++) this.ask({ orders: NOTHING, hurries: false, wantsAgain: false });
    this.sendTicks();
  }

  /** How many seconds could be played now without waiting for the other page. */
  get inHand(): number {
    return this.his.length * TICK;
  }

  /** Whether the two pages no longer play the same match, which must never go on. */
  get hasComeApart(): boolean {
    return this.isApart;
  }

  /** Whether each wants another match, as far as both pages know by now. */
  get want(): { me: boolean; him: boolean } {
    const { corner } = this.table;
    return { me: this.wantAgain[corner] || this.isAskedAgain, him: this.wantAgain[across(corner)] };
  }

  hurry(): void {
    this.isHurried = true;
  }

  /** Asks for another match, which starts once the other does too. */
  askAgain(): void {
    this.isAskedAgain = true;
  }

  goOn(seconds: number): Passed {
    let so: Passed = { passed: 0, moved: 0 };
    for (let left = this.steps.take(seconds * this.pace.speed); left > 0; left--) {
      if (this.stepsLeft === 0 && !this.turnToNextTick()) {
        // What was waited for isn't made up for later, or the match would jump.
        this.steps = new Steps();
        break;
      }
      so = playStep(this.match, so);
      if (--this.stepsLeft === 0 && this.ticks % CHECKED_EVERY === 0) this.sendSum();
    }
    this.sendTicks();
    return so;
  }

  /** Takes in a message from the other page. Throws if no page of ours sends such a thing. */
  hear(message: Uint8Array): void {
    switch (message[0]) {
      case KINDS.ticks:
        this.pace.hear(message[1]!, this.hadInHand);
        this.his.push(...readTicks(message.subarray(2)));
        break;
      case KINDS.sum: {
        const numbers = new DataView(message.buffer, message.byteOffset, message.byteLength);
        this.compare(numbers.getUint32(1), numbers.getUint32(5));
        break;
      }
      default:
        throw new Error(`The other page says something of kind ${message[0]}`);
    }
  }

  /** Has both men do what is asked of them in the next tick. Returns whether that is known of both by now. */
  private turnToNextTick(): boolean {
    if (this.his.length === 0) return false;
    const [mine, his] = [this.mine.shift()!, this.his.shift()!];
    this.ask(this.whatIsWanted());
    const both = this.table.corner === 0 ? [mine, his] as const : [his, mine] as const;
    both.forEach(({ orders }, corner) => this.drivers[corner as Corner].turnTo(orders));
    if (both.some(({ hurries }) => hurries)) this.match.hurry();
    if (this.match.isDecided) both.forEach(({ wantsAgain }, corner) => (this.wantAgain[corner as Corner] ||= wantsAgain));
    if (this.wantAgain.every(Boolean)) this.startAgain();
    [this.stepsLeft, this.ticks] = [TICK_STEPS, this.ticks + 1];
    return true;
  }

  private startAgain(): void {
    this.match = this.table.make(this.drivers, true);
    [this.wantAgain[0], this.wantAgain[1], this.isAskedAgain] = [false, false, false];
  }

  private whatIsWanted(): Tick {
    const { held, presses } = this.table.me();
    const hurries = this.isHurried;
    this.isHurried = false;
    return { orders: { held, presses: presses.slice(0, MOST_PRESSES) }, hurries, wantsAgain: this.isAskedAgain };
  }

  private ask(tick: Tick): void {
    this.mine.push(tick);
    this.unsent.push(tick);
  }

  private sendTicks(): void {
    if (this.unsent.length === 0) return;
    this.hadInHand = this.his.length;
    this.table.send(Uint8Array.of(KINDS.ticks, Math.min(this.hadInHand, 255), ...written(this.unsent)));
    this.unsent = [];
  }

  private sendSum(): void {
    const sum = checksumOf(this.match);
    const message = new DataView(new ArrayBuffer(9));
    message.setUint8(0, KINDS.sum);
    message.setUint32(1, this.ticks);
    message.setUint32(5, sum);
    this.table.send(new Uint8Array(message.buffer));
    this.compare(this.ticks, sum);
  }

  /** Holds the checksum one page has got at some tick against the other's, once both are there. */
  private compare(tick: number, sum: number): void {
    const other = this.sums.get(tick);
    if (other === undefined) this.sums.set(tick, sum);
    else {
      this.sums.delete(tick);
      this.isApart ||= other !== sum;
    }
  }
}
