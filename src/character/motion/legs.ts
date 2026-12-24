import type { Pose } from '../rig/pose';
import { movedForward } from '../rig/pose-space';
import type { Stance } from './act';
import { Transition, motionOf, type Motion } from './blend';
import { GUARD } from './guard';
import { JUMP_BACK, JUMP_FORWARD, LANDED, createJump } from './moves/jump';
import { CROUCHED } from './moves/stances';
import { WALK_BACK, WALK_FORWARD } from './moves/walk';
import { Remembered } from './remembered';
import type { Move } from './track';

/** What his legs do. All but the jump last for as long as they are held. */
export type Legs = 'stand' | 'walk-forward' | 'walk-back' | 'crouch' | 'jump';

/** What is being held down right now. */
export interface Held {
  walk: 'forward' | 'back' | null;
  crouch: boolean;
}

/** How long his legs take to pass into each from whatever they were doing. */
const EASE_IN: Record<Legs, number> = { stand: 0.12, 'walk-forward': 0.07, 'walk-back': 0.07, crouch: 0.1, jump: 0.08 };

export const LEGS = Object.keys(EASE_IN) as Legs[];

/** How far he can go either way from where he was put, in metres. */
export const FLOOR_LIMIT = 4;

const holding = (pose: Pose): Move => ({ duration: Infinity, travel: 0, sample: () => pose });
const STANDING = holding(GUARD);
const CROUCHING = holding(CROUCHED);

/** His legs, and the trunk and guard they carry. They go wherever the held keys send them; only a jump runs its course first. */
export class LegsLayer {
  private current: Legs = 'stand';
  private move: Move = STANDING;
  private time = 0;
  private held: Held = { walk: null, crouch: false };
  private standsAt = 0;
  private readonly transition = new Transition();
  private readonly early = new Remembered<'jump'>();

  constructor(private readonly onJump: () => void) {}

  get doing(): Legs {
    return this.current;
  }

  /** How his legs hold him, or are about to: a jump counts from the press until he has landed. */
  get stance(): Stance {
    if (this.current === 'jump' && this.time < LANDED) return 'airborne';
    return this.current === 'crouch' ? 'low' : 'standing';
  }

  /** Metres forward of where he was put. `poseIn` is relative to this. */
  get place(): number {
    return this.standsAt;
  }

  steer(held: Held): void {
    this.held = held;
    const wanted = this.whatIsHeld();
    if (this.current !== 'jump' && wanted !== this.current) this.enter(wanted);
  }

  /** Jumps, or remembers to if he has yet to recover from the last one. */
  jump(): void {
    if (this.current === 'jump') this.early.keep('jump');
    else this.enter('jump');
  }

  /** Puts his feet through the steps that go with what his hands do. They only do so when nothing else is asked of them. */
  stepAlong(footwork: Move): void {
    if (this.current === 'stand') this.play('stand', () => footwork);
  }

  advance(deltaSeconds: number): void {
    this.time += deltaSeconds;
    this.transition.advance(deltaSeconds);
    this.early.advance(deltaSeconds);
    if (this.current === 'jump' && this.time >= LANDED && this.held.crouch) this.enter(this.early.take() ?? 'crouch');
    while (this.time >= this.move.duration) this.finish();
  }

  /** Puts him at one moment of something, where he was put and with nothing left of what came before. */
  seek(legs: Legs, time: number): void {
    this.current = legs;
    this.standsAt = 0;
    this.move = this.moveFor(legs);
    this.time = time;
    this.transition.clear();
    this.early.forget();
  }

  poseIn(ahead: number): Pose {
    return this.transition.apply(this.move.sample(this.time + ahead), ahead);
  }

  /** What the held keys ask for, once he stands at `place`. */
  private whatIsHeld(place = this.standsAt): Exclude<Legs, 'jump'> {
    if (this.held.crouch) return 'crouch';
    const { walk } = this.held;
    return walk && roomFor(walk === 'forward' ? WALK_FORWARD.travel : WALK_BACK.travel, place) === 1 ? `walk-${walk}` : 'stand';
  }

  private moveFor(legs: Legs): Move {
    switch (legs) {
      case 'stand': return STANDING;
      case 'crouch': return CROUCHING;
      case 'walk-forward': return WALK_FORWARD;
      case 'walk-back': return WALK_BACK;
      case 'jump': return this.jumpAsHeld();
    }
  }

  private jumpAsHeld(): Move {
    const { walk } = this.held;
    const distance = walk === null ? 0 : walk === 'forward' ? JUMP_FORWARD : JUMP_BACK;
    return createJump(distance * roomFor(distance, this.standsAt));
  }

  private enter(legs: Legs): void {
    this.play(legs, () => this.moveFor(legs));
    if (legs === 'jump') this.onJump();
  }

  /** Passes into a move, which may depend on where he will be standing by then. */
  private play(legs: Legs, moveFrom: () => Move): void {
    const from = motionOf((ahead) => this.poseIn(ahead));
    const shift = plantedShift(from);
    this.standsAt += shift;
    this.current = legs;
    this.move = moveFrom();
    this.time = 0;
    this.transition.start({ ...from, pose: movedForward(from.pose, -shift) }, motionOf(this.move.sample), EASE_IN[legs]);
  }

  /** Stands him where the move took him, then goes on with whatever is held. */
  private finish(): void {
    const beyond = this.time - this.move.duration;
    const next = this.early.take() ?? this.whatIsHeld(this.standsAt + this.move.travel);
    if (next === this.current && (next === 'walk-forward' || next === 'walk-back')) {
      this.standsAt += this.move.travel;
      this.time = beyond;
      return;
    }
    this.time = this.move.duration;
    this.enter(next);
    this.time = beyond;
    this.transition.advance(beyond);
  }
}

/** How much of a distance he can cover from `place` before the edge of the floor, from 0 to 1. */
function roomFor(distance: number, place: number): number {
  if (distance === 0) return 1;
  const room = distance > 0 ? FLOOR_LIMIT - place : FLOOR_LIMIT + place;
  return Math.min(1, Math.max(0, room / Math.abs(distance)));
}

/** Below this a foot counts as standing on the floor, in metres. */
const GROUNDED = 0.002;

/**
 * How far to move the spot he stands on so that the foot bearing his weight is already where his guard has it,
 * and only the other has to move. With both down, he stays over the one he was moving towards.
 */
function plantedShift({ pose: { footL, footR }, speed }: Motion): number {
  const [left, right] = [footL[2] - GUARD.footL[2], footR[2] - GUARD.footR[2]];
  if (footL[1] > GROUNDED || footR[1] > GROUNDED) return footL[1] < footR[1] ? left : right;
  return speed.hips[2] < 0 ? Math.min(left, right) : Math.max(left, right);
}
