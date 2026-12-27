import { opposite, type Facing } from '../character/facing';
import { across, type Corner, type Force, type Height, type SpecialName } from '../fight/presence';
import { NOTHING, type Contestant, type Dash, type Held, type Orders, type Press } from './contestant';
import type { Driver } from './driver';
import { habitOf, Habits, Lately, type Habit } from './habits';
import type { MatchView } from './match';
import { randomFrom } from './random';
import { STEP } from './rules';
import { SKILLS, type Skill, type Strength, type Temper } from './skills';
import { roomBehind, sideOf } from './spacing';

/** Part of an idea: what it holds and for how long, and what it presses first. */
interface Beat {
  walk?: 'in' | 'out';
  crouch?: boolean;
  press?: Press | 'throw';
  dash?: 'in' | 'out';
  lasts: number;
  /** Whether it is over as soon as the other man leaves himself open. */
  untilOpen?: boolean;
  /** Whether its time only starts once it is off the floor itself. */
  onceUp?: boolean;
  /** Whether it is only a place in the plan for whatever hurts the other man best once it gets there, and no blow holds it any more. */
  aims?: boolean;
  /** Whether it goes on from a blow, and comes to nothing if there wasn't one: he was hit before it. */
  goesOn?: boolean;
}

/** What it knows of the two at one moment. */
interface Sight {
  apart: number;
  /** Which way along the stage is away from the other man. */
  away: Facing;
  /** The blow the other man has on its way, or is pulling back. */
  thrown: { force: Force; height: Height; special: SpecialName | null; coming: boolean } | null;
  /** Whether he goes for a hold. */
  isReaching: boolean;
  /** Whether he can do nothing just now: he is on his smoke, on his way back from the last of a string, or his hand has closed on nothing. */
  isOpen: boolean;
  isSmoking: boolean;
  /** Whether either has smoked for his next blow. */
  isCharged: boolean;
  amCharged: boolean;
  /** Whether he has just stopped a blow of its own, which it isn't through with. */
  hasStoppedMe: boolean;
  /** Whether it has just stopped something heavier than a quick punch of his, and can't do anything yet. */
  haveStoppedHim: boolean;
  isDown: boolean;
  isAloft: boolean;
  /** Whether he comes nearer. */
  nears: boolean;
  /** Whether he is down in a crouch: whatever is thrown standing goes over him. */
  isLow: boolean;
  /** Whether it is on the floor itself. */
  amDown: boolean;
}

/** It looks and makes up its mind this often, in steps of the fight. */
const LOOKS_EVERY = 4;
/** Distances it goes by, in metres: a quick punch lands from the first, a heavy one from the second, and past the third nothing does. */
const [CLOSE, NEAR, SAFE] = [1.15, 1.62, 2.3];
/** A quick punch still gets this far to a man who is down there with all his weight in it. */
const LEANS_IN = 1.25;
/** From down in a crouch either man's heavy blow gets this far. */
const FROM_BELOW = 1.48;
/** From no further off than this it gets to a man who smokes before he is through with it, if it dashes in. */
const DASHES_AT = 2.7;
/** With his hips so far below where he has them in his guard he is in a crouch, in metres. */
const LOW = -0.12;
/** How long it covers up for a whole string of quick punches, in seconds. */
const OUTLASTS = 0.9;
/** From no further off than this it goes for a hold, in metres: it is there with a step. */
const HOLDS_FROM = 1.18;
const THROW: Beat = { press: 'throw', lasts: 0.3 };
/** With less room than this behind it, a dash away goes nowhere, in metres. */
const ROOM_TO_LEAVE = 0.6;
/** How likely whoever likes to dash is to be gone from where a man charges to. */
const IS_GONE = 0.5;
/** And how likely it is to reckon with another charge once it has stopped one. */
const IS_WARY = 0.4;
const STEP_IN: Beat = { walk: 'in', lasts: 0.1 };
/** How much it feels like throwing just anybody. */
const HOLDS_NOW_AND_THEN = 0.35;
/** How much each blow he stops on his guard makes it want to throw him instead, for as long as it remembers. */
const TIRES_OF_IT = 1.6;
/** Whoever is on the lookout for a throw breaks one as soon as this after the other man goes for it, in seconds. It is what the quickest player takes to see a blow, and leaves little of the time there is. */
const BREAKS_IN = 0.22;
/** How much it leans towards what beats a habit of his once it expects nothing else. */
const MEETS = 30;
/** At a man who can do nothing about it, with whatever gets to him from there. */
const STRIKE: Beat = { lasts: 0, aims: true };
/** All its weight, on its feet. */
const HEAVY: Beat = { press: 'heavy', walk: 'in', lasts: 0.45 };
/** What only he has, with the key alone and with forward held. */
const LEAP: Beat = { press: 'special', lasts: 0.6 };
const GO_IN: Beat = { press: 'special', walk: 'in', lasts: 0.4 };
const KNEE: Beat = { press: 'special', lasts: 0.4 };
/** From no further off than this the blow that goes straight in gets there, in metres. */
const GOES_IN_FROM = 2;
/** From how near to how far off a man who jumps comes down on a knee, in metres. From nearer he goes over it. One who leaps comes straight at it. */
const MEETS_A_JUMP = { from: 1.85, to: 2.6 };
const MEETS_A_LEAP = { from: 0, to: 2.6 };
/** A drag takes about as long as he lies there, so it starts one at once or not at all: no later than this after it saw him go down, in seconds, beside him and with room between them. */
const SMOKES_WITHIN = { beside: 0.35, away: 0.6 };
/** How soon after it sees the other man leave the floor it goes for where he comes down, in seconds. */
const COMES_DOWN = 0.42;
/** It minds blows from no further off than this. */
const MINDS = 1.9;
/** How much likelier it is to guard against a man who has smoked for his blow. */
const WARY = 0.15;
/** And how much it leans towards keeping away from him, or covering up. */
const KEEPS_OFF = 10;

