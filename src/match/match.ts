import { TOWARDS } from '../character/facing';
import { Exchange, type Verdict } from '../fight/exchange';
import { CORNERS, across, type Corner, type Pair, type SpecialName } from '../fight/presence';
import type { Hit } from '../fight/referee';
import { Remembered } from '../character/motion/remembered';
import { BothKeys } from './both-keys';
import { AskedForBreather, type Breather } from './breather';
import { chippedBy, damageOf, finishing, landing, partsBy, stopped, type Finds } from './blow';
import { Charging, type Charge, type ChargeLost } from './charge';
import { NOTHING, type Contestant, type Orders } from './contestant';
import type { Driver } from './driver';
import type { Happening, News, Slam } from './happenings';
import { Hold } from './hold';
import {
  AFTERMATH, BREAKS, BREATHER, ENTRANCE, FREEZE, FULL_HEALTH, HURRIES_ON, KNOCKED_OUT, MAKES_ROOM, MARKED_FOR, MINDS_FROM, READY, ROUND_TIME, SHRUGGED_OFF, STARTS_AT, STEADY_AFTER, STEP, STEPS_BACK, STOPS, THROWN, TOGETHER, WEARY_FROM, WINS_NEEDED,
} from './rules';
import { clearBehind, keepPlaces, roomBehind, sideOf, type Floor } from './spacing';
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
  /** Whether it caught him on his way into a blow of his own: it does more, and the picture makes more of it. */
  big: boolean;
  /** Whether he who threw it had smoked for it, which is spent with it. */
  charged: boolean;
  /** Which of the blows only he has it is, if it is one. */
  special: SpecialName | null;
}

/** What a match shows of itself to players, cameras and screens. */
export interface MatchView {
  readonly men: Pair<Contestant>;
  readonly floor: Floor;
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
  /** What each has got from smoking for his next blow that touches the other man, if anything. */
  readonly charged: Pair<Charge | null>;
  /** Who has walked off for a moment, if anybody has. The fight stands still until he is back. */
  readonly breather: Readonly<Breather> | null;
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
  breather: Breather | null = null;
  private readonly askedForBreather = new AskedForBreather();
  private readonly charging: Pair<Charging> = each(() => new Charging());
  private readonly witnesses: Pair<Witness>;
  /** How many times both have been put in their places at once, which is a jump to whoever watches. */
  placings = 0;
  /** How many steps it has gone on for. */
  private steps = 0;
  private exchange: Exchange;
  private orders: [Orders, Orders] = [NOTHING, NOTHING];
  /** Whether the last blow each has taken was stopped by his guard. As long as he reels from that, he can stop another. */
  private reelsOnGuard: [boolean, boolean] = [false, false];
  /** Who has asked to leave the floor and has yet to be let. */
  private readonly takesOff: Pair<Remembered<'jump' | 'special-up'>> = each(() => new Remembered<'jump' | 'special-up'>());
  private readonly bothKeys: Pair<BothKeys> = each(() => new BothKeys());
  /** Who holds whom, until that one is on the floor. */
  private hold: Hold | null = null;
  /** For how long each has been on his feet with no blow to get over, in seconds. */
  private readonly steadyFor: [number, number] = [0, 0];
  /** The last blow of each that the other man has made room for, by its `id`. */
  private madeRoomFor: [number | null, number | null] = [null, null];
  /** Who has yet to show how the round ended for him. */
  private yetToEnd: Corner[] = [];
  /** Seconds they still take to step back from each other before they do, or nothing if they have yet to. */
  private stepsBackFor: number | null = null;

  /** It opens with the first round, or with both men showing themselves before that. */
  constructor(readonly men: Pair<Contestant>, private readonly drivers: Pair<Driver>, readonly floor: Floor, opens: 'round' | 'entrances' = 'round') {
    for (const man of men) man.startOver();
    for (const corner of CORNERS) men[corner].meets(men[across(corner)]);
    this.witnesses = each((corner) => new Witness(corner, men[corner], this.charging[corner]));
    this.exchange = this.takePlaces(opens === 'entrances');
    if (opens === 'entrances') this.showIn(0);
    else this.callRound();
  }

  get charged(): Pair<Charge | null> {
    return each((corner) => this.charging[corner].charge);
  }

