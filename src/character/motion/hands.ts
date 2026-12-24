import { mapPose, type Pose } from '../rig/pose';
import type { Addition, Stance } from './act';
import { Transition, motionOf } from './blend';
import type { Leaving } from './legs';
import type { ActName, Hands, MoveSet } from './move-set';
import { Remembered } from './remembered';
import type { Move } from './track';

export const HANDS = ['guard', 'light', 'heavy', 'trick', 'open-arms'] as const satisfies readonly Hands[];

/** How long his upper body takes to pass into each from whatever it was doing. */
const EASE_IN: Record<Hands, number> = { guard: 0.08, light: 0.05, heavy: 0.06, trick: 0.06, 'open-arms': 0.06 };

/** When each lets the others in before it is over, in seconds from its start. */
const GIVES_WAY: Record<Exclude<Hands, 'guard'>, Partial<Record<ActName, number>>> = {
  light: { light: 0.15, heavy: 0.15 },
  heavy: {},
  trick: { light: 0, heavy: 0 },
  'open-arms': { light: 0, heavy: 0, trick: 0 },
};

/** Adds nothing to `pose`, for as long as it goes on. */
function nothingTo(pose: Pose): Addition {
  const nothing = mapPose(pose, () => [0, 0, 0]);
  return { duration: Infinity, sample: () => nothing };
}

interface Surroundings {
  /** How his legs hold him now. An act is thrown for that stance, and stays so whatever they do next. */
  stance: () => Stance;
  /** Hears of the steps that go with an act. */
  onFootwork: (footwork: Move) => void;
}

/** His trunk, arms and head, as what they add to the pose his legs hold him in. */
export class HandsLayer {
  private current: Hands = 'guard';
  private readonly guarding: Addition;
  private addition: Addition;
  private time = 0;
  private readonly transition = new Transition();
  private readonly early = new Remembered<ActName>();

  constructor(private readonly moves: MoveSet, private readonly around: Surroundings) {
    this.guarding = nothingTo(moves.guard);
    this.addition = this.guarding;
  }

  get doing(): Hands {
    return this.current;
  }

  /** Starts an act, or remembers to when the one he is in the middle of has yet to let it in. */
  start(act: ActName): void {
    if (this.letsIn(act)) this.enter(act);
    else this.early.keep(act);
  }

  /** A jump or a leap breaks off a trick, and a leap opens his arms unless they are busy with a punch. */
  onTakeOff(how: Leaving): void {
    const free = this.current === 'guard' || this.current === 'trick';
    if (free && how === 'leap') this.enter('open-arms');
    else if (this.current === 'trick') this.enter('guard');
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
    this.addition = hands === 'guard' ? this.guarding : this.moves.acts[hands][this.around.stance()];
    this.time = time;
  }

  private enter(hands: Hands): void {
    const from = motionOf((ahead) => this.additionIn(ahead));
    this.take(hands, 0);
    this.transition.start(from, motionOf((ahead) => this.addition.sample(ahead)), EASE_IN[hands]);
    const footwork = hands === 'guard' ? undefined : this.moves.acts[hands].footwork;
    if (footwork) this.around.onFootwork(footwork);
  }
}