/** Plays a man by the same presses as anyone else. The same seed plays the same against the same. */
export class Computer implements Driver {
  private readonly random: () => number;
  private readonly skill: Skill;
  private steps = 0;
  private readonly sights: Sight[] = [];
  private plan: Beat[] = [];
  /** Seconds left of the first beat of the plan. */
  private left = 0;
  private beat: Beat = { lasts: 0 };
  /** What it last did about a man who had left himself open. */
  private answer: Beat[] = [];
  /** The last time it covered up. */
  private cover: Beat | null = null;
  /** What it holds down for the beat it is at. */
  private holds: Held = NOTHING.held;
  /** What it has seen of the other man and already made up its mind about. */
  private sawBlow = false;
  private sawOpening = false;
  private sawItStopped = false;
  private sawHimStopped = false;
  private sawItFall = false;
  /** Whether it is its turn, as soon as it can do anything. */
  private isItsTurn = false;
  /** Which of the blows only he has it was that it stopped, if it was one. */
  private stopped: SpecialName | null = null;
  private sawJump = false;
  private sawReach = false;
  /** Whether it has its back to the end of the stage. */
  private isCornered = false;
  /** For how long it has seen him lie on the floor, in seconds. */
  private liesFor = 0;
  /** What the other man keeps doing, and what it has done itself. */
  private readonly his: Habits;
  private readonly mine = new Lately();

  constructor(strength: Strength, private readonly temper: Temper, seed: number) {
    this.random = randomFrom(seed);
    this.skill = SKILLS[strength];
    this.his = new Habits(this.skill.learns);
  }

  next(match: MatchView, corner: Corner): Orders {
    if (this.steps++ % LOOKS_EVERY !== 0) return { held: this.holds, presses: [] };
    const seen = this.look(match, corner);
    if (!seen) return NOTHING;
    this.mine.watch(match.men[corner]);
    this.isCornered = roomBehind(corner, match.men, match.floor) < ROOM_TO_LEAVE;
    if (this.breaksHold(match, corner)) return { held: this.holds, presses: BOTH_KEYS };
    this.react(seen);
    const press = this.follow(seen, match, corner);
    this.holds = heldFor(this.beat, seen.away);
    return { held: this.holds, presses: press === 'throw' ? BOTH_KEYS : press ? [press] : [] };
  }