  get marked(): boolean {
    if (this.phase.name === 'ready') return true;
    // With one man in the other's arms, or over him, nobody could tell whose is whose.
    const areApart = !this.hold && this.men.every(({ rise }) => rise === 0);
    return this.phase.name === 'fighting' && this.phase.time < MARKED_FOR && areApart && !this.breather;
  }

  /** Somebody doesn't want to watch any longer: goes on to whatever they fight in next, if there has been enough to see. */
  hurry(): void {
    this.skipEntrances();
    this.cutBreatherShort();
    this.hurryOn();
  }

  /** Has both in their guards at once, for the first round. */
  skipEntrances(): void {
    if (this.phase.name !== 'entering') return;
    this.exchange = this.takePlaces();
    this.callRound();
  }

  /** Goes on to the next round, once there has been enough to see of how this one ended. */
  hurryOn(): void {
    if (this.phase.name !== 'over' || this.isDecided) return;
    const from = HURRIES_ON.from + (this.phase.how === 'knockout' ? KNOCKED_OUT.lasts : 0);
    if (this.phase.time >= from) this.phase.time = Math.max(this.phase.time, AFTERMATH - HURRIES_ON.takes);
  }

  /** Has whoever has walked off back in his place at once, once there has been a moment to see that he did. */
  cutBreatherShort(): void {
    if (this.breather && !this.breather.isBack && this.breather.time >= BREATHER.skippedFrom) this.comeBack(this.breather);
  }

  /** Whether anybody is asked what he wants now: not before the bell, between two rounds or while one of them is away. */
  get takesOrders(): boolean {
    return this.phase.name === 'fighting' && !this.breather;
  }

  /** Whether one of them has won the match, whatever there still is to see of how. */
  get isDecided(): boolean {
    return CORNERS.some((corner) => this.hasWon(corner));
  }

  /** Whether a step now goes by slower than on a clock. */
  get pace(): number {
    const since = this.sinceKnockout;
    return since !== null && since >= FREEZE.knockout && since < KNOCKED_OUT.lasts ? KNOCKED_OUT.pace : 1;
  }

  /** Seconds since a blow has ended the round, if one has. */
  private get sinceKnockout(): number | null {
    return this.phase.name === 'over' && this.phase.how === 'knockout' ? this.phase.time : null;
  }

  /** Goes on by one step. Returns how many seconds the men moved: none of the time they were frozen by a blow. */
  step(): number {
    if (this.breather) return this.passBreather(this.breather);
    this.orders = this.takesOrders ? this.takeOrders() : [NOTHING, NOTHING];
    for (const corner of CORNERS) this.face(corner);
    keepPlaces(this.men, this.floor, CORNERS.every((corner) => this.dashesIn(corner)) ? 'dash in' : 'as they are');
    for (const corner of CORNERS) this.obey(corner);
    for (const corner of CORNERS) this.makeRoomFor(corner);
    const passes = STEP * this.pace;
    const moved = this.exchange.advance(passes);
    for (const corner of CORNERS) this.recover(corner, moved);
    this.followHold(moved);
    for (const corner of CORNERS) this.followSmoke(corner, moved);
    // What holds them doesn't keep a foot or a back from getting to the floor meanwhile.
    for (const witness of this.witnesses) this.tell(...witness.watch(passes));
    this.goOn();
    this.steps++;
    if (this.phase.name === 'fighting') this.letWalkOff(this.askedForBreather.pass(this.men));
    return moved;
  }

  /** What both players want, or nothing at all once the two are about to stop for a breather. */
  private takeOrders(): [Orders, Orders] {
    const orders = each((corner) => this.drivers[corner].next(this, corner));
    return this.askedForBreather.stops(this.men) ? [NOTHING, NOTHING] : orders;
  }

  private askForBreather(corner: Corner): void {
    this.askedForBreather.by(corner);
    // One of its keys is also the one he smokes with.
    this.men[corner].dropTrick();
  }

  private letWalkOff(who: Corner | null): void {
    if (who === null) return;
    this.breather = { by: who, time: 0, isBack: false };
    this.tell({ what: 'breather-asked', by: who, at: this.men[who].whereIs('hips') });
  }

  /** Nobody moves while one of them is away, as far as the fight goes. Back in their places they face each other for a moment. */
  private passBreather(breather: Breather): number {
    breather.time += STEP;
    this.steps++;
    if (!breather.isBack) {
      if (breather.time >= BREATHER.lasts) this.comeBack(breather);
      return 0;
    }
    if (breather.time >= BREATHER.faces) this.breather = null;
    return this.exchange.advance(STEP);
  }

