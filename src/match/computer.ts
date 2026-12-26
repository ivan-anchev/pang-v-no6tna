import { opposite, type Facing } from '../character/facing';
import { across, type Corner, type Force, type Height } from '../fight/presence';
import { NOTHING, type Held, type Orders, type Press } from './contestant';
import type { Driver } from './driver';
import type { MatchView } from './match';
import { randomFrom } from './random';
import { STEP } from './rules';
import { sideOf } from './spacing';

export const STRENGTHS = ['easy', 'medium', 'hard'] as const;
export type Strength = (typeof STRENGTHS)[number];

/** How well the computer plays. Chances are from 0 to 1. */
interface Skill {
  /** How old what it sees of the other man is, in seconds: nobody reacts faster. */
  sees: number;
  /** How likely it is to guard against a blow it sees coming, and to pick the right guard for it. */
  guards: number;
  readsHeight: number;
  /** How likely it is to go for a man who has left himself open. */
  punishes: number;
  /** How much likelier each quick punch he has just thrown makes it to be ready for the next: nobody gets far with only one idea. */
  learns: number;
  /** How likely each further blow of a string is. */
  strings: number;
  /** How long it stands about between two ideas, in seconds, at most. */
  hesitates: number;
}

const SKILLS: Record<Strength, Skill> = {
  easy: { sees: 0.42, guards: 0.3, readsHeight: 0.55, punishes: 0.2, learns: 0, strings: 0.3, hesitates: 0.75 },
  medium: { sees: 0.25, guards: 0.62, readsHeight: 0.75, punishes: 0.5, learns: 0.07, strings: 0.55, hesitates: 0.36 },
  hard: { sees: 0.22, guards: 0.9, readsHeight: 0.9, punishes: 0.8, learns: 0.16, strings: 0.75, hesitates: 0.14 },
};

/** What sort of a fighter he is: how much he likes each idea next to the others. */
export interface Temper {
  heavy: number;
  quick: number;
  sweep: number;
  jumpIn: number;
  jumpOver: number;
  leap: number;
  backOff: number;
  wait: number;
  smoke: number;
}

/** Waits for his moment and puts all his weight into it. */
export const PATIENT: Temper = { heavy: 1.5, quick: 0.9, sweep: 0.5, jumpIn: 0.4, jumpOver: 0.15, leap: 0.7, backOff: 0.7, wait: 1.3, smoke: 0.5 };
/** In and out, over and under, and a smoke in the other's face. */
export const CHEEKY: Temper = { heavy: 1.15, quick: 1.2, sweep: 1, jumpIn: 0.8, jumpOver: 0.6, leap: 0, backOff: 1.1, wait: 0.5, smoke: 0.9 };

/** Part of an idea: what it holds and for how long, and what it presses first. */
interface Beat {
  walk?: 'in' | 'out';
  crouch?: boolean;
  press?: Press;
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
  isDown: boolean;
  isAloft: boolean;
}