  /** Whether it was on the lookout for a throw, now that it sees one and feels the hand on it. */
  private breaksHold(match: MatchView, corner: Corner): boolean {
    const seen = this.sights.at(-1 - Math.ceil(BREAKS_IN / (LOOKS_EVERY * STEP)));
    const isNew = !!seen?.isReaching && !this.sawReach;
    this.sawReach = !!seen?.isReaching;
    if (!isNew) return false;
    const isReady = this.chance(this.skill.breaks + this.his.expects('throw'));
    this.his.note('throw');
    return isReady && match.men[across(corner)].doing.legs === 'throw';
  }

  /** Takes in how things are now, and returns how they were as long ago as it takes to see them. */
  private look(match: MatchView, corner: Corner): Sight | undefined {
    const [man, other] = [match.men[corner], match.men[across(corner)]];
    const isSmoking = other.doing.hands === 'trick' && !other.isFree;
    const last = match.blows.at(-1);
    const apart = Math.abs(man.place - other.place);
    this.sights.push({
      apart, nears: apart < (this.sights.at(-1)?.apart ?? apart), away: sideOf(corner, match.men) === 1 ? 'right' : 'left',
      thrown: other.thrown && { force: other.thrown.force, height: other.thrown.height, special: other.thrown.special, coming: other.thrown.coming },
      isReaching: other.isReaching,
      isOpen: isSmoking || (other.doing.legs === 'grab' && !other.isReaching) || (!!other.thrown?.endsString && !other.thrown.coming), isDown: other.isDown, isAloft: other.isAloft, isLow: !other.isDown && other.rise < LOW, amDown: man.isDown,
      isSmoking, isCharged: match.charged[across(corner)] !== null, amCharged: match.charged[corner] !== null, hasStoppedMe: !!man.thrown?.landed && last?.by === corner && last.guarded,
      haveStoppedHim: !man.isFree && last?.on === corner && last.guarded && last.force !== 'light',
    });
    const looksBehind = Math.ceil(this.skill.sees / (LOOKS_EVERY * STEP));
    if (this.sights.length > looksBehind + 1) this.sights.shift();
    return this.sights.length > looksBehind ? this.sights[0] : undefined;
  }

  /** Drops what it was about to do when it sees a blow coming, or the other man wide open. */
  private react(seen: Sight): void {
    const { thrown, apart, isOpen, isSmoking, isCharged, isAloft, hasStoppedMe, haveStoppedHim, isDown, amDown } = seen;
    if (amDown && !this.sawItFall) this.start(this.getUp());
    this.sawItFall = amDown;
    this.isItsTurn &&= haveStoppedHim;
    // Whatever it meant to do next was for a man on his feet.
    if (isDown && this.liesFor === 0) this.start([]);
    this.liesFor = isDown ? this.liesFor + LOOKS_EVERY * STEP : 0;
    if (amDown) return;
    const comes = !!thrown?.coming && apart < MINDS;
    this.his.fade(LOOKS_EVERY * STEP);
    if (comes && !this.sawBlow) {
      const habit = habitOf(thrown);
      if (habit === 'charge' && this.chance(this.skill.dashes * IS_GONE + this.his.expects('charge'))) this.start(this.letHimMiss());
      else if (this.isCovering || this.chance(this.skill.guards + this.his.expects(habit) + (isCharged ? this.skill.minds * WARY : 0))) this.guard(thrown.height, habit);
      this.his.note(habit);
    }
    this.sawBlow = comes;
    if (isAloft && !this.sawJump && apart < MEETS_A_JUMP.to && this.chance(this.skill.guards * this.skill.readsHeight + this.his.expects('flying'))) this.start(this.meetInTheAir(seen));
    this.sawJump = isAloft;
    if (hasStoppedMe && !this.sawItStopped) this.his.note('guard');
    if (hasStoppedMe && !this.sawItStopped && this.chance(this.skill.gives)) this.start(this.letHimHaveHisTurn());
    this.sawItStopped = hasStoppedMe;
    if (haveStoppedHim && !this.sawHimStopped) this.isItsTurn = this.chance(this.skill.punishes + this.his.expects('low') + this.his.expects('heavy') + this.his.expects('charge'));
    if (haveStoppedHim && !this.sawHimStopped) this.stopped = thrown?.special ?? null;
    this.sawHimStopped = haveStoppedHim;
    // Whoever swings from down in a crouch is back in it before anyone could see that and get to him: he has to be stopped first.
    const isBackSoon = !!thrown && habitOf(thrown) === 'low';
    const open = (isSmoking && apart < DASHES_AT) || apart < NEAR && (isOpen || (!!thrown && !thrown.coming && !(this.isCovering && thrown.force === 'light'))) && !isBackSoon;
    if (open && !this.sawOpening && !this.isGoingForHim && this.chance(this.skill.punishes + this.his.expects('quick'))) this.goForHim(apart);
    this.sawOpening = open;
    if (isOpen && this.beat.untilOpen) this.left = 0;
  }

