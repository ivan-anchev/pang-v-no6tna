import { opposite, type Facing } from '../character/facing';
import { across, type Corner, type Force, type Height } from '../fight/presence';
import { NOTHING, type Dash, type Held, type Orders, type Press } from './contestant';
import type { Driver } from './driver';
import type { MatchView } from './match';
import { randomFrom } from './random';
import { STEP } from './rules';
import { SKILLS, type Skill, type Strength, type Temper } from './skills';
import { sideOf } from './spacing';

/** Part of an idea: what it holds and for how long, and what it presses first. */
interface Beat {
  walk?: 'in' | 'out';
  crouch?: boolean;
  press?: Press;
  dash?: 'in' | 'out';
  lasts: number;
  /** Whether it is over as soon as the other man leaves himself open. */
  untilOpen?: boolean;
}

/** What it knows of the two at one moment. */
interface Sight {
  apart: number;
  /** Which way along the stage is away from the other man. */
  away: Facing;
  /** The blow the other man has on its way, or is pulling back. */
  thrown: { force: Force; height: Height; coming: boolean } | null;
  /** Whether he can do nothing just now: he is on his smoke, or on his way back from the last of a string. */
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
  /** Whether it is on the floor itself. */
  amDown: boolean;
}

/** It looks and makes up its mind this often, in steps of the fight. */
const LOOKS_EVERY = 4;
/** Distances it goes by, in metres: a quick punch lands from the first, a heavy one from the second, and past the third nothing does. */
const [CLOSE, NEAR, SAFE] = [1.15, 1.62, 2.3];
/** From no further off than this it gets to a man who smokes before he is through with it, if it dashes in. */
const DASHES_AT = 2.7;
/** How much of what it remembers of his quick punches is left by the next look, and how long it covers up for a whole string of them, in seconds. */
const FORGETS = 0.5 ** ((LOOKS_EVERY * STEP) / 1.5);
const OUTLASTS = 0.9;
/** How much it leans towards what beats quick punches once it expects nothing else. */
const MEETS = 30;
/** It minds blows from no further off than this. */
const MINDS = 1.9;
/** How much likelier it is to guard against a man who has smoked for his blow. */
const WARY = 0.15;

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
  /** The last time it covered up. */
  private cover: Beat | null = null;
  /** What it holds down for that. */
  private holds: Held = NOTHING.held;
  /** What it has seen of the other man and already made up its mind about. */
  private sawBlow = false;
  private sawOpening = false;
  private sawItStopped = false;
  private sawHimStopped = false;
  private sawItFall = false;
  /** Whether it is its turn, as soon as it can do anything. */
  private isItsTurn = false;
  /** How many quick punches it has seen of late: each counts for less as time goes by. */
  private quickOnes = 0;

  constructor(strength: Strength, private readonly temper: Temper, seed: number) {
    this.random = randomFrom(seed);
    this.skill = SKILLS[strength];
  }

  next(match: MatchView, corner: Corner): Orders {
    if (this.steps++ % LOOKS_EVERY !== 0) return { held: this.holds, presses: [] };
    const seen = this.look(match, corner);
    if (!seen) return NOTHING;
    this.react(seen);
    const press = this.follow(seen, match, corner);
    this.holds = heldFor(this.beat, seen.away);
    return { held: this.holds, presses: press ? [press] : [] };
  }

  /** Takes in how things are now, and returns how they were as long ago as it takes to see them. */
  private look(match: MatchView, corner: Corner): Sight | undefined {
    const [man, other] = [match.men[corner], match.men[across(corner)]];
    const isSmoking = other.doing.hands === 'trick' && !other.isFree;
    const last = match.blows.at(-1);
    this.sights.push({
      apart: Math.abs(man.place - other.place), away: sideOf(corner, match.men) === 1 ? 'right' : 'left',
      thrown: other.thrown && { force: other.thrown.force, height: other.thrown.height, coming: other.thrown.coming },
      isOpen: isSmoking || (!!other.thrown?.endsString && !other.thrown.coming), isDown: other.isDown, isAloft: other.isAloft, amDown: man.isDown,
      isSmoking, isCharged: match.charged[across(corner)] !== null, amCharged: match.charged[corner] !== null, hasStoppedMe: !!man.thrown?.landed && last?.by === corner && last.guarded,
      haveStoppedHim: !man.isFree && last?.on === corner && last.guarded && last.force !== 'light',
    });
    const looksBehind = Math.ceil(this.skill.sees / (LOOKS_EVERY * STEP));
    if (this.sights.length > looksBehind + 1) this.sights.shift();
    return this.sights.length > looksBehind ? this.sights[0] : undefined;
  }

  /** Drops what it was about to do when it sees a blow coming, or the other man wide open. */
  private react({ thrown, apart, isOpen, isSmoking, isCharged, hasStoppedMe, haveStoppedHim, amDown }: Sight): void {
    if (amDown && !this.sawItFall && this.chance(this.skill.hurries)) this.start([{ press: 'light', lasts: 0.1 }]);
    this.sawItFall = amDown;
    this.isItsTurn &&= haveStoppedHim;
    if (amDown) return;
    const comes = !!thrown?.coming && apart < MINDS;
    this.quickOnes *= FORGETS;
    if (comes && !this.sawBlow) {
      if (this.isCovering || this.chance(this.skill.guards + this.expects + (isCharged ? this.skill.minds * WARY : 0))) this.guard(thrown.height);
      if (thrown.force === 'light') this.quickOnes++;
    }
    this.sawBlow = comes;
    if (hasStoppedMe && !this.sawItStopped && this.chance(this.skill.gives)) this.start(this.letHimHaveHisTurn());
    this.sawItStopped = hasStoppedMe;
    if (haveStoppedHim && !this.sawHimStopped) this.isItsTurn = this.chance(this.skill.punishes);
    this.sawHimStopped = haveStoppedHim;
    const open = (isSmoking && apart < DASHES_AT) || apart < NEAR && (isOpen || (!!thrown && !thrown.coming && !(this.isCovering && thrown.force === 'light')));
    if (open && !this.sawOpening && this.chance(this.skill.punishes + this.expects)) this.start(this.goForHim(apart));
    this.sawOpening = open;
    if (isOpen && this.beat.untilOpen) this.left = 0;
  }

  /** Whether it has its guard up against what it saw coming: it keeps it there for the rest of a string. */
  private get isCovering(): boolean {
    return this.beat === this.cover && this.left > 0;
  }

  /** How much more it reckons with another quick punch than it would with a stranger's. */
  private get expects(): number {
    return this.skill.learns * this.quickOnes;
  }

  /** Covers up. Whoever keeps throwing the same punch gets it back as soon as his string is over. */
  private guard(height: Height): void {
    // Down behind its guard it stops all but what comes from the air.
    const low = this.chance(this.skill.readsHeight) === (height !== 'flying');
    this.cover = { walk: 'out', crouch: low, lasts: 0.3 + 0.15 * this.random() };
    this.start(this.chance(this.expects) ? this.outlast(low) : [this.cover]);
  }

  /** The quickest way to hurt a man who can do nothing about it, from so far off. */
  private goForHim(apart: number): Beat[] {
    if (apart < CLOSE) return this.string();
    const heavy: Beat = { press: 'heavy', walk: 'in', lasts: 0.4 };
    return apart < NEAR ? [heavy] : [{ dash: 'in', lasts: 0.26 }, heavy];
  }

  /** His guard has stopped a blow, and he is free first: covers up for what he does with that, or is gone. */
  private letHimHaveHisTurn(): Beat[] {
    if (this.chance(this.skill.dashes * 0.3)) return [{ dash: 'out', lasts: 0.36 }];
    this.cover = { walk: 'out', crouch: true, lasts: 0.3 + 0.2 * this.random() };
    return [this.cover];
  }

  /** Out of reach of what he throws as he comes, and a heavy one for him on his way back from it. */
  private letHimMiss(): Beat[] {
    return [{ dash: 'out', lasts: 0.4 }, { press: 'heavy', walk: 'in', lasts: 0.45 }];
  }

  /** Covers up for a whole string, and hits back while he is out of breath. */
  private outlast(low = true): Beat[] {
    this.cover = { walk: 'out', crouch: low, lasts: OUTLASTS, untilOpen: true };
    return [this.cover, { press: 'heavy', walk: 'in', lasts: 0.45 }];
  }

  /** Goes on with its plan, or makes a new one. Returns what it presses now. */
  private follow(seen: Sight, match: MatchView, corner: Corner): Press | Dash | undefined {
    this.left -= LOOKS_EVERY * STEP;
    if (this.isItsTurn && match.men[corner].isFree) {
      this.isItsTurn = false;
      this.start(this.goForHim(seen.apart));
    }
    if (this.left > 0) return undefined;
    if (this.plan.length === 0) {
      if (!match.men[corner].isFree) return undefined;
      this.plan = this.think(seen);
    }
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

  private think({ apart, isDown, isAloft, isCharged, amCharged }: Sight): Beat[] {
    const { temper, skill } = this;
    const smoke = amCharged ? 0 : temper.smoke * skill.smokes;
    /** What it has smoked for has to come to something while it lasts. */
    const heavy = temper.heavy * (amCharged ? 1.8 : 1);
    const wary = isCharged ? skill.minds : 0;
    const pause = this.waiting(skill.hesitates * this.random());
    if (isDown) {
      // He can't be hit there: make room, come up to him, or take a moment.
      return this.pick([[smoke * (apart > CLOSE ? 5 : 1.5), () => [{ press: 'trick', lasts: 0.95 }]], [1, () => [{ walk: 'in', lasts: 0.25 }]], [temper.backOff, () => [{ walk: 'out', lasts: 0.35 }]], [temper.wait, () => [{ lasts: 0.3 }]]]);
    }
    if (isAloft && apart < NEAR) return this.pick([[1, () => [{ walk: 'out', lasts: 0.3 }]], [this.skill.punishes, () => [{ press: 'light', lasts: 0.3 }]]]);
    if (apart > SAFE) {
      return this.pick([
        [3, () => [{ walk: 'in', lasts: 0.3 + 0.3 * this.random() }]],
        [temper.wait * 0.6, () => [{ lasts: 0.2 + 0.4 * this.random() }]],
        [temper.leap * 0.6, () => [{ press: 'leap', walk: 'in', lasts: 0.6 }]],
        [smoke * (apart > DASHES_AT ? 1.6 : 0.2), () => [{ press: 'trick', lasts: 0.95 }]],
        [skill.dashes * 1.2, () => [{ dash: 'in', lasts: 0.3 }]],
      ]);
    }
    if (apart > NEAR) {
      return this.pick([
        [2.4, () => [{ walk: 'in', lasts: 0.12 + 0.2 * this.random() }]],
        [temper.wait, () => [this.waiting(0.15 + 0.35 * this.random())]],
        [temper.backOff * 0.4 + wary * 2, () => [{ walk: 'out', lasts: 0.2 + 0.2 * this.random() }]],
        [skill.dashes * temper.quick * 0.6, () => [{ dash: 'in', lasts: 0.28 }, ...this.string(), pause]],
        [this.expects * MEETS, () => this.letHimMiss()],
        [temper.jumpIn * 0.7, () => this.jumpIn()],
        [temper.leap * 0.4, () => [{ press: 'leap', walk: 'in', lasts: 0.6 }]],
        [heavy * 0.4, () => [{ press: 'heavy', walk: 'in', lasts: 0.45 }, pause]],
      ]);
    }
    if (apart > CLOSE) {
      return this.pick([
        [1.2, () => [{ walk: 'in', lasts: 0.1 + 0.12 * this.random() }]],
        // He has to come nearer for a quick one, so it meets him on his way.
        [heavy * 1.4 + (this.expects * MEETS) / 2, () => [{ press: 'heavy', walk: 'in', lasts: 0.45 }, pause]],
        [(this.expects * MEETS) / 2, () => this.outlast()],
        [skill.dashes * (temper.backOff * 0.4 + this.expects * MEETS), () => this.letHimMiss()],
        [wary * 2, () => [this.cover = { walk: 'out', crouch: true, lasts: 0.35 }]],
        [temper.sweep, () => [{ crouch: true, lasts: 0.08 }, { press: 'heavy', crouch: true, lasts: 0.35 }, pause]],
        [temper.jumpIn * 0.5, () => this.jumpIn()],
        [temper.backOff * 0.8, () => [{ walk: 'out', lasts: 0.2 + 0.25 * this.random() }]],
        [temper.wait * 0.6, () => [{ walk: 'out', lasts: 0.1 }, pause]],
      ]);
    }
    return this.pick([
      [this.expects * MEETS, () => this.outlast()],
      [temper.quick * 2, () => [...this.string(), pause]],
      [heavy * 0.7, () => [{ press: 'heavy', lasts: 0.45 }, pause]],
      [temper.sweep * 0.8, () => [{ crouch: true, lasts: 0.08 }, { press: 'heavy', crouch: true, lasts: 0.35 }, pause]],
      [temper.sweep * 0.5, () => [{ crouch: true, lasts: 0.08 }, { press: 'light', crouch: true, lasts: 0.2 }, { press: 'heavy', crouch: true, lasts: 0.4 }]],
      [temper.jumpOver * 0.6, () => [{ press: 'jump', walk: 'in', lasts: 0.4 }]],
      [temper.backOff, () => [this.chance(skill.dashes * 0.6) ? { dash: 'out', lasts: 0.38 } : { walk: 'out', lasts: 0.25 + 0.3 * this.random() }]],
      [skill.dashes * this.expects * MEETS, () => this.letHimMiss()],
      // Nobody can see a quick one coming, so now and then it covers up just in case.
      [skill.guards * 1.2 + wary * 2, () => [{ walk: 'out', crouch: this.chance(skill.readsHeight), lasts: 0.3 }]],
      [temper.wait * 0.3, () => [pause]],
    ]);
  }

  /** Quick punches, one into the next, and a heavy one to end on if it keeps its head. */
  private string(): Beat[] {
    const beats: Beat[] = [{ press: 'light', lasts: 0.22 }];
    while (beats.length < 3 && this.chance(this.skill.strings)) beats.push({ press: 'light', lasts: 0.22 });
    if (this.chance(this.skill.strings)) beats.push({ press: 'heavy', walk: 'in', lasts: 0.45 });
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

const heldFor = ({ walk, crouch = false }: Beat, away: Facing): Held => ({ walk: walk ? (walk === 'out' ? away : opposite(away)) : null, crouch });
