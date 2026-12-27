import type { Pose } from '../rig/pose';
import { nothingFor, onAWalk, type Act, type Addition, type Footwork, type Stance, type WayBack } from './act';
import { CUTS, Transition, atRest, motionOf, type FromHisLips } from './blend';
import type { Leaving } from './legs';
import { WHOLE, type ActName, type Hands, type MoveSet, type Whole } from './move-set';
import { withTheRestIn } from './pace';
import { Remembered } from './remembered';
import { SPECIALS, type Special, type SpecialBlow } from './special';

export const HANDS = ['guard', 'light', 'heavy', 'trick', ...SPECIALS, 'open-arms'] as const satisfies readonly Hands[];

/** What he is in the middle of, and which one it is of all he has started. */
export interface Underway {
  hands: Hands;
  /** How his legs held him as he started it. */
  stance: Stance;
  /** Seconds since then. */
  time: number;
  id: number;
  /** How far into his combination it is: what he strikes with first is 0. */
  turn: number;
  /** Whether it is a heavy with a drag of smoke behind it. */
  charged: boolean;
  /** Whether it is the last of that. */
  endsString: boolean;
  /** Whether it has landed on the other man, or on his guard. */
  hasLanded: boolean;
}

/** How long his upper body takes to pass into each from whatever it was doing. */
const EASE_IN: Record<Hands, number> = { guard: 0.08, light: 0.05, heavy: 0.06, trick: 0.06, 'special-up': 0.05, 'special-ahead': 0.06, 'open-arms': 0.06, reel: 0.12, grab: 0.05, throw: 0.1, shove: 0.06 };
/** A blow does it for him: his hand doesn't follow his head as it flies back. */
const KNOCKED_AWAY: FromHisLips = { follows: 0.05, takes: 0.09 };

/** When each lets the others in before it is over, in seconds from its start. The last of a string lets nothing in. */
const GIVES_WAY: Record<Exclude<Hands, 'guard' | Whole>, Partial<Record<ActName, number>>> = {
  light: { light: 0.2, heavy: 0.2, 'special-up': 0.2, 'special-ahead': 0.2 },
  heavy: {},
  'special-up': {},
  'special-ahead': {},
  trick: { light: 0, heavy: 0, 'special-up': 0, 'special-ahead': 0 },
  'open-arms': { light: 0, heavy: 0, trick: 0 },
};

/** A light that has landed, on a guard too, makes way so soon after it did, so that one blow runs into the next: for one with his weight behind it at once. */
const GIVES_WAY_ONCE_LANDED: Partial<Record<ActName, number>> = { light: 0.07, heavy: 0, 'special-up': 0, 'special-ahead': 0 };

/** How long before he lands he can ask for a blow that all of him throws, in seconds. */
const SPECIAL_WAITS = 0.2;

/** A heavy that follows up on a light that has just landed is thrown out of that: he is this far into it at once, in seconds. */
const RUNS_INTO = 0.05;

/** Asked for again within this of when it last began, in seconds, it goes on to the next in his combination. */
const IN_A_ROW = 0.6;

/** A light or a heavy he has only just set out on, so many seconds ago at most, still makes way for a hold: nobody gets two keys down at the very same moment. */
export const JUST_SET_OUT = 0.055;

const GUARDING = nothingFor(Infinity);

const isSpecial = (hands: Hands): hands is Special => SPECIALS.some((each) => each === hands);
const isWhole = (hands: Hands): hands is Whole => WHOLE.some((each) => each === hands);

interface Surroundings {
  /** Which way they go on walking him under something quick, if they do. */
  walksOnUnder: (footwork: Footwork) => 'forward' | 'back' | null;
  /** How his legs hold him now. An act is thrown for that stance, and stays so whatever they do next. */
  stance: () => Stance;
  /** Whether his legs are far enough with what they do for him to start it. */
  letsStart: (act: ActName) => boolean;
  /** Seconds until he lands: none when he is on the floor. */
  untilLanding: () => number;
  /** The pose they hold him in, `ahead` seconds from now. */
  carried: (ahead: number) => Pose;
  /** Hears of the steps that go with an act, whether it follows up on a clean blow that has just landed, how far into it he starts, in seconds, and what his hands do meanwhile. */
  onFootwork: (footwork: Footwork, followsUp: boolean, from: number, does: Addition) => void;
}

/** His trunk, arms and head, as what they add to the pose his legs hold him in. */
export class HandsLayer {
  private current: Hands = 'guard';
  private addition = GUARDING;
  /** The steps that go with what he does, from where he does it. */
  footwork: Footwork | undefined;
  private time = 0;
  private stance: Stance = 'standing';
  /** Whether his next heavy has a drag of smoke behind it, and whether the one he is in the middle of does. */
  private charged = false;
  private isCharged = false;
  private started = 0;
  /** Whether he went into it straight out of something else, as in a string. */
  private goesOnFrom = false;
  /** What he has started last, how far into his combination that was, and how long ago. */
  private string: { act: Hands; turn: number; ago: number } = { act: 'guard', turn: 0, ago: 0 };
  /** What became of what he is in the middle of, if it has landed on the other man, and how long ago. */
  private landed: { clean: boolean; ago: number } | null = null;
  /** When he can do something else after a blow, in seconds from when it landed. */
  private freeFrom = 0;
  private readonly transition = new Transition();
  private readonly early = new Remembered<ActName>();