  /** Whether it has its guard up against what it saw coming: it keeps it there for the rest of a string. */
  private get isCovering(): boolean {
    return this.beat === this.cover && this.left > 0;
  }

  /** Covers up. Whoever keeps throwing the same punch gets it back as soon as his string is over. */
  private guard(height: Height, habit: Habit): void {
    // Down behind its guard it stops all but what comes from the air.
    const low = this.chance(this.skill.readsHeight + this.his.expects(habit)) === (height !== 'flying');
    this.cover = { walk: 'out', crouch: low, lasts: 0.3 + 0.15 * this.random() };
    this.start(this.chance(this.his.expects('quick')) ? this.outlast(low) : [this.cover]);
  }

  private goForHim(apart: number): void {
    this.answer = this.answerFrom(apart);
    this.start(this.answer);
  }

  /** What is quick enough against a man whose blow it has just stopped, before he does the same again. */
  private answerOnceStopped(apart: number): Beat[] {
    if (this.stopped === 'lunging-kick') return [HEAVY];
    if (this.stopped === 'shoulder-charge') return this.chance(IS_WARY + this.his.expects('charge')) ? this.stopACharge(apart) : [this.cover = { walk: 'out', crouch: true, lasts: 0.3 }];
    return this.answerFrom(apart);
  }

  /** Whether it is still at that: it sees it through. */
  private get isGoingForHim(): boolean {
    return this.plan === this.answer && (this.plan.length > 0 || this.left > 0);
  }

  /** The quickest way to a man who can do nothing about it, from so far off. */
  private answerFrom(apart: number): Beat[] {
    return apart < NEAR ? [STRIKE] : [{ dash: 'in', lasts: 0.26 }, STRIKE];
  }

  /** What hurts him from so far off: any of it does, and it seldom does the same three times running. */
  private hurtHim(apart: number, isLow: boolean): Beat[] {
    const { temper, skill, mine } = this;
    if (this.chance(this.his.expects('charge'))) return this.stopACharge(apart);
    const staysLow = isLow && this.chance(skill.readsHeight);
    if (staysLow && apart < LEANS_IN) return this.quickThenLow();
    if (staysLow) return apart < FROM_BELOW ? this.fromBelow() : this.overHisLegs();
    return this.pick([
      [temper.heavy * mine.wants('heavy'), () => [HEAVY]],
      [apart < FROM_BELOW ? temper.sweep * mine.wants('low') : 0, () => this.fromBelow()],
      [temper.goesIn * 0.5 * mine.wants('heavy'), () => [GO_IN]],
      [temper.quick * (apart < CLOSE ? 1 : skill.dashes / 2) * mine.wants('quick'), () => (apart < CLOSE ? this.string() : [{ dash: 'in', lasts: 0.2 }, ...this.string()])],
    ]);
  }

  /** His guard has stopped a blow, and he is free first: covers up for what he does with that, or is gone. */
  private letHimHaveHisTurn(): Beat[] {
    if (this.chance(this.skill.dashes * 0.3)) return [this.leave(0.36)];
    this.cover = { walk: 'out', crouch: true, lasts: 0.3 + 0.2 * this.random() };
    return [this.cover];
  }

  /** Up off the floor, in a hurry or not, and behind its guard at first: he may be waiting for it. */
  private getUp(): Beat[] {
    this.cover = this.chance(this.skill.covers) ? { walk: 'out', crouch: true, lasts: 0.35 + OUTLASTS * Math.min(1, this.his.expects('low') + this.his.expects('heavy')), onceUp: true } : null;
    return [...(this.chance(this.skill.hurries) ? [{ press: 'light', lasts: 0.1 } as const] : []), ...(this.cover ? [this.cover] : [])];
  }