  private comeBack(breather: Breather): void {
    Object.assign(breather, { time: 0, isBack: true });
    this.tell({ what: 'breather-over', by: breather.by, at: this.men[breather.by].whereIs('hips') });
  }

  /** Out of a drag that nothing broke off he has more behind his next blow. */
  private followSmoke(corner: Corner, seconds: number): void {
    const [man, charging] = [this.men[corner], this.charging[corner]];
    const lost = charging.pass(seconds, man);
    if (lost) this.tellOfLoss(corner, lost);
    if (seconds <= 0 || this.phase.name !== 'fighting' || !this.witnesses[corner].finishesADrag) return;
    charging.gain(this.steps * STEP);
    this.tell({ what: 'charged', by: corner, at: man.whereIs('lips') });
  }

  private tellOfLoss(corner: Corner, how: ChargeLost): void {
    this.tell({ what: 'charge-lost', by: corner, at: this.men[corner].whereIs('hips'), how });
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
    this.placings++;
    this.clock = ROUND_TIME;
    this.health = [FULL_HEALTH, FULL_HEALTH];
    [this.blows, this.inARow, this.reelsOnGuard, this.yetToEnd, this.stepsBackFor, this.hold] = [[], [0, 0], [false, false], [], null, null];
    if (easy) for (const man of this.men) man.standEasy(true);
    this.men[0].takePlace(-STARTS_AT, 'right');
    this.men[1].takePlace(STARTS_AT, 'left');
    for (const man of this.men) {
      man.brace(false);
      man.steer(NOTHING.held);
      man.tire(0);
      if (!easy) man.standEasy(false);
    }
    return new Exchange(this.men, (hit, traded) => this.judge(hit, traded), TOGETHER);
  }

  /** Has him turn to the other man once he has got behind him and is free to. */
  private face(corner: Corner): void {
    const man = this.men[corner];
    if (man.isFree && TOWARDS[man.facing] === sideOf(corner, this.men)) man.turnRound();
  }

  private obey(corner: Corner): void {
    const [man, other] = [this.men[corner], this.men[across(corner)]];
    const { held, presses } = this.orders[corner];
    man.charge(this.charged[corner] !== null);
    // Once a quick punch has landed he stays where he is until he is through with it, so that it parts them.
    man.steer(man.thrown?.force === 'light' && man.thrown.landed ? { ...held, walk: null } : held);
    man.brace(this.holdsBack(corner) && (!!other.thrown?.coming || other.isReaching) && Math.abs(man.place - other.place) < MINDS_FROM);
    for (const press of presses) {
      if (press === 'breather') {
        this.askForBreather(corner);
        continue;
      }
      const asked = press === 'special' ? this.specialOf(corner) : press;
      if (asked === 'jump' || asked === 'special-up') this.takesOff[corner].keep(asked);
      else man.press(asked);
    }
    if (this.bothKeys[corner].hear(presses, STEP)) this.goForHold(corner);
    // Nobody jumps up into a man who is on his way over him: he does as soon as that one is down.
    const takesOff = this.takesOff[corner].take(() => other.landsAt === null);
    if (takesOff) man.press(takesOff);
    this.takesOff[corner].advance(STEP);
  }

  /** With forward held he goes ahead with what only he has, and up without. */
  private specialOf(corner: Corner): 'special-up' | 'special-ahead' {
    const { walk } = this.orders[corner].held;
    return walk !== null && TOWARDS[walk] === -sideOf(corner, this.men) ? 'special-ahead' : 'special-up';
  }

  /** With both keys down he goes for a hold, or breaks the one he is in while there is time. */
  private goForHold(corner: Corner): void {
    if (this.hold?.by === across(corner) && this.hold.canBeBroken) this.breakHold(corner);
    else {
      // The heavy that this began as may have sent him back already.
      this.men[across(corner)].holdGround();
      this.men[corner].press('grab');
    }
  }

