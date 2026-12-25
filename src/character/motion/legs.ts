import type { Vec3 } from '../../geometry/sdf';
import type { Pose } from '../rig/pose';
import { movedForward } from '../rig/pose-space';
import type { Footwork, Stance } from './act';
import { CUTS, Transition, atRest, motionOf, type Motion } from './blend';
import type { Step } from './box-step';
import type { MoveSet } from './move-set';
import { backOnChest, seenFromChest } from './on-chest';
import type { Reel, Reeling } from './reel';
import { Remembered } from './remembered';
import type { Stride } from './stride';
import type { Move } from './track';

/** Everything that can be asked of his legs. */
export const LEGS = ['stand', 'walk-forward', 'walk-back', 'crouch', 'jump', 'leap'] as const;
export type AskedLegs = (typeof LEGS)[number];
/** What takes him off the floor. It runs its course before his legs do anything else. */
export type Leaving = Extract<AskedLegs, 'jump' | 'leap'>;
/** What his legs do otherwise, for as long as it is held. */
type Grounded = Exclude<AskedLegs, Leaving>;
/** They strike when an act needs them for itself, as a kick does, and reel with the rest of him from a blow. They see both through as well. */
export type Legs = AskedLegs | 'strike' | 'reel';

/** What is being held down right now. */
export interface Held {
  walk: 'forward' | 'back' | null;
  crouch: boolean;
}

/** How long his legs take to pass into each from whatever they were doing. */
const EASE_IN: Record<Legs, number> = { stand: 0.12, 'walk-forward': 0.07, 'walk-back': 0.07, crouch: 0.1, jump: 0.08, leap: 0.08, strike: 0.08, reel: 0.12 };

/** Too little of a step to be worth taking. */
const LEAST_STEP = 0.004;

const isLeaving = (legs: Legs): legs is Leaving => legs === 'jump' || legs === 'leap';

/** How far the floor goes either way from its middle, in metres. */
export const FLOOR_LIMIT = 4;

/** The least and the most he may go forward from where he was put, in metres. */
export type Room = readonly [least: number, most: number];

const holding = (pose: Pose): Move => ({ duration: Infinity, travel: 0, sample: () => pose });

/** His legs, and the trunk and guard they carry. They go wherever the held keys send them, once he is on the floor. */
export class LegsLayer {
  private current: Legs = 'stand';
  private readonly standing: Move;
  private readonly crouching: Move;
  private move: Move;
  private time = 0;
  private held: Held = { walk: null, crouch: false };
  private standsAt = 0;
  /** He takes no step that would end outside it. */
  room: Room = [-FLOOR_LIMIT, FLOOR_LIMIT];
  /** Where the other man stands, forward of where he was put, in metres. */
  other = Infinity;
  private readonly transition = new Transition();
  private readonly early = new Remembered<Leaving>();
  /** How he was held when he last struck or was struck. */
  private struckFrom: Stance = 'standing';
  /** When he is back on his feet from the last blow that took him off them, in seconds from when it landed. */
  private downUntil = 0;

  constructor(private readonly moves: MoveSet, private readonly onTakeOff: (how: Leaving) => void) {
    this.standing = holding(moves.guard);
    this.crouching = holding(moves.crouched);
    this.move = this.standing;
  }

  get doing(): Legs {
    return this.current;
  }

  /** How his legs hold him, or are about to: a jump or leap counts from the press until he has landed. */
  get stance(): Stance {
    if (this.current === 'strike' || this.current === 'reel') return this.struckFrom;
    if (this.untilLanding > 0) return 'airborne';
    return this.current === 'crouch' ? 'low' : 'standing';
  }

  /** Seconds until he lands from a jump or leap: none once he has, or if he is in neither. */
  get untilLanding(): number {
    return isLeaving(this.current) ? Math.max(0, (this.moves[this.current]?.lands ?? 0) - this.time) : 0;
  }

  /** Whether a blow has taken him off his feet and he isn't back on them. */
  get isDown(): boolean {
    return this.current === 'reel' && this.time < this.downUntil;
  }

  /** Metres forward of where he was put. `poseIn` is relative to this. */
  get place(): number {
    return this.standsAt;
  }

  /** How far forward his weight is, in the same metres. A man who is down still takes up the place where he will get up. */
  get whereabouts(): number {
    const gone = this.poseIn(0).hips[2] - this.moves.guard.hips[2];
    return this.standsAt + (this.isDown ? Math.max(gone, this.move.travel) : gone);
  }

  /** How far his hips are above where they are in his guard, in metres; below it is negative. */
  get rise(): number {
    return this.poseIn(0).hips[1] - this.moves.guard.hips[1];
  }

  steer(held: Held): void {
    this.held = held;
    const wanted = this.whatIsHeld();
    if (!this.isBusy && !this.isOutOnAStep && wanted !== this.current) this.enter(wanted);
  }