  /** Someone who comes out of the air is guarded against standing, or comes down on nothing. Either way it is there as he lands. */
  private meetInTheAir({ apart, nears, thrown }: Sight): Beat[] {
    const leaps = thrown?.height === 'flying';
    const { from, to } = leaps ? MEETS_A_LEAP : MEETS_A_JUMP;
    if ((leaps || nears) && apart > from && apart < to && this.chance(this.temper.knee * this.skill.punishes)) return [KNEE];
    if (apart > SAFE) return [];
    this.cover = { walk: 'out', lasts: COMES_DOWN };
    return [this.chance(this.skill.dashes * 0.4) ? this.leave(COMES_DOWN) : this.cover, STRIKE];
  }

  /** Down into a crouch, unless it is in one already. */
  private down(): Beat[] {
    return this.beat.crouch ? [] : [{ crouch: true, lasts: 0.08 }];
  }

  /** From down in a crouch: what gets to a man who is in one himself. */
  private fromBelow(): Beat[] {
    return [...this.down(), { press: 'heavy', crouch: true, lasts: 0.35 }];
  }

  /** The same with a quick punch before it, which gets there before he has gathered himself and keeps him where he is. */
  private quickThenLow(): Beat[] {
    return [...this.down(), { press: 'light', crouch: true, lasts: 0.2 }, { press: 'heavy', crouch: true, lasts: 0.4 }];
  }

  /** What he throws from down there goes by under it. */
  private overHisLegs(): Beat[] {
    return this.chance(this.temper.leap / 2) ? [LEAP] : this.jumpIn();
  }

  /** Out of his reach, or behind its guard where there is no way out. */
  private leave(lasts: number): Beat {
    return this.isCornered ? { walk: 'out', crouch: true, lasts } : { dash: 'out', lasts };
  }

  /** Out of reach of what he throws as he comes, and a heavy one for him on his way back from it. */
  private letHimMiss(): Beat[] {
    return [this.leave(0.4), STRIKE];
  }

  /** One blow doesn't stop a man who charges. A hold does, if he is near, and so do two quick ones, and he can run past where it was. */
  private stopACharge(apart: number): Beat[] {
    if (apart < HOLDS_FROM && this.chance(this.skill.throws + this.his.expects('charge'))) return [THROW];
    const jab: Beat = { press: 'light', lasts: 0.16 };
    return !this.isCornered && this.chance(this.skill.dashes * 0.6) ? this.letHimMiss() : [jab, jab, { ...HEAVY, goesOn: true }];
  }

  /** Covers up for a whole string, and hits back while he is out of breath. */
  private outlast(low = true): Beat[] {
    this.cover = { walk: 'out', crouch: low, lasts: OUTLASTS, untilOpen: true };
    return [this.cover, STRIKE];
  }

  /** Goes on with its plan, or makes a new one. Returns what it presses now. */
  private follow(seen: Sight, match: MatchView, corner: Corner): Press | 'throw' | Dash | undefined {
    const man = match.men[corner];
    if (this.beat.onceUp && man.isDown) return undefined;
    this.left -= LOOKS_EVERY * STEP;
    let { apart } = seen;
    if (this.isItsTurn && man.isFree) {
      this.isItsTurn = false;
      // It feels how far his blow has sent it back.
      apart = Math.abs(man.place - match.men[across(corner)].place);
      this.start(this.answer = this.answerOnceStopped(apart));
    }
    if (this.left > 0) return undefined;
    const next = this.plan[0];
    if (next && cameToNothing(next, man)) this.plan = [];
    if (this.plan.length === 0 ? !man.isFree : this.plan[0]!.aims && man.isReeling && !man.isFree) return undefined;
    if (this.plan.length === 0) this.plan = this.think(seen);
    if (this.plan[0]!.aims) this.plan.splice(0, 1, ...this.hurtHim(apart, seen.isLow));
    // It never goes for a hold where there is none to be had, however near he was a moment ago.
    if (this.plan[0]!.press === 'throw' && Math.abs(man.place - match.men[across(corner)].place) > HOLDS_FROM) this.plan = [STEP_IN];
    this.beat = this.plan.shift()!;
    this.left = this.beat.lasts;
    const { dash, press } = this.beat;
    return dash ? `dash-${dash === 'out' ? seen.away : opposite(seen.away)}` : press;
  }

