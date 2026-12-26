import type { Pose } from '../rig/pose';
import { nothingFor, type Act, type Footwork, type Stance } from './act';
import { CUTS, Transition, atRest, motionOf, type FromHisLips } from './blend';
import type { Leaving } from './legs';
import type { ActName, Hands, MoveSet } from './move-set';
import { Remembered } from './remembered';

export const HANDS = ['guard', 'light', 'heavy', 'trick', 'open-arms'] as const satisfies readonly Hands[];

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
}

/** How long his upper body takes to pass into each from whatever it was doing. */
const EASE_IN: Record<Hands, number> = { guard: 0.08, light: 0.05, heavy: 0.06, trick: 0.06, 'open-arms': 0.06, reel: 0.12 };
/** A blow does it for him: his hand doesn't follow his head as it flies back. */
const KNOCKED_AWAY: FromHisLips = { follows: 0.05, takes: 0.09 };

/** When each lets the others in before it is over, in seconds from its start. */
const GIVES_WAY: Record<Exclude<Hands, 'guard' | 'reel'>, Partial<Record<ActName, number>>> = {
  light: { light: 0.18, heavy: 0.18 },
  heavy: {},
  trick: { light: 0, heavy: 0 },
  'open-arms': { light: 0, heavy: 0, trick: 0 },
};

/** A light that has landed makes way sooner, so that one blow runs into the next: for a heavy at once. */
const GIVES_WAY_ONCE_LANDED: Partial<Record<ActName, number>> = { light: 0.18, heavy: 0 };

/** Asked for again within this of when it last began, in seconds, it goes on to the next in his combination. */
const IN_A_ROW = 0.6;

/** How long he needs after the last of a string before he can do anything else, in seconds: from its start, or from when it sent the other man out of reach. */
const CATCHES_BREATH = 0.6;

const GUARDING = nothingFor(Infinity);

interface Surroundings {
  /** How his legs hold him now. An act is thrown for that stance, and stays so whatever they do next. */
  stance: () => Stance;
  /** Seconds until he lands: none when he is on the floor. */
  untilLanding: () => number;
  /** The pose they hold him in, `ahead` seconds from now. */
  carried: (ahead: number) => Pose;
  /** Hears of the steps that go with an act, and whether it follows up on a blow that has just landed. */
  onFootwork: (footwork: Footwork, followsUp: boolean) => void;
}

/** His trunk, arms and head, as what they add to the pose his legs hold him in. */
export class HandsLayer {
  private current: Hands = 'guard';
  private addition = GUARDING;
  /** The steps that go with what he does, from where he does it. */
  footwork: Footwork | undefined;
  private time = 0;
  private stance: Stance = 'standing';
  private started = 0;
  /** What he has started last, how far into his combination that was, and how long ago. */
  private string: { act: Hands; turn: number; ago: number } = { act: 'guard', turn: 0, ago: 0 };
  /** Whether what he is in the middle of has landed on the other man. */
  private landed = false;
  /** Seconds until he has got his breath back after a whole string of quick punches: that is when the other man gets his turn. */
  private breathless = 0;
  /** When he can do something else after a blow, in seconds from when it landed. */
  private freeFrom = 0;
  private readonly transition = new Transition();
  private readonly early = new Remembered<ActName>();

  constructor(private readonly moves: MoveSet, private readonly around: Surroundings) {}

  get doing(): Hands {
    return this.current;
  }

  get underway(): Underway {
    return { hands: this.current, stance: this.stance, time: this.time, id: this.started, turn: this.string.turn };
  }

  /** Starts an act, or remembers to when he can't yet: he is in the middle of another one, or about to land. */
  start(act: ActName): void {
    if (this.canStart(act)) this.enter(act);
    else this.early.keep(act);
  }

  /** A jump or a leap breaks off a trick, and a leap opens his arms unless they are busy with a punch. */
  onTakeOff(how: Leaving): void {
    const free = this.current === 'guard' || this.current === 'trick';
    if (free && how === 'leap') this.enter('open-arms');
    else if (this.current === 'trick') this.enter('guard');
  }

  get isSpent(): boolean {
    return this.breathless > 0;
  }

  /** Whether he has his hands free for anything. In the middle of his trick he hasn't. */
  get isFree(): boolean {
    return (this.current === 'guard' && !this.isSpent) || (this.current === 'reel' && this.time >= this.freeFrom);
  }

  /** His string has sent the other man out of reach, and that is the end of it. */
  catchBreath(): void {
    this.breathless = CATCHES_BREATH;
  }