  /** Jumps or leaps, or remembers to if he has yet to recover from the last one or from a kick. Does nothing if it is no move of his. */
  takeOff(how: Leaving): void {
    if (!this.moves[how]) return;
    if (this.isBusy) this.early.keep(how);
    else this.enter(how);
  }

  /** Puts his feet through the steps that go with what his hands do. */
  stepAlong(footwork: Footwork): void {
    if (footwork.seenThrough) {
      this.struckFrom = this.stance;
      this.play('strike', () => this.steppingInto(footwork));
    } else if (this.current === 'stand' || this.current === 'crouch') this.play(this.current, () => this.steppingInto(footwork));
    // Held back, he stops for it, at whichever end of the step he is nearer to.
    else if (this.current === 'walk-back') this.play('stand', () => this.steppingInto(footwork), nearerEndOf(this.move.travel));
  }

  /** Stops the steps of a strike where they are, and goes on with them from `time`. */
  cutTo(time: number): void {
    if (this.current !== 'strike' && !this.isOutOnAStep) return;
    const { pose } = motionOf((ahead) => this.poseIn(ahead));
    this.time = time;
    this.transition.start(atRest(pose), motionOf((ahead) => this.move.sample(time + ahead)), CUTS);
  }

  /** All of him reels from a blow that goes `way`, out of whatever he was doing. Returns for how many seconds. */
  reel(how: Reel, way: Vec3): number {
    const [stance, rise] = [this.stance, this.rise];
    this.early.forget();
    this.play('reel', () => this.reelingBack(how, way, rise));
    this.struckFrom = this.downUntil > 0 ? 'standing' : stance;
    return this.move.duration;
  }

  /** Undoes the end of the last `advance`. */
  takeBack(seconds: number): void {
    this.time -= seconds;
    this.transition.advance(-seconds);
  }

  advance(deltaSeconds: number): void {
    this.time += deltaSeconds;
    this.transition.advance(deltaSeconds);
    this.early.advance(deltaSeconds);
    if (isLeaving(this.current) && this.untilLanding === 0 && this.held.crouch) this.enter(this.early.take() ?? 'crouch');
    while (this.time >= this.move.duration) this.finish();
  }

  /** Puts him at one moment of something, where he was put and with nothing left of what came before. */
  seek(legs: AskedLegs, time: number): void {
    this.standsAt = 0;
    this.current = legs === 'leap' && !this.moves.leap ? 'stand' : legs;
    this.move = this.moveFor(this.current);
    this.time = time;
    this.transition.clear();
    this.early.forget();
  }

  /** Puts him at one moment of the steps that go with what his hands do, out of the way `seek` has left him. */
  seekAlong(footwork: Footwork, time: number): void {
    if (footwork.seenThrough) {
      this.struckFrom = this.stance;
      this.current = 'strike';
    } else if (this.current !== 'stand' && this.current !== 'crouch') return;
    this.move = this.steppingInto(footwork);
    this.time = time;
  }

  /** Puts him at one moment of reeling from a blow, out of the way `seek` has left him. */
  seekReel(how: Reel, way: Vec3, time: number): void {
    const [stance, rise] = [this.stance, this.rise];
    this.current = 'reel';
    this.move = this.reelingBack(how, way, rise);
    this.struckFrom = this.downUntil > 0 ? 'standing' : stance;
    this.time = time;
  }

  poseIn(ahead: number): Pose {
    const blended = this.transition.apply(this.asBlended(this.move.sample(this.time + ahead)), ahead);
    return this.current === 'reel' ? backOnChest(blended) : blended;
  }

  /** A blow throws his trunk about, and wherever he had his guard, it goes along. */
  private asBlended(pose: Pose): Pose {
    return this.current === 'reel' ? seenFromChest(pose) : pose;
  }

  /** Whether he is in the middle of something his legs see through. */
  private get isBusy(): boolean {
    return this.current === 'strike' || this.current === 'reel' || isLeaving(this.current);
  }

  /** Whether there is room to go on from the step he is on with another whole one. */
  private get canRepeat(): boolean {
    const { forward, back } = this.moves.walk;
    return (this.move === forward || this.move === back) && this.shareOf(this.move.travel, this.standsAt + this.move.travel) === 1;
  }

  /** Thrown back as far as there is room for. */
  private reelingBack({ push, create }: Reel, way: Vec3, rise: number): Reeling {
    const reeling = create(-push * this.shareOf(-push, this.standsAt), way, Math.max(0, rise));
    this.downUntil = reeling.downUntil;
    return reeling;
  }

  /** Whether he is in the middle of the footwork of something quick. Only what takes him off the floor breaks that off. */
  private get isOutOnAStep(): boolean {
    return (this.current === 'stand' || this.current === 'crouch') && this.move.duration < Infinity;
  }