  private start(plan: Beat[]): void {
    [this.plan, this.left] = [plan, 0];
  }

  /** Stands about for so long, behind its guard if it minds what may come. */
  private waiting(lasts: number): Beat {
    return this.chance(this.skill.covers) ? { walk: 'out', crouch: true, lasts } : { lasts };
  }

  private think({ apart, isDown, isAloft, isLow, isCharged, amCharged }: Sight): Beat[] {
    const { temper, skill, mine } = this;
    const smoke = amCharged ? 0 : temper.smoke * skill.smokes;
    /** What it has smoked for has to come to something while it lasts. */
    const heavy = temper.heavy * (amCharged ? 1.8 : 1) * mine.wants('heavy');
    const goesIn = temper.goesIn * (amCharged ? 1.8 : 1) * mine.wants('heavy');
    const sweep = temper.sweep * mine.wants('low');
    const string = temper.quick * mine.wants('quick');
    /** Over a man in a crouch goes whatever is thrown standing: he has to be got from down there, or out of the air. */
    const [standing, reaching] = isLow && this.chance(skill.readsHeight) ? [0, 3] : [1, 1];
    /** What it has come to expect of him: quick punches, or anything it is best to sit out behind its guard. */
    const [quick, weighty] = [this.his.expects('quick') * MEETS, (this.his.expects('heavy') + this.his.expects('low')) * MEETS];
    const sweeps = this.his.expects('low') * MEETS;
    const charges = this.his.expects('charge') * MEETS;
    const hold = skill.throws * (HOLDS_NOW_AND_THEN + this.his.times('guard') * TIRES_OF_IT) * mine.wants('throw');
    const wary = isCharged ? skill.minds * KEEPS_OFF : 0;
    const pause = this.waiting(skill.hesitates * this.random());
    if (isDown) {
      // He can't be hit there: make room, come up to him, or take a moment.
      return this.pick([[this.liesFor < SMOKES_WITHIN[apart < NEAR ? 'beside' : 'away'] ? smoke * 9 : 0, () => [{ press: 'trick', lasts: 0.95 }]], [1, () => [{ walk: 'in', lasts: 0.25 }]], [temper.backOff, () => [{ walk: 'out', lasts: 0.35 }]], [temper.wait, () => [{ lasts: 0.3 }]]]);
    }
    if (isAloft && apart < NEAR) return this.pick([[1, () => [{ walk: 'out', lasts: 0.3 }]], [this.skill.punishes, () => [{ press: 'light', lasts: 0.3 }]]]);
    if (apart > SAFE) {
      return this.pick([
        [3, () => [{ walk: 'in', lasts: 0.3 + 0.3 * this.random() }]],
        [temper.wait * 0.6, () => [{ lasts: 0.2 + 0.4 * this.random() }]],
        [temper.leap * 0.6, () => [LEAP]],
        [smoke * (apart > DASHES_AT ? 3 : 0.2), () => [{ press: 'trick', lasts: 0.95 }]],
        [skill.dashes * 1.2, () => [{ dash: 'in', lasts: 0.3 }]],
      ]);
    }
    if (apart > NEAR) {
      return this.pick([
        [2.4, () => [{ walk: 'in', lasts: 0.12 + 0.2 * this.random() }]],
        [temper.wait, () => [this.waiting(0.15 + 0.35 * this.random())]],
        [temper.backOff * 0.4 + wary, () => [{ walk: 'out', lasts: 0.2 + 0.2 * this.random() }]],
        [skill.dashes * (hold - skill.throws * HOLDS_NOW_AND_THEN), () => [{ dash: 'in', lasts: 0.24 }, THROW, pause]],
        [skill.dashes * string * 0.6 * standing, () => [{ dash: 'in', lasts: 0.28 }, ...this.string(), pause]],
        [quick, () => this.letHimMiss()],
        [weighty / 2, () => this.outlast()],
        [charges, () => this.letHimMiss()],
        [sweeps, () => this.overHisLegs()],
        [temper.jumpIn * 0.7 * reaching, () => this.jumpIn()],
        [temper.leap * 0.4 * reaching, () => [LEAP]],
        [heavy * 0.4 * standing, () => [HEAVY, pause]],
        [apart < GOES_IN_FROM ? goesIn * 0.7 : 0, () => [GO_IN, pause]],
      ]);
    }
    if (apart > CLOSE) {
      return this.pick([
        [1.2, () => [{ walk: 'in', lasts: 0.1 + 0.12 * this.random() }]],
        [hold / 2, () => [{ walk: 'in', lasts: 0.15 }, THROW, pause]],
        // He has to come nearer for a quick one, so it meets him on his way.
        [(heavy * 1.4 + (quick / 2) * mine.wants('heavy')) * standing, () => [HEAVY, pause]],
        [goesIn * 0.4 + (quick / 2) * goesIn, () => [GO_IN, pause]],
        [quick / 2 + weighty, () => this.outlast()],
        [charges, () => this.stopACharge(apart)],
        [sweeps, () => this.overHisLegs()],
        [skill.dashes * (temper.backOff * 0.4 + quick), () => this.letHimMiss()],
        [wary, () => [this.cover = { walk: 'out', crouch: true, lasts: 0.35 }]],
        [sweep, () => [...this.fromBelow(), pause]],
        [temper.jumpIn * 0.5 * reaching, () => this.jumpIn()],
        [temper.backOff * 0.8, () => [{ walk: 'out', lasts: 0.2 + 0.25 * this.random() }]],
        [temper.wait * 0.6, () => [{ walk: 'out', lasts: 0.1 }, pause]],
      ]);
    }
    return this.pick([
      [quick + weighty, () => this.outlast()],
      [charges, () => this.stopACharge(apart)],
      [string * 2 * standing, () => [...this.string(), pause]],
      [hold, () => [THROW, pause]],
      [heavy * 0.7 * standing, () => [{ press: 'heavy', lasts: 0.45 }, pause]],
      [sweep * 0.8, () => [...this.fromBelow(), pause]],
      [sweep * 0.5, () => this.quickThenLow()],
      [temper.jumpOver * 0.6 * reaching, () => [{ press: 'jump', walk: 'in', lasts: 0.4 }]],
      [temper.backOff, () => [this.chance(skill.dashes * 0.6) ? this.leave(0.38) : { walk: 'out', lasts: 0.25 + 0.3 * this.random() }]],
      [skill.dashes * quick, () => this.letHimMiss()],
      // Nobody can see a quick one coming, so now and then it covers up just in case.
      [skill.guards * 1.2 + wary, () => [{ walk: 'out', crouch: this.chance(skill.readsHeight), lasts: 0.3 }]],
      [temper.wait * 0.3, () => [pause]],
    ]);
  }

