import { TOWARDS } from '../character/facing';
import { Exchange, FREEZE, type Effect } from '../fight/exchange';
import { CORNERS, across, type Corner, type Pair } from '../fight/presence';
import type { Hit } from '../fight/referee';
import { NOTHING, type Contestant, type Orders } from './contestant';
import type { Driver } from './driver';
import type { Happening, News } from './happenings';
import {
  AFTERMATH, CHIPPED, DAMAGE, DAMAGE_AT, ENTRANCE, FULL_HEALTH, FURTHER, GUARD_STUN, KNOCKED_OUT, MARKED_FOR, MINDS_FROM, PARTS, READY, ROUND_TIME, STARTS_AT, STEP, STEPS_BACK, STOPS, STRING, STUN, WEARY_FROM, WINS_NEEDED,
} from './rules';
import { keepPlaces, roomBehind, sideOf, type Floor } from './spacing';
import { Witness } from './witness';

/** Where a match is at. `time` is how long it has been there, in seconds. */
export type Phase =
  /** Before the first round, `who` shows himself, one after the other. */
  | { name: 'entering'; time: number; who: Corner }
  | { name: 'ready'; time: number }
  | { name: 'fighting'; time: number }
  /** A round is over: `winner` took it, or nobody did. */
  | { name: 'over'; time: number; how: 'knockout' | 'time'; winner: Corner | null }
  | { name: 'finished'; time: number; winner: Corner };

/** A blow that landed in this round. */
export interface Blow extends Hit {
  /** What it cost him. */
  damage: number;
  guarded: boolean;
  /** How many he has taken in a row with it, without getting to do anything in between. */
  inARow: number;
  /** How long it holds both of them where it landed, in seconds. */
  held: number;
  /** Whether there is more to it than to others as hard, so that the picture makes more of it. */
  big: boolean;
}

/** What a match shows of itself to players, cameras and screens. */
export interface MatchView {
  readonly men: Pair<Contestant>;
  readonly phase: Phase;
  /** Counts from 1. A round that nobody wins is fought again and counts as another. */
  readonly round: number;
  /** Seconds left of the round. */
  readonly clock: number;
  readonly health: Pair<number>;
  readonly wins: Pair<number>;
  /** All that landed in this round, in order. */
  readonly blows: readonly Blow[];
  /** How many blows each man has taken in a row and still reels from. */
  readonly inARow: Pair<number>;
  /** Whether it is to be shown who plays whom, as for the first seconds of every round. */
  readonly marked: boolean;
  /** All that has happened in this match that can be heard, felt or seen, in order. */
  readonly happenings: readonly Happening[];
}

const each = <T>(make: (corner: Corner) => T): [T, T] => [make(0), make(1)];

/**
 * Two men, two players and the rules, from the first round to the last. It goes on in equal steps and knows nothing of pictures or
 * clocks on the wall: the same orders in the same steps always end the same way.
 */
export class Match implements MatchView {
  phase: Phase = { name: 'ready', time: 0 };
  round = 1;
  clock = ROUND_TIME;
  health: [number, number] = [FULL_HEALTH, FULL_HEALTH];
  wins: [number, number] = [0, 0];
  blows: Blow[] = [];
  inARow: [number, number] = [0, 0];
  readonly happenings: Happening[] = [];
  private readonly witnesses: Pair<Witness>;
  /** How many steps it has gone on for. */
  private steps = 0;
  private exchange: Exchange;
  private orders: [Orders, Orders] = [NOTHING, NOTHING];
  /** Seconds until each lets go of the guard his last blow was stopped by. As long as that lasts, he can stop another. */
  private guardedFor: [number, number] = [0, 0];
  /** Who has yet to show how the round ended for him. */
  private yetToEnd: Corner[] = [];
  /** Seconds they still take to step back from each other before they do, or nothing if they have yet to. */
  private stepsBackFor: number | null = null;

  /** It opens with the first round, or with both men showing themselves before that. */
  constructor(readonly men: Pair<Contestant>, private readonly drivers: Pair<Driver>, private readonly floor: Floor, opens: 'round' | 'entrances' = 'round') {
    this.witnesses = each((corner) => new Witness(corner, men[corner]));
    this.exchange = this.takePlaces(opens === 'entrances');
    if (opens === 'entrances') this.showIn(0);
    else this.callRound();
  }

  get marked(): boolean {
    return this.phase.name === 'ready' || (this.phase.name === 'fighting' && this.phase.time < MARKED_FOR);
  }

  /** Has both in their guards at once, for the first round. */
  skipEntrances(): void {
    if (this.phase.name !== 'entering') return;
    this.exchange = this.takePlaces();
    this.callRound();
  }

