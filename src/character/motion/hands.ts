import { mapPose, type Pose } from '../rig/pose';
import type { Act, Addition, Stance } from './act';
import { Transition, motionOf } from './blend';
import { GUARD } from './guard';
import type { Leaving } from './legs';
import { ATTACKS, type Attack } from './moves/attacks';
import { OPEN_ARMS } from './moves/leap';
import { SMOKE } from './moves/smoke';
import { Remembered } from './remembered';
import type { Move } from './track';

/** What his upper body plays once when asked for. */
export type ActName = Attack | 'smoke';
/** What his upper body does, whatever his legs are doing. A leap opens his arms of its own accord. */
export type Hands = 'guard' | 'open-arms' | ActName;

const ACTS: Record<Exclude<Hands, 'guard'>, Act> = { ...ATTACKS, smoke: SMOKE, 'open-arms': OPEN_ARMS };
export const HANDS = ['guard', ...Object.keys(ACTS)] as Hands[];

/** How long his upper body takes to pass into each from whatever it was doing. */
const EASE_IN: Record<Hands, number> = { guard: 0.08, light: 0.05, heavy: 0.06, smoke: 0.06, 'open-arms': 0.06 };

/** When each lets the others in before it is over, in seconds from its start. */
const GIVES_WAY: Record<Exclude<Hands, 'guard'>, Partial<Record<ActName, number>>> = {
  light: { light: 0.15, heavy: 0.15 },
  heavy: {},
  smoke: { light: 0, heavy: 0 },
  'open-arms': { light: 0, heavy: 0, smoke: 0 },
};

const GUARDING: Addition = { duration: Infinity, sample: () => NOTHING };
const NOTHING = mapPose(GUARD, () => [0, 0, 0]);

interface Surroundings {
  /** How his legs hold him now. An act is thrown for that stance, and stays so whatever they do next. */
  stance: () => Stance;
  /** Hears of the steps that go with an act. */
  onFootwork: (footwork: Move) => void;
}

/** His trunk, arms and head, as what they add to the pose his legs hold him in. */
export class HandsLayer {
  private current: Hands = 'guard';
  private addition = GUARDING;
  private time = 0;
  private readonly transition = new Transition();
  private readonly early = new Remembered<ActName>();

  constructor(private readonly around: Surroundings) {}

  get doing(): Hands {
    return this.current;
  }

  /** Starts an act, or remembers to when the one he is in the middle of has yet to let it in. */
  start(act: ActName): void {
    if (this.letsIn(act)) this.enter(act);
    else this.early.keep(act);
  }

  /** A jump or a leap breaks off a smoke, and a leap opens his arms unless they are busy with a punch. */
  onTakeOff(how: Leaving): void {
    const free = this.current === 'guard' || this.current === 'smoke';
    if (free && how === 'leap') this.enter('open-arms');
    else if (this.current === 'smoke') this.enter('guard');
  }

  advance(deltaSeconds: number): void {
    this.time += deltaSeconds;
    this.transition.advance(deltaSeconds);
    this.early.advance(deltaSeconds);
    // Every act ends in the guard it began in, so there is nothing to pass through.
    if (this.time >= this.addition.duration) this.take('guard', this.time - this.addition.duration);
    const next = this.early.take((act) => this.letsIn(act));
    if (next) this.enter(next);
  }

  seek(hands: Hands, time: number): void {
    this.take(hands, time);
    this.transition.clear();
    this.early.forget();
  }

  /** What to add to the pose his legs hold him in, `ahead` seconds from now. */
  additionIn(ahead: number): Pose {
    return this.transition.apply(this.addition.sample(this.time + ahead), ahead);
  }

  private letsIn(act: ActName): boolean {
    return this.current === 'guard' || this.time >= (GIVES_WAY[this.current][act] ?? Infinity);
  }

  private take(hands: Hands, time: number): void {
    this.current = hands;
    this.addition = hands === 'guard' ? GUARDING : ACTS[hands][this.around.stance()];
    this.time = time;
  }

  private enter(hands: Hands): void {
    const from = motionOf((ahead) => this.additionIn(ahead));
    this.take(hands, 0);
    this.transition.start(from, motionOf((ahead) => this.addition.sample(ahead)), EASE_IN[hands]);
    const footwork = hands === 'guard' ? undefined : ACTS[hands].footwork;
    if (footwork) this.around.onFootwork(footwork);
  }
}