  /** Quick punches, one into the next, and a heavy one to end on if it keeps its head. */
  private string(): Beat[] {
    const punch: Beat = { press: 'light', lasts: 0.22 };
    const beats = [punch];
    while (beats.length < 3 && this.chance(this.skill.strings)) beats.push(punch);
    if (this.chance(this.skill.strings)) beats.push({ ...HEAVY, goesOn: true });
    return beats;
  }

  private jumpIn(): Beat[] {
    return [{ press: 'jump', walk: 'in', lasts: 0.2 + 0.08 * this.random() }, { press: this.chance(0.6) ? 'heavy' : 'light', walk: 'in', lasts: 0.4 }];
  }

  /** One of some ideas, the likelier the more weight it has. */
  private pick(ideas: [weight: number, idea: () => Beat[]][]): Beat[] {
    let at = this.random() * ideas.reduce((sum, [weight]) => sum + weight, 0);
    for (const [weight, idea] of ideas) if ((at -= weight) < 0) return idea();
    return ideas[0]![1]();
  }

  private chance(of: number): boolean {
    return this.random() < of;
  }
}

const BOTH_KEYS: readonly Press[] = ['light', 'heavy'];

/** Whether he was hit out of what it was to be part of: the punch before it, or his crouch, without which it would be another blow. */
const cameToNothing = ({ goesOn, press, crouch }: Beat, man: Contestant): boolean => (!!goesOn && !man.thrown) || (!!press && !!crouch && man.isReeling);

const heldFor = ({ walk, crouch = false }: Beat, away: Facing): Held => ({ walk: walk ? (walk === 'out' ? away : opposite(away)) : null, crouch });