  constructor(private readonly moves: MoveSet, private readonly around: Surroundings) {}

  get doing(): Hands {
    return this.current;
  }

  get underway(): Underway {
    return { hands: this.current, stance: this.stance, time: this.time, id: this.started, turn: this.string.turn, charged: this.isCharged, endsString: this.endsString, hasLanded: this.landed !== null };
  }

  charge(charged: boolean): void {
    this.charged = charged;
  }

  /** Starts an act, or remembers to when he can't yet: he is in the middle of another one, or about to land. */
  start(act: ActName): void {
    this.early.keep(act);
    this.startWhatWaits();
  }

  /** A jump or a leap breaks off a trick, and a leap opens his arms unless they are busy with a punch. */
  onTakeOff(how: Leaving): void {
    const free = this.current === 'guard' || this.current === 'trick';
    if (free && how === 'leap') this.enter('open-arms');
    else if (this.current === 'trick') this.enter('guard');
  }

  /** Whether he has his hands free for anything. In the middle of his trick he hasn't until he has got out of it what there is. */
  get isFree(): boolean {
    return this.current === 'guard' || this.time >= (this.addition.freeFrom ?? Infinity) || this.isOutOfTheAir || (isWhole(this.current) && this.time >= this.freeFrom);
  }

  /** Whether he is back on the floor from a jump in which he struck: that is the end of the blow. */
  private get isOutOfTheAir(): boolean {
    return this.isStriking && this.stance === 'airborne' && this.around.untilLanding() === 0;
  }

  /** Whether he could go for a hold instead of what he is doing: he does nothing, or has only just set out on the first of a string. */
  get makesWayForHold(): boolean {
    return this.isFree || (this.isStriking && !this.goesOnFrom && !this.landed && this.time <= JUST_SET_OUT);
  }

  get isStriking(): boolean {
    return this.current === 'light' || this.current === 'heavy' || isSpecial(this.current);
  }

  /** The blow only he has that he is in the middle of, if he is. */
  get special(): SpecialBlow | null {
    return isSpecial(this.current) ? this.specialOf(this.current) ?? null : null;
  }

  private specialOf(special: Special): SpecialBlow | undefined {
    return this.moves.specials[special === 'special-up' ? 'up' : 'ahead'];
  }

  /** Whether he is throwing the last of a string of quick punches. */
  private get endsString(): boolean {
    const { light } = this.moves.acts;
    return this.current === 'light' && this.stance !== 'airborne' && this.string.turn % light.length === light.length - 1;
  }

  /** His blow has landed, `clean` or on a guard. */
  hasLanded(clean: boolean): void {
    this.landed = { clean, ago: 0 };
  }

  /** Lets go of whatever he is doing as something takes all of him, which says how soon he is `over` it and how soon `free` to start something, in seconds. */
  breakOff(takesHisLegs: () => { free: number; over: number }, whole: Whole = 'reel'): void {
    this.early.forget();
    // Where his hands are depends on what his legs are doing: they have to be seen before that changes.
    this.pass(whole, () => {
      const { free, over } = takesHisLegs();
      this.freeFrom = free;
      this.string = { act: whole, turn: 0, ago: 0 };
      this.take(whole, 0);
      this.addition = nothingFor(over);
    });
  }

  /** Drops whatever he is doing back into his guard, with nothing left to come. */
  drop(): void {
    this.early.forget();
    if (this.current !== 'guard') this.enter('guard');
  }

  /** Drops the smoke he is having, or was about to have. */
  dropTrick(): void {
    this.early.forget();
    if (this.current === 'trick') this.enter('guard');
  }

  /** His blow has landed: he goes on from there, at rest if it goes no further and he is on its way back at once. */
  cutTo(back: WayBack): void {
    const [{ pose }, goesOn] = [motionOf((ahead) => this.additionIn(ahead)), back.from === this.time];
    this.time = back.from;
    this.addition = withTheRestIn(this.addition, back);
    if (goesOn) return;
    this.transition.start(atRest(pose), motionOf((ahead) => this.sample(back.from + ahead, ahead)), CUTS);
  }

  /** The same as his legs do while a blow holds him. */
  give(seconds: number): void {
    this.time += seconds;
    this.transition.advance(seconds);
    this.freeFrom += seconds;
    this.addition = { ...this.addition, duration: this.addition.duration + seconds };
  }

  /** Gets a little further into a blow while that holds him. */
  runOn(seconds: number): void {
    this.time += seconds;
    this.transition.advance(seconds);
  }

