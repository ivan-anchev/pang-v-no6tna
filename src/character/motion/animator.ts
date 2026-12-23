import type { Pose } from '../rig/pose';
import { combinePoses } from '../rig/pose';
import { movedForward } from '../rig/pose-space';
import { Blend, type Motion } from './blend';
import { GUARD } from './guard';
import { withIdle } from './idle';
import { ATTACKS } from './moves/attacks';
import { JUMP_BACK, JUMP_FORWARD, createJump } from './moves/jump';
import { SMOKE } from './moves/smoke';
import { CROUCHED } from './moves/stances';
import { WALK_BACK, WALK_FORWARD } from './moves/walk';
import type { Move } from './track';

/** Moves that play once when asked for. */
export type Press = 'light' | 'heavy' | 'jump' | 'smoke';
/** What he is doing. The rest last for as long as they are held. */
export type Action = Press | 'idle' | 'walk-forward' | 'walk-back' | 'crouch';

/** What is being held down right now. */
export interface Held {
  walk: 'forward' | 'back' | null;
  crouch: boolean;
}

const NOTHING_HELD: Held = { walk: null, crouch: false };

interface State {
  /** How long he takes to pass into it from whatever he was doing. */
  easeIn: number;
  /** The least he takes to get out of it, when that is more than what comes next allows. */
  easeOut?: number;
  /** Whether something else may start before it is over. */
  interruptible: boolean;
}

const STATES: Record<Action, State> = {
  idle: { easeIn: 0.3, interruptible: true },
  'walk-forward': { easeIn: 0.16, interruptible: true },
  'walk-back': { easeIn: 0.18, interruptible: true },
  crouch: { easeIn: 0.3, easeOut: 0.3, interruptible: false },
  jump: { easeIn: 0.2, interruptible: false },
  smoke: { easeIn: 0.2, interruptible: true },
  light: { easeIn: 0.14, interruptible: false },
  heavy: { easeIn: 0.18, interruptible: false },
};

export const ACTIONS = Object.keys(STATES) as Action[];

/** How far he can go either way from where he was put, in metres. */
export const FLOOR_LIMIT = 1.5;

const holding = (pose: Pose): Move => ({ duration: Infinity, travel: 0, sample: () => pose });
const STANDING = holding(GUARD);
const CROUCHING = holding(CROUCHED);

/**
 * Decides what he does and where he stands. Presses start a move at once from anything interruptible and are
 * otherwise ignored; what is held takes over whenever nothing else is playing. The idle's sway never stops and
 * is added on top of everything.
 */
export class Animator {
  private current: Action = 'idle';
  private move: Move = STANDING;
  private moveTime = 0;
  private blend: Blend | null = null;
  private sinceChange = 0;
  private idleTime = 0;
  private held = NOTHING_HELD;
  private standsAt = 0;

  get action(): Action {
    return this.current;
  }

  /** Metres forward of where he was put. `pose` is relative to this. */
  get place(): number {
    return this.standsAt;
  }

  /** Starts a move, or returns false when he can't from what he is doing. */
  press(press: Press): boolean {
    if (!STATES[this.current].interruptible) return false;
    this.enter(press);
    return true;
  }

  /** Says what is held. Holding something new breaks off a smoke; what was held already doesn't. */
  steer(held: Held): void {
    const changed = held.walk !== this.held.walk || held.crouch !== this.held.crouch;
    this.held = held;
    if (!changed) return;
    const wanted = this.whatIsHeld();
    if (this.current === 'crouch' ? !held.crouch : STATES[this.current].interruptible && wanted !== 'idle' && wanted !== this.current) this.enter(wanted);
  }

  advance(deltaSeconds: number): void {
    this.idleTime += deltaSeconds;
    this.moveTime += deltaSeconds;
    this.sinceChange += deltaSeconds;
    while (this.moveTime >= this.move.duration) this.finish();
  }

  /** Jumps to one moment of an action, where he was put and with nothing left of what came before. */
  seek(action: Action, time: number): void {
    this.current = action;
    this.standsAt = 0;
    this.move = this.moveFor(action);
    this.moveTime = time;
    this.idleTime = action === 'idle' || action === 'crouch' ? time : 0;
    this.blend = null;
  }

  pose(): Pose {
    return withIdle(this.poseIn(0), this.idleTime);
  }

  /** The move and what is left of the one before, `ahead` seconds from now. */
  private poseIn(ahead: number): Pose {
    const target = this.move.sample(this.moveTime + ahead);
    return this.blend ? this.blend.apply(target, this.sinceChange + ahead) : target;
  }

  /** What the held keys ask for, once he stands at `place`. */
  private whatIsHeld(place = this.standsAt): Action {
    if (this.held.crouch) return 'crouch';
    const { walk } = this.held;
    return walk && roomFor(walk === 'forward' ? WALK_FORWARD.travel : WALK_BACK.travel, place) === 1 ? `walk-${walk}` : 'idle';
  }

  private moveFor(action: Action): Move {
    switch (action) {
      case 'idle': return STANDING;
      case 'crouch': return CROUCHING;
      case 'walk-forward': return WALK_FORWARD;
      case 'walk-back': return WALK_BACK;
      case 'smoke': return SMOKE;
      case 'jump': return this.jumpAsHeld();
      default: return ATTACKS[action];
    }
  }

  private jumpAsHeld(): Move {
    const { walk } = this.held;
    const distance = walk === null ? 0 : walk === 'forward' ? JUMP_FORWARD : JUMP_BACK;
    return createJump(distance * roomFor(distance, this.standsAt));
  }

  private enter(action: Action): void {
    const from = this.motion();
    const shift = plantedShift(from);
    const duration = Math.max(STATES[action].easeIn, STATES[this.current].easeOut ?? 0);
    this.standsAt += shift;
    this.current = action;
    this.move = this.moveFor(action);
    this.moveTime = 0;
    this.sinceChange = 0;
    this.blend = null;
    this.blend = new Blend({ ...from, pose: movedForward(from.pose, -shift) }, this.motion(), duration);
  }

  /** Stands him where the move took him, then goes on with whatever is held. */
  private finish(): void {
    const beyond = this.moveTime - this.move.duration;
    const next = this.whatIsHeld(this.standsAt + this.move.travel);
    if (next === this.current) {
      this.standsAt += this.move.travel;
      this.moveTime = beyond;
      return;
    }
    this.moveTime = this.move.duration;
    this.enter(next);
    this.moveTime = this.sinceChange = beyond;
  }

  private motion(): Motion {
    const step = 1e-3;
    const now = this.poseIn(0);
    // Looks ahead, never back: what lies behind may be the move before.
    return { pose: now, speed: combinePoses([now, this.poseIn(step)], (a, b) => (b - a) / step) };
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