/** It looks and makes up its mind this often, in steps of the fight. */
const LOOKS_EVERY = 4;
/** Distances it goes by, in metres: a quick punch lands from the first, a heavy one from the second, and past the third nothing does. */
const [CLOSE, NEAR, SAFE] = [1.15, 1.62, 2.3];
/** How much of what it remembers of his quick punches is left by the next look, and how long it covers up for a whole string of them, in seconds. */
const FORGETS = 0.5 ** ((LOOKS_EVERY * STEP) / 1.5);
const OUTLASTS = 0.9;
/** How much it leans towards what beats quick punches once it expects nothing else. */
const MEETS = 30;
/** It minds blows from no further off than this. */
const MINDS = 1.9;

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
    const other = match.men[across(corner)];
    this.sights.push({
      apart: Math.abs(match.men[corner].place - other.place), away: sideOf(corner, match.men) === 1 ? 'right' : 'left',
      thrown: other.thrown && { force: other.thrown.force, height: other.thrown.height, coming: other.thrown.coming },
      isOpen: (other.doing.hands === 'trick' && !other.isFree) || (!!other.thrown?.endsString && !other.thrown.coming), isDown: other.isDown, isAloft: other.isAloft,
    });
    const looksBehind = Math.ceil(this.skill.sees / (LOOKS_EVERY * STEP));
    if (this.sights.length > looksBehind + 1) this.sights.shift();
    return this.sights.length > looksBehind ? this.sights[0] : undefined;
  }

  /** Drops what it was about to do when it sees a blow coming, or the other man wide open. */
  private react({ thrown, apart, isOpen }: Sight): void {
    const comes = !!thrown?.coming && apart < MINDS;
    this.quickOnes *= FORGETS;
    if (comes && !this.sawBlow) {
      if (this.isCovering || this.chance(this.skill.guards + this.expects)) this.guard(thrown.height);
      if (thrown.force === 'light') this.quickOnes++;
    }
    this.sawBlow = comes;
    const open = apart < NEAR && (isOpen || (!!thrown && !thrown.coming && !(this.isCovering && thrown.force === 'light')));
    if (open && !this.sawOpening && this.chance(this.skill.punishes + this.expects)) this.start(apart < CLOSE ? this.string() : [{ press: 'heavy', walk: 'in', lasts: 0.4 }]);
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
    const low = this.chance(this.skill.readsHeight) ? height === 'low' : height !== 'low';
    this.cover = { walk: 'out', crouch: low, lasts: 0.3 + 0.15 * this.random() };
    this.start(this.chance(this.expects) ? this.outlast(low) : [this.cover]);
  }

  /** Covers up for a whole string, and hits back while he is out of breath. */
  private outlast(low = false): Beat[] {
    this.cover = { walk: 'out', crouch: low, lasts: OUTLASTS, untilOpen: true };
    return [this.cover, { press: 'heavy', walk: 'in', lasts: 0.45 }];
  }

  /** Goes on with its plan, or makes a new one. Returns what it presses now. */
  private follow(seen: Sight, match: MatchView, corner: Corner): Press | undefined {
    this.left -= LOOKS_EVERY * STEP;
    if (this.left > 0) return undefined;
    if (this.plan.length === 0) {
      if (!match.men[corner].isFree) return undefined;
      this.plan = this.think(seen);
    }
    this.beat = this.plan.shift()!;
    this.left = this.beat.lasts;
    return this.beat.press;
  }

  private start(plan: Beat[]): void {
    [this.plan, this.left] = [plan, 0];
  }

  private think({ apart, isDown, isAloft }: Sight): Beat[] {
    const { temper } = this;
    const pause = { lasts: this.skill.hesitates * this.random() };
    if (isDown) {
      // He can't be hit there: make room, come up to him, or take a moment.
      return this.pick([[temper.smoke * (apart > NEAR ? 1.5 : 0), () => [{ press: 'trick', lasts: 1.2 }]], [1, () => [{ walk: 'in', lasts: 0.25 }]], [temper.backOff, () => [{ walk: 'out', lasts: 0.35 }]], [temper.wait, () => [{ lasts: 0.3 }]]]);
    }
    if (isAloft && apart < NEAR) return this.pick([[1, () => [{ walk: 'out', lasts: 0.3 }]], [this.skill.punishes, () => [{ press: 'light', lasts: 0.3 }]]]);
    if (apart > SAFE) {
      return this.pick([
        [3, () => [{ walk: 'in', lasts: 0.3 + 0.3 * this.random() }]],
        [temper.wait * 0.6, () => [{ lasts: 0.2 + 0.4 * this.random() }]],
        [temper.leap * 0.6, () => [{ press: 'leap', walk: 'in', lasts: 0.6 }]],
        [temper.smoke * (apart > SAFE + 0.4 ? 0.8 : 0.2), () => [{ press: 'trick', lasts: 1.3 }]],
      ]);
    }
    if (apart > NEAR) {
      return this.pick([
        [2.4, () => [{ walk: 'in', lasts: 0.12 + 0.2 * this.random() }]],
        [temper.wait, () => [{ lasts: 0.15 + 0.35 * this.random() }]],
        [temper.backOff * 0.4, () => [{ walk: 'out', lasts: 0.2 + 0.2 * this.random() }]],
        [temper.jumpIn * 0.7, () => this.jumpIn()],
        [temper.leap * 0.4, () => [{ press: 'leap', walk: 'in', lasts: 0.6 }]],
        [temper.heavy * 0.4, () => [{ press: 'heavy', walk: 'in', lasts: 0.45 }, pause]],
      ]);
    }
    if (apart > CLOSE) {
      return this.pick([
        [1.2, () => [{ walk: 'in', lasts: 0.1 + 0.12 * this.random() }]],
        // He has to come nearer for a quick one, so it meets him on his way.
        [temper.heavy * 1.4 + (this.expects * MEETS) / 2, () => [{ press: 'heavy', walk: 'in', lasts: 0.45 }, pause]],
        [(this.expects * MEETS) / 2, () => this.outlast()],
        [temper.sweep, () => [{ crouch: true, lasts: 0.08 }, { press: 'heavy', crouch: true, lasts: 0.35 }, pause]],
        [temper.jumpIn * 0.5, () => this.jumpIn()],
        [temper.backOff * 0.8, () => [{ walk: 'out', lasts: 0.2 + 0.25 * this.random() }]],
        [temper.wait * 0.6, () => [{ walk: 'out', lasts: 0.1 }, pause]],
      ]);
    }
    return this.pick([
      [this.expects * MEETS, () => this.outlast()],
      [temper.quick * 2, () => [...this.string(), pause]],
      [temper.heavy * 0.7, () => [{ press: 'heavy', lasts: 0.45 }, pause]],
      [temper.sweep * 0.8, () => [{ crouch: true, lasts: 0.08 }, { press: 'heavy', crouch: true, lasts: 0.35 }, pause]],
      [temper.sweep * 0.5, () => [{ crouch: true, lasts: 0.08 }, { press: 'light', crouch: true, lasts: 0.2 }, { press: 'heavy', crouch: true, lasts: 0.4 }]],
      [temper.jumpOver * 0.6, () => [{ press: 'jump', walk: 'in', lasts: 0.4 }]],
      [temper.backOff, () => [{ walk: 'out', lasts: 0.25 + 0.3 * this.random() }]],
      // Nobody can see a quick one coming, so now and then it covers up just in case.
      [this.skill.guards * 1.2, () => [{ walk: 'out', crouch: this.chance(0.35), lasts: 0.3 }]],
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