  /** What the held keys ask for, once he stands at `place`. */
  private whatIsHeld(place = this.standsAt): Grounded {
    if (this.held.crouch) return 'crouch';
    const { walk } = this.held;
    return walk && this.shareOf(this.moves.walk[walk].travel, place) > LEAST_STEP ? `walk-${walk}` : 'stand';
  }

  private moveFor(legs: AskedLegs): Move {
    switch (legs) {
      case 'stand': return this.standing;
      case 'crouch': return this.crouching;
      case 'walk-forward': return this.stepWithin(this.moves.walk.forward);
      case 'walk-back': return this.stepWithin(this.moves.walk.back);
      case 'jump':
      case 'leap': return this.asHeld(this.moves[legs] ?? this.moves.jump);
    }
  }

  /** The last step before he is out of room is a shorter one. */
  private stepWithin(step: Step): Move {
    const share = this.shareOf(step.travel, this.standsAt);
    return share === 1 ? step : step.shortened(share);
  }

  private asHeld({ create, reach }: Stride): Move {
    return this.goingBy(this.distanceHeld(reach), create);
  }

  /** As far as it takes to have the other man where he can strike him best, or a little back from him. */
  private steppingInto({ create, reach, strikesFrom, givesWay }: Footwork): Move {
    const missing = Math.max(this.other - this.standsAt - strikesFrom, -givesWay);
    return this.goingBy(Math.min(this.distanceHeld(reach), missing), create);
  }

  private distanceHeld({ held, free }: Stride['reach']): number {
    return this.held.walk === null ? free : held[this.held.walk];
  }

  private goingBy(distance: number, create: Stride['create']): Move {
    return create(distance * this.shareOf(distance, this.standsAt));
  }

  private enter(legs: AskedLegs): void {
    this.play(legs, () => this.moveFor(legs));
    if (isLeaving(legs)) this.onTakeOff(legs);
  }

  /** Passes into a move, which may depend on where he will be standing by then. */
  private play(legs: Legs, moveFrom: () => Move, shiftFrom = plantedShift): void {
    const from = motionOf((ahead) => this.poseIn(ahead));
    const planted = shiftFrom(from, this.moves.guard);
    const shift = planted * this.shareOf(planted, this.standsAt);
    this.standsAt += shift;
    this.current = legs;
    this.move = moveFrom();
    this.time = 0;
    const to = motionOf((ahead) => this.asBlended(this.move.sample(ahead)));
    // A blow decides how fast he goes, whatever he was doing.
    const speed = legs === 'reel' ? to.speed : from.speed;
    this.transition.start({ pose: this.asBlended(movedForward(from.pose, -shift)), speed }, to, EASE_IN[legs]);
  }

  /** Stands him where the move took him, then goes on with whatever is held. */
  private finish(): void {
    const beyond = this.time - this.move.duration;
    const next = this.early.take() ?? this.whatIsHeld(this.standsAt + this.move.travel);
    if (next === this.current && this.canRepeat) {
      this.standsAt += this.move.travel;
      this.time = beyond;
      return;
    }
    this.time = this.move.duration;
    this.enter(next);
    this.time = beyond;
    this.transition.advance(beyond);
  }

  /** How much of a distance he can cover from `place` before he is out of room, from 0 to 1. */
  private shareOf(distance: number, place: number): number {
    if (distance === 0) return 1;
    const [least, most] = this.room;
    const left = distance > 0 ? most - place : place - least;
    return Math.min(1, Math.max(0, left / Math.abs(distance)));
  }
}

/** Below this a foot counts as standing on the floor, in metres. */
const GROUNDED = 0.002;

/**
 * How far to move the spot he stands on so that the foot bearing his weight is already where his guard has it,
 * and only the other has to move. With both down, he stays over the one he was moving towards.
 */
function plantedShift({ pose, speed }: Motion, guard: Pose): number {
  const { footL, footR } = pose;
  const [left, right] = shiftsOf(pose, guard);
  if (footL[1] > GROUNDED || footR[1] > GROUNDED) return footL[1] < footR[1] ? left : right;
  return speed.hips[2] < 0 ? Math.min(left, right) : Math.max(left, right);
}

/** The same for one end of a step back that carries him `travel` metres, or the other: whichever his back foot is nearer to. */
const nearerEndOf = (travel: number) => ({ pose }: Motion, guard: Pose): number => (shiftsOf(pose, guard)[1] / travel > 0.5 ? travel : 0);

/** How far his left foot and his right one are ahead of where his guard has them. */
const shiftsOf = ({ footL, footR }: Pose, guard: Pose) => [footL[2] - guard.footL[2], footR[2] - guard.footR[2]] as const;