  /** Lets go of whatever he is doing. He is `over` it in so many seconds, and `free` to start something else in so many. */
  breakOff({ free, over }: { free: number; over: number }): void {
    this.early.forget();
    this.freeFrom = free;
    this.breathless = 0;
    this.pass('reel', () => {
      this.string = { act: 'reel', turn: 0, ago: 0 };
      this.take('reel', 0);
      this.addition = nothingFor(over);
    });
  }

  /** Drops whatever he is doing back into his guard, with nothing left to come. */
  drop(): void {
    this.early.forget();
    if (this.current !== 'guard') this.enter('guard');
  }

  /** His blow has landed: he stops where he is, and goes on with it from `time`. */
  cutTo(time: number): void {
    this.landed = true;
    const { pose } = motionOf((ahead) => this.additionIn(ahead));
    this.time = time;
    this.transition.start(atRest(pose), motionOf((ahead) => this.sample(time + ahead, ahead)), CUTS);
  }

  /** Undoes the end of the last `advance`. */
  takeBack(seconds: number): void {
    this.time -= seconds;
    this.breathless += seconds;
    this.string.ago -= seconds;
    this.transition.advance(-seconds);
  }

  advance(deltaSeconds: number): void {
    this.time += deltaSeconds;
    this.breathless -= deltaSeconds;
    this.string.ago += deltaSeconds;
    this.transition.advance(deltaSeconds);
    // What only waits for the floor is not forgotten: it is never far off.
    if (!this.early.has((act) => this.letsIn(act) && this.isTooLateInTheAir(act))) this.early.advance(deltaSeconds);
    // Every act ends in the guard it began in, so there is nothing to pass through.
    if (this.time >= this.addition.duration) this.take('guard', this.time - this.addition.duration);
    const next = this.early.take((act) => this.canStart(act));
    if (next) this.enter(next);
  }

  seek(hands: Hands, time: number, turn: number): void {
    this.string = { act: hands, turn, ago: time };
    this.breathless = 0;
    this.take(hands, time);
    this.transition.clear();
    this.early.forget();
  }

  /** What to add to the pose his legs hold him in, `ahead` seconds from now. */
  additionIn(ahead: number): Pose {
    return this.transition.apply(this.sample(this.time + ahead, ahead), ahead);
  }

  private canStart(act: ActName): boolean {
    return this.letsIn(act) && !this.isTooLateInTheAir(act);
  }

  private isTooLateInTheAir(act: ActName): boolean {
    const left = this.around.untilLanding();
    return left > 0 && left < (this.moves.acts[act][0].airTime ?? 0);
  }

  /** Whether what he is in the middle of makes way for it. */
  private letsIn(act: ActName): boolean {
    if (this.isSpent) return false;
    if (this.current === 'guard' || this.current === 'reel') return this.isFree;
    const { [act]: from = Infinity } = this.landed && this.current === 'light' ? GIVES_WAY_ONCE_LANDED : GIVES_WAY[this.current];
    return this.time >= from;
  }

  /** The act he is in the middle of, `time` seconds from its start and `ahead` seconds from now. */
  private sample(time: number, ahead: number): Pose {
    return this.addition.sample(time, this.around.carried(ahead));
  }

  private take(hands: Hands, time: number): void {
    const stance = this.around.stance();
    const act = this.actOf(hands);
    this.current = act || hands === 'reel' ? hands : 'guard';
    this.stance = stance;
    this.addition = act?.[stance] ?? GUARDING;
    this.footwork = stance === 'airborne' ? undefined : act?.footwork?.[stance];
    this.time = time;
    this.landed = false;
  }

  private actOf(hands: Hands): Act | undefined {
    if (hands === 'guard' || hands === 'reel') return undefined;
    if (hands === 'open-arms') return this.moves.leap?.arms;
    const acts = this.moves.acts[hands];
    return acts[this.string.turn % acts.length];
  }

  private enter(hands: Hands): void {
    const followsUp = this.landed;
    const goesOn = this.string.act === hands && this.string.ago < IN_A_ROW;
    this.pass(hands, () => {
      this.string = { act: hands, turn: goesOn ? this.string.turn + 1 : 0, ago: 0 };
      this.take(hands, 0);
    });
    const { light } = this.moves.acts;
    if (hands === 'light' && this.string.turn % light.length === light.length - 1) this.catchBreath();
    if (this.footwork) this.around.onFootwork(this.footwork, followsUp);
  }

  /** Passes smoothly from whatever he was doing into what `change` has him do. */
  private pass(hands: Hands, change: () => void): void {
    const from = motionOf((ahead) => this.additionIn(ahead));
    change();
    this.started++;
    this.transition.start(from, motionOf((ahead) => this.sample(ahead, ahead)), EASE_IN[hands], hands === 'reel' ? KNOCKED_AWAY : undefined);
  }
}