  /** Has a hand that gets there close on the other man, and a man who is held hit the floor when it is time. */
  private followHold(moved: number): void {
    if (this.hold) {
      const { by } = this.hold;
      const { heaves, hitsTheFloor, beats } = this.hold.pass(moved);
      if (heaves) this.tell({ what: 'heaved', by, on: across(by), at: this.men[by].whereIs('hips') });
      for (const beat of beats) this.tell({ what: 'threw', by, on: across(by), beat, at: this.men[beat.is === 'tugs' ? by : across(by)].whereIs('hips') });
      if (hitsTheFloor) this.slam(by);
    }
    if (this.hold && !this.hold.canBeBroken && this.men[across(this.hold.by)].isFree) this.hold = null;
    if (this.hold || moved === 0 || this.phase.name !== 'fighting' || !this.exchange.isOpen) return;
    const by = CORNERS.find((corner) => this.men[corner].reachesHim && this.canBeHeld(across(corner)));
    if (by !== undefined) this.grab(by);
  }

  /** Nobody gets hold of a man in the air or on his way out, on the floor or barely up from it, nor of one who still has a blow to get over. */
  private canBeHeld(corner: Corner): boolean {
    const { isAloft, isDown, doing } = this.men[corner];
    return !isAloft && !isDown && doing.legs !== 'dash-back' && this.steadyFor[corner] >= STEADY_AFTER;
  }

  private grab(by: Corner): void {
    const on = across(by);
    const isMutual = this.men[on].isReaching;
    const beatsHim = this.health[on] <= THROWN.damage;
    const behindHim = roomBehind(on, this.men, this.floor) + (beatsHim ? clearBehind(on, this.men, this.floor) : 0);
    this.hold = new Hold(by, this.men[by].throwDown({ behind: roomBehind(by, this.men, this.floor), behindHim, beatsHim }));
    this.tell({ what: 'grabbed', by, on, at: this.men[by].whereIs('free-hand') });
    // Two who go for each other at once come to nothing.
    if (isMutual) this.breakHold(on);
  }

  /** Whoever is held shoves the other off, and both have as much to get over. */
  private breakHold(by: Corner): void {
    const on = across(by);
    this.hold = null;
    const goes = this.sharedOut(BREAKS.apart - Math.abs(this.men[0].place - this.men[1].place));
    this.tell({ what: 'broke-free', by, on, at: this.men[on].whereIs('free-hand') });
    this.men[by].shoveOff(goes[by]);
    this.men[on].beShovedOff(goes[on]);
  }

  /** A man who was thrown is on his back, which holds both of them for a moment. */
  private slam(by: Corner): void {
    const on = across(by);
    const damage = this.hurt(on, THROWN.damage);
    const isBeaten = this.health[on] <= 0;
    const slam: Slam = { by, on, at: this.men[on].whereIs('hips'), way: [0, -1, 0], zone: 'chest', damage, held: isBeaten ? FREEZE.knockout : THROWN.freeze };
    this.men[on].hitTheFloor(isBeaten);
    this.exchange.pause(slam.held);
    this.tell({ what: 'slammed', ...slam });
    if (isBeaten) this.tell({ what: 'knocked-out', ...slam });
  }

  /** A heavy that has just set out moves the other man out to where there is room for it, as he who throws it never steps back. */
  private makeRoomFor(corner: Corner): void {
    const [{ thrown, headsFor }, other] = [this.men[corner], this.men[across(corner)]];
    if (!thrown || thrown.id === this.madeRoomFor[corner]) return;
    this.madeRoomFor[corner] = thrown.id;
    const missing = Math.min(MAKES_ROOM, thrown.needs - Math.abs(headsFor - other.headsFor), roomBehind(across(corner), this.men, this.floor));
    if (missing > 0 && !other.isDown && other.landsAt === null) other.makeRoom(missing);
  }

  private dashesIn(corner: Corner): boolean {
    return this.orders[corner].presses.includes(sideOf(corner, this.men) === 1 ? 'dash-left' : 'dash-right');
  }

  private holdsBack(corner: Corner): boolean {
    const { walk } = this.orders[corner].held;
    return walk !== null && TOWARDS[walk] === sideOf(corner, this.men);
  }

