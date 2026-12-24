import type { Pose } from '../rig/pose';
import { movedForward } from '../rig/pose-space';
import type { Stance } from './act';
import { Transition, motionOf, type Motion } from './blend';
import { GUARD } from './guard';
import { JUMP_BACK, JUMP_FORWARD, LANDED, createJump } from './moves/jump';
import { LEAP_FORWARD, LEAP_LANDED, createLeap } from './moves/leap';
import { CROUCHED } from './moves/stances';
import { WALK_BACK, WALK_FORWARD } from './moves/walk';
import { Remembered } from './remembered';
import type { Move } from './track';

/** What takes him off the floor. It runs its course before his legs do anything else. */
export type Leaving = 'jump' | 'leap';
/** What his legs do otherwise, for as long as it is held. */
type Grounded = 'stand' | 'walk-forward' | 'walk-back' | 'crouch';
export type Legs = Grounded | Leaving;

/** What is being held down right now. */
export interface Held {
  walk: 'forward' | 'back' | null;
  crouch: boolean;
}

/** How long his legs take to pass into each from whatever they were doing. */
const EASE_IN: Record<Legs, number> = { stand: 0.12, 'walk-forward': 0.07, 'walk-back': 0.07, crouch: 0.1, jump: 0.08, leap: 0.08 };

export const LEGS = Object.keys(EASE_IN) as Legs[];

/** When each has him back on the floor, in seconds from its start. */
const LANDS: Record<Leaving, number> = { jump: LANDED, leap: LEAP_LANDED };
const isLeaving = (legs: Legs): legs is Leaving => legs in LANDS;

/** How far he can go either way from where he was put, in metres. */
export const FLOOR_LIMIT = 4;

const holding = (pose: Pose): Move => ({ duration: Infinity, travel: 0, sample: () => pose });
const STANDING = holding(GUARD);
const CROUCHING = holding(CROUCHED);

/** His legs, and the trunk and guard they carry. They go wherever the held keys send them, once he is on the floor. */
export class LegsLayer {
  private current: Legs = 'stand';
  private move: Move = STANDING;
  private time = 0;
  private held: Held = { walk: null, crouch: false };
  private standsAt = 0;
  private readonly transition = new Transition();
  private readonly early = new Remembered<Leaving>();

  constructor(private readonly onTakeOff: (how: Leaving) => void) {}

  get doing(): Legs {
    return this.current;
  }

  /** How his legs hold him, or are about to: a jump or leap counts from the press until he has landed. */
  get stance(): Stance {
    if (isLeaving(this.current) && this.time < LANDS[this.current]) return 'airborne';
    return this.current === 'crouch' ? 'low' : 'standing';
  }

  /** Metres forward of where he was put. `poseIn` is relative to this. */
  get place(): number {
    return this.standsAt;
  }

  steer(held: Held): void {
    this.held = held;
    const wanted = this.whatIsHeld();
    if (!isLeaving(this.current) && wanted !== this.current) this.enter(wanted);
  }

  /** Jumps or leaps, or remembers to if he has yet to recover from the last one. */
  takeOff(how: Leaving): void {
    if (isLeaving(this.current)) this.early.keep(how);
    else this.enter(how);
  }

  /** Puts his feet through the steps that go with what his hands do. They only do so when nothing else is asked of them. */
  stepAlong(footwork: Move): void {
    if (this.current === 'stand') this.play('stand', () => footwork);
  }

  advance(deltaSeconds: number): void {
    this.time += deltaSeconds;
    this.transition.advance(deltaSeconds);
    this.early.advance(deltaSeconds);
    if (isLeaving(this.current) && this.time >= LANDS[this.current] && this.held.crouch) this.enter(this.early.take() ?? 'crouch');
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
  private whatIsHeld(place = this.standsAt): Grounded {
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
      case 'leap': return this.leapAsHeld();
    }
  }

  private jumpAsHeld(): Move {
    const { walk } = this.held;
    const distance = walk === null ? 0 : walk === 'forward' ? JUMP_FORWARD : JUMP_BACK;
    return createJump(distance * roomFor(distance, this.standsAt));
  }

  /** A leap goes forward unless he is held back. There is no leaping backwards: he would land on the wrong foot. */
  private leapAsHeld(): Move {
    return createLeap(this.held.walk === 'back' ? 0 : LEAP_FORWARD * roomFor(LEAP_FORWARD, this.standsAt));
  }

  private enter(legs: Legs): void {
    this.play(legs, () => this.moveFor(legs));
    if (isLeaving(legs)) this.onTakeOff(legs);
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