  /** Whether a step now goes by slower than on a clock. */
  get pace(): number {
    return this.phase.name === 'over' && this.phase.how === 'knockout' && this.phase.time < KNOCKED_OUT.lasts ? KNOCKED_OUT.pace : 1;
  }

  /** Goes on by one step. Returns how many seconds the men moved: none of the time they were frozen by a blow. */
  step(): number {
    this.orders = this.phase.name === 'fighting' ? each((corner) => this.drivers[corner].next(this, corner)) : [NOTHING, NOTHING];
    for (const corner of CORNERS) this.face(corner);
    keepPlaces(this.men, this.floor);
    for (const corner of CORNERS) this.obey(corner);
    const moved = this.exchange.advance(STEP * this.pace);
    for (const corner of CORNERS) this.recover(corner, moved);
    for (const witness of this.witnesses) this.tell(...witness.watch(moved));
    this.goOn();
    this.steps++;
    return moved;
  }

  private tell(...news: News[]): void {
    for (const each of news) this.happenings.push({ time: this.steps * STEP, ...each });
  }

  private callRound(): void {
    this.tell({ what: 'round-called', round: this.round });
    this.phase = { name: 'ready', time: 0 };
  }

  private showIn(who: Corner): void {
    this.phase = { name: 'entering', time: 0, who };
    this.men[who].enter();
    this.tell({ what: 'entered', by: who, at: this.men[who].whereIs('hips') });
  }

  /** Puts both where a round starts, fresh, in their guards or `easy` as before a match. */
  private takePlaces(easy = false): Exchange {
    this.clock = ROUND_TIME;
    this.health = [FULL_HEALTH, FULL_HEALTH];
    [this.blows, this.inARow, this.guardedFor, this.yetToEnd, this.stepsBackFor] = [[], [0, 0], [0, 0], [], null];
    if (easy) for (const man of this.men) man.standEasy(true);
    this.men[0].takePlace(-STARTS_AT, 'right');
    this.men[1].takePlace(STARTS_AT, 'left');
    for (const man of this.men) {
      man.brace(false);
      man.steer(NOTHING.held);
      man.tire(0);
      if (!easy) man.standEasy(false);
    }
    return new Exchange(this.men, (hit) => this.judge(hit));
  }

  /** Has him turn to the other man once he has got behind him and is free to. */
  private face(corner: Corner): void {
    const man = this.men[corner];
    if (man.isFree && TOWARDS[man.facing] === sideOf(corner, this.men)) man.turnRound();
  }

  private obey(corner: Corner): void {
    const [man, other] = [this.men[corner], this.men[across(corner)]];
    const { held, presses } = this.orders[corner];
    // With a quick punch he stays where he is, so that it parts them.
    man.steer(man.thrown?.force === 'light' ? { ...held, walk: null } : held);
    man.brace(this.holdsBack(corner) && !!other.thrown?.coming && Math.abs(man.place - other.place) < MINDS_FROM);
    // Nobody jumps up into a man who is on his way over him.
    for (const press of presses) if (other.landsAt === null || (press !== 'jump' && press !== 'leap')) man.press(press);
  }

  private holdsBack(corner: Corner): boolean {
    const { walk } = this.orders[corner].held;
    return walk !== null && TOWARDS[walk] === sideOf(corner, this.men);
  }

  /** Says what a blow does to the man it lands on, and marks it down. */
  private judge(hit: Hit): Effect {
    const { on, force, zone } = hit;
    const guarded = this.stops(hit);
    const further = this.men[on].isReeling ? this.inARow[on] : 0;
    const lessBy = ({ share, least }: { share: number; least: number }) => Math.max(least, share ** further);
    const costs = guarded ? Math.min(CHIPPED[force], this.health[on] - 1) : Math.min(this.health[on], DAMAGE[force] * DAMAGE_AT[zone] * lessBy(FURTHER.damage));
    // One that was still on its way as the round ended can be felt, but it counts for nothing.
    const damage = this.phase.name === 'fighting' ? costs : 0;
    this.health[on] -= damage;
    this.men[on].tire(Math.max(0, 1 - this.health[on] / WEARY_FROM));
    this.inARow[on] = guarded ? 0 : further + 1;
    const blow: Blow = { ...hit, damage, guarded, inARow: this.inARow[on], held: FREEZE[force], big: false };
    this.blows.push(blow);
    this.tell({ what: guarded ? 'guarded' : 'landed', ...blow });
    const shoves = !guarded && force === 'light' && blow.inARow >= STRING;
    this.part(hit, PARTS[shoves ? 'heavy' : force]);
    if (guarded) {
      this.guardedFor[on] = GUARD_STUN[force];
      return { kind: 'guards', stun: GUARD_STUN[force] };
    }
    if (this.health[on] <= 0) {
      this.tell({ what: 'knocked-out', ...blow });
      return { kind: 'beaten' };
    }
    if (blow.inARow >= STRING && !shoves) return { kind: 'falls' };
    return { kind: 'reels', shoves, stun: STUN[force] * lessBy(FURTHER.stun) };
  }