  /** Says what a blow does to the man it lands on, and marks it down. */
  private judge(hit: Hit, traded: boolean): Verdict {
    const { by, on } = hit;
    const guarded = this.stops(hit);
    const shrugs = !guarded && !traded && !!this.men[on].thrown?.shrugsOff;
    const finds: Finds = {
      hit,
      special: this.men[by].thrown?.special ?? null,
      inARow: guarded ? 0 : (this.men[on].isReeling ? this.inARow[on] : 0) + 1,
      endsString: !!this.men[by].thrown?.endsString,
      counters: !traded && !shrugs && this.isOnHisWay(on),
      charged: this.charging[by].spend(),
    };
    const damage = this.hurt(on, guarded ? Math.min(chippedBy(finds), this.health[on] - 1) : damageOf(finds, this.men[by].weight, this.men[on].weight));
    this.inARow[on] = finds.inARow;
    this.reelsOnGuard[on] = guarded;
    const isBeaten = this.health[on] <= 0;
    const does: Verdict = guarded ? stopped(finds) : isBeaten ? finishing(finds, clearBehind(on, this.men, this.floor)) : shrugs ? { kind: 'shrugs', held: SHRUGGED_OFF.freeze } : landing(finds);
    this.note({ ...hit, damage, guarded, inARow: finds.inARow, held: does.held, big: finds.counters, charged: finds.charged, special: finds.special });
    // Once one is down for good there is nobody to be parted from.
    if (does.kind === 'shrugs') this.tell({ what: 'shrugged-off', ...this.blows.at(-1)! });
    else if (!isBeaten) this.part(hit, does.kind === 'guards' ? does.back! : partsBy(finds));
    if (isBeaten) this.tell({ what: 'knocked-out', ...this.blows.at(-1)! });
    return does;
  }

  /** Takes so much of his health off a man, or all he has left. Returns how much. What was still on its way as the round ended can be felt, but it counts for nothing. */
  private hurt(corner: Corner, costs: number): number {
    const damage = this.phase.name === 'fighting' ? Math.min(this.health[corner], costs) : 0;
    this.health[corner] -= damage;
    this.men[corner].tire(Math.max(0, 1 - this.health[corner] / WEARY_FROM));
    return damage;
  }

  private note(blow: Blow): void {
    this.blows.push(blow);
    this.tell({ what: blow.guarded ? 'guarded' : 'landed', ...blow });
    if (blow.charged) this.tell({ what: 'charge-spent', ...blow });
  }

  /** Whether he is in the middle of a blow of his own that can still land. */
  private isOnHisWay(corner: Corner): boolean {
    const { thrown } = this.men[corner];
    return !!thrown?.coming && !thrown.landed;
  }

  private stops({ on, height }: Hit): boolean {
    const man = this.men[on];
    if (!this.holdsBack(on) || man.isAloft || !(man.canGuard || (man.isReeling && this.reelsOnGuard[on]))) return false;
    return STOPS[this.orders[on].held.crouch ? 'crouching' : 'standing'].includes(height);
  }

  /** Parts them by so many metres: he who struck gives the ground that the other has no room for. */
  private part({ by, on }: Hit, metres: number): void {
    const short = metres - roomBehind(on, this.men, this.floor);
    if (short > 0) this.men[by].giveGround(Math.min(short, roomBehind(by, this.men, this.floor)));
  }

  private recover(corner: Corner, moved: number): void {
    const { isReeling, isDown, doing } = this.men[corner];
    if (!isReeling) this.inARow[corner] = 0;
    this.steadyFor[corner] = isReeling || isDown || doing.legs === 'shove' ? 0 : this.steadyFor[corner] + moved;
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
    this.askedForBreather.forget();
    if (winner !== null) this.wins[winner]++;
    this.tell({ what: 'round-over', round: this.round, how, winner });
    for (const corner of CORNERS) if (this.charging[corner].spend()) this.tellOfLoss(corner, 'round');
    // Who has been knocked out stays where he lies.
    this.yetToEnd = CORNERS.filter((corner) => this.health[corner] > 0);
    for (const man of this.men) {
      man.brace(false);
      man.steer(NOTHING.held);
    }
  }

  /** Each does so once he is through with whatever he was at. */
  private showHowItEnded(winner: Corner | null): void {
    if ((this.sinceKnockout ?? Infinity) < KNOCKED_OUT.lasts || !this.haveSteppedBack()) return;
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

  private stepBack(metres: number): void {
    const goes = this.sharedOut(metres);
    for (const corner of CORNERS) this.men[corner].giveGround(goes[corner]);
  }

  /** To part them by so many metres each goes half of it, and what the other has no room for behind him. */
  private sharedOut(metres: number): Pair<number> {
    const [one, other] = each((corner) => roomBehind(corner, this.men, this.floor));
    const first = Math.min(one, Math.max(metres / 2, metres - other));
    return [first, Math.min(other, metres - first)];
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