  /** Undoes the end of the last `advance`. */
  takeBack(seconds: number): void {
    this.time -= seconds;
    this.string.ago -= seconds;
    this.transition.advance(-seconds);
  }

  advance(deltaSeconds: number): void {
    this.time += deltaSeconds;
    if (this.landed) this.landed.ago += deltaSeconds;
    this.string.ago += deltaSeconds;
    this.transition.advance(deltaSeconds);
    if (!this.early.has((act) => this.onlyWaitsForHisLegs(act))) this.early.advance(deltaSeconds);
    // Every act ends in the guard it began in, so there is nothing to pass through.
    if (this.time >= this.addition.duration) this.take('guard', this.time - this.addition.duration);
    this.startWhatWaits();
  }

  /** Starts what was asked for last, if he can by now. */
  private startWhatWaits(): void {
    const next = this.early.take((act) => this.canStart(act));
    if (next) this.enter(next);
  }

  seek(hands: Hands, time: number, turn: number, charged: boolean): void {
    this.charged = charged;
    this.string = { act: hands, turn, ago: time };
    this.take(hands, time);
    this.transition.clear();
    this.early.forget();
  }

  /** What to add to the pose his legs hold him in, `ahead` seconds from now. */
  additionIn(ahead: number): Pose {
    return this.transition.apply(this.sample(this.time + ahead, ahead), ahead);
  }

  private canStart(act: ActName): boolean {
    return this.letsIn(act) && !this.isTooLateInTheAir(act) && this.around.letsStart(act);
  }

  /** That is not forgotten: they are never far off. A blow that all of him throws would come as a surprise after most of a jump. */
  private onlyWaitsForHisLegs(act: ActName): boolean {
    return this.letsIn(act) && !this.canStart(act) && !(isSpecial(act) && this.around.untilLanding() > SPECIAL_WAITS);
  }

  private isTooLateInTheAir(act: ActName): boolean {
    const left = this.around.untilLanding();
    return left > 0 && left < (this.firstOf(act)?.airTime ?? 0);
  }

  private firstOf(act: ActName): Act | undefined {
    return isSpecial(act) ? this.specialOf(act)?.act : this.moves.acts[act][0];
  }

  /** Whether what he is in the middle of makes way for it. */
  private letsIn(act: ActName): boolean {
    if (this.isFree) return true;
    if (this.current === 'guard' || isWhole(this.current) || this.endsString) return false;
    if (this.landed && this.current === 'light') return this.landed.ago >= (GIVES_WAY_ONCE_LANDED[act] ?? Infinity);
    return this.time >= (GIVES_WAY[this.current][act] ?? Infinity);
  }

  /** The act he is in the middle of, `time` seconds from its start and `ahead` seconds from now. */
  private sample(time: number, ahead: number): Pose {
    return this.addition.sample(time, this.around.carried(ahead), Math.max(0, this.around.untilLanding() - ahead));
  }

  private take(hands: Hands, time: number): void {
    const stance = this.around.stance();
    this.isCharged = hands === 'heavy' && this.charged;
    const act = this.actOf(hands);
    this.current = act || isWhole(hands) ? hands : 'guard';
    this.stance = stance;
    const addition = act?.[stance] ?? GUARDING;
    this.footwork = stance === 'airborne' ? undefined : act?.footwork?.[stance];
    const walks = this.footwork && !this.footwork.seenThrough ? this.around.walksOnUnder(this.footwork) : null;
    this.addition = walks ? onAWalk(addition, walks) : addition;
    this.time = time;
    this.landed = null;
  }

  private actOf(hands: Hands): Act | undefined {
    if (hands === 'guard' || isWhole(hands)) return undefined;
    if (hands === 'open-arms') return this.moves.leap?.arms;
    if (isSpecial(hands)) return this.specialOf(hands)?.act;
    if (this.isCharged) return this.moves.charged;
    const acts = this.moves.acts[hands];
    return acts[this.string.turn % acts.length];
  }

  private enter(hands: Hands): void {
    const followsUp = this.landed?.clean ?? false;
    const goesOn = this.string.act === hands && this.string.ago < IN_A_ROW;
    const from = followsUp && hands === 'heavy' ? RUNS_INTO : 0;
    this.goesOnFrom = !this.isFree;
    this.pass(hands, () => {
      this.string = { act: hands, turn: goesOn ? this.string.turn + 1 : 0, ago: 0 };
      this.take(hands, from);
    });
    if (this.footwork) this.around.onFootwork(this.footwork, followsUp, from, this.addition);
  }

  /** Passes smoothly from whatever he was doing into what `change` has him do. */
  private pass(hands: Hands, change: () => void): void {
    const from = motionOf((ahead) => this.additionIn(ahead));
    change();
    this.started++;
    this.transition.start(from, motionOf((ahead) => this.sample(this.time + ahead, ahead)), EASE_IN[hands], hands === 'reel' ? KNOCKED_AWAY : undefined);
  }
}