  private stops({ on, height }: Hit): boolean {
    const man = this.men[on];
    if (!this.holdsBack(on) || man.isAloft || !(man.canGuard || this.guardedFor[on] > 0)) return false;
    return STOPS[this.orders[on].held.crouch ? 'crouching' : 'standing'].includes(height);
  }

  /** Parts them by so many metres: he who struck gives the ground that the other has no room for. */
  private part({ by, on }: Hit, metres: number): void {
    const short = metres - roomBehind(on, this.men, this.floor);
    if (short > 0) this.men[by].giveGround(Math.min(short, roomBehind(by, this.men, this.floor)));
  }

  private recover(corner: Corner, seconds: number): void {
    this.guardedFor[corner] = Math.max(0, this.guardedFor[corner] - seconds);
    if (!this.men[corner].isReeling) this.inARow[corner] = 0;
  }

  private goOn(): void {
    this.phase.time += STEP;
    switch (this.phase.name) {
      case 'entering':
        if (this.phase.time < ENTRANCE.lasts) break;
        if (this.phase.who === 0) this.showIn(1);
        else this.callRound();
        break;
      case 'ready':
        if (this.phase.time >= READY.lasts) {
          this.phase = { name: 'fighting', time: 0 };
          this.tell({ what: 'fight-called', round: this.round });
        }
        break;
      case 'fighting':
        this.clock = Math.max(0, ROUND_TIME - this.phase.time);
        if (this.health.some((left) => left <= 0)) this.endRound('knockout');
        else if (this.clock === 0) this.endRound('time');
        break;
      case 'over':
        this.showHowItEnded(this.phase.winner);
        if (this.phase.time >= AFTERMATH) this.leaveRound();
        break;
      case 'finished':
    }
  }

  private endRound(how: 'knockout' | 'time'): void {
    const [one, other] = this.health;
    const winner = one === other ? null : one > other ? 0 : 1;
    this.phase = { name: 'over', time: 0, how, winner };
    if (winner !== null) this.wins[winner]++;
    this.tell({ what: 'round-over', round: this.round, how, winner });
    // Who has been knocked out stays where he lies.
    this.yetToEnd = CORNERS.filter((corner) => this.health[corner] > 0);
    for (const man of this.men) {
      man.brace(false);
      man.steer(NOTHING.held);
    }
  }

  /** Each does so once he is through with whatever he was at. */
  private showHowItEnded(winner: Corner | null): void {
    if (this.pace < 1 || !this.haveSteppedBack()) return;
    this.yetToEnd = this.yetToEnd.filter((corner) => {
      if (!this.men[corner].isFree) return true;
      this.men[corner].end(winner === null ? 'drawn' : corner === winner ? 'won' : 'lost');
      return false;
    });
  }

  /** Has two men who are on top of each other make room first. */
  private haveSteppedBack(): boolean {
    if (this.yetToEnd.length < this.men.length) return true;
    if (this.stepsBackFor === null) {
      if (!this.men.every(({ isFree }) => isFree)) return false;
      this.stepsBackFor = STEPS_BACK.takes;
      this.stepBack(Math.max(0, STEPS_BACK.to - Math.abs(this.men[0].place - this.men[1].place)));
    }
    this.stepsBackFor -= STEP;
    return this.stepsBackFor <= 0;
  }

  /** Parts them by so many metres: each gives half of it, and what the other has no room for behind him. */
  private stepBack(metres: number): void {
    const [one, other] = each((corner) => roomBehind(corner, this.men, this.floor));
    const first = Math.min(one, Math.max(metres / 2, metres - other));
    this.men[0].giveGround(first);
    this.men[1].giveGround(Math.min(other, metres - first));
  }

  /** Whether he has taken all the rounds it takes. */
  hasWon(corner: Corner): boolean {
    return this.wins[corner] >= WINS_NEEDED;
  }

  private leaveRound(): void {
    const winner = CORNERS.find((corner) => this.hasWon(corner));
    if (winner !== undefined) {
      this.phase = { name: 'finished', time: 0, winner };
      this.tell({ what: 'match-over', winner });
      return;
    }
    this.round++;
    this.exchange = this.takePlaces();
    this.callRound();
  }
}
