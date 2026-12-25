import { smoothstep, type Vec3 } from '../../geometry/sdf';
import { addPose, type Pose } from '../rig/pose';
import { HandsLayer, type Underway } from './hands';
import { drawnIn } from './drawn-in';
import { Heft } from './heft';
import { Idling } from './idle';
import { LegsLayer, type AskedLegs, type Held, type Leaving, type Legs, type Room } from './legs';
import type { ActName, Hands, MoveSet } from './move-set';
import { STRAIGHT_AT_HIM, reelFrom, reelNamed, type Blow, type ReelName } from './reel';

/** What plays once when asked for. */
export type Press = ActName | Leaving;

/** What he is doing: his legs and his upper body each go their own way, in any pairing. */
export interface Doing {
  legs: Legs;
  hands: Hands;
}

/** One moment of a pairing, with how long each half has been at it, in seconds. */
export interface Moment {
  legs: AskedLegs;
  hands: Hands;
  legsTime: number;
  handsTime: number;
  /** Reeling from a blow instead, that found him as `legs` has him. */
  reel?: { name: ReelName; time: number };
}

/**
 * Decides what he does and where he stands. His legs hold him up in some pose and place, and what his upper body does
 * is added to that. The two only meet at the start of something: a blow is thrown to suit the stance he is in, a punch
 * may take a step with it if he is standing still, a kick takes his legs along, and leaving the floor breaks off a trick. The idle's sway and the drag of his own weight go on top of everything.
 */
export class Animator {
  private readonly legs: LegsLayer;
  private readonly hands: HandsLayer;
  private readonly heft = new Heft();
  private readonly idling: Idling;

  constructor(private readonly moves: MoveSet) {
    this.idling = new Idling(moves.idle);
    this.legs = new LegsLayer(moves, (how) => this.hands.onTakeOff(how));
    this.hands = new HandsLayer(moves, {
      stance: () => this.legs.stance,
      untilLanding: () => this.legs.untilLanding,
      carried: (ahead) => this.legs.poseIn(ahead),
      onFootwork: (footwork) => this.legs.stepAlong(footwork),
    });
    this.heft.settle(this.bearing(), this.place);
  }

  get doing(): Doing {
    return { legs: this.legs.doing, hands: this.hands.doing };
  }

  /** What his upper body is in the middle of. */
  get underway(): Underway {
    return this.hands.underway;
  }

  /** Metres forward of where he was put. `pose` is relative to this, so it changes a step at a time. */
  get place(): number {
    return this.legs.place;
  }

  /** How far forward his weight is, in the same metres. It glides where `place` steps. */
  get whereabouts(): number {
    return this.legs.whereabouts;
  }

  /** Whether a blow has taken him off his feet and he isn't back on them. */
  get isDown(): boolean {
    return this.legs.isDown;
  }

  /** How far his hips are above where they are in his guard, in metres; below it is negative. */
  get rise(): number {
    return this.legs.rise;
  }

  /** Starts a move at once, or as soon as he can if that is within a moment. */
  press(press: Press): void {
    if (press === 'jump' || press === 'leap') this.legs.takeOff(press);
    else this.hands.start(press);
  }

  /** Says how far he may go, and where the other man stands, if there is one. */
  keepWithin(room: Room, other = Infinity): void {
    this.legs.room = room;
    this.legs.other = other;
  }

  /** Says what is held. */
  steer(held: Held): void {
    this.legs.steer(held);
  }

  /** A blow breaks off whatever he is doing. */
  take(blow: Blow): void {
    this.hands.breakOff(this.legs.reel(reelFrom(this.moves.reels, blow, this.legs.stance), blow.way));
  }

  /** His blow has landed and goes no further: he goes on from where it is on its way back, `time` seconds into it. */
  pullBack(time: number): void {
    this.legs.cutTo(time);
    this.hands.cutTo(time);
  }

  /** Undoes the end of the last `advance`: no more than all of it. How his weight swings is left as it is, as that hardly shows. */
  takeBack(seconds: number): void {
    this.idling.takeBack(seconds);
    this.legs.takeBack(seconds);
    this.hands.takeBack(seconds);
  }

  advance(deltaSeconds: number): void {
    this.legs.advance(deltaSeconds);
    this.hands.advance(deltaSeconds);
    this.idling.advance(deltaSeconds, this.isStriking);
    this.heft.advance(deltaSeconds, this.bearing(), this.place);
  }

  /** Puts him at one moment of a pairing, where he was put and with nothing left of what came before. */
  seek({ legs, legsTime, hands, handsTime, reel }: Moment): void {
    this.legs.seek(legs, legsTime);
    this.hands.seek(hands, handsTime);
    const { footwork } = this.hands;
    if (footwork) this.legs.seekAlong(footwork, handsTime);
    if (reel) this.legs.seekReel(reelNamed(this.moves.reels, reel.name, legs === 'crouch' ? 'low' : 'standing'), STRAIGHT_AT_HIM, reel.time);
    this.idling.seek(legs === 'stand' || legs === 'crouch' ? legsTime : 0, this.isStriking);
    this.heft.settle(this.bearing(), this.place);
  }

  pose(): Pose {
    return drawnIn(this.idling.apply(this.heft.weighDown(this.bearing())), this.moves.drawnIn, this.legs.other - this.whereabouts);
  }

  private get isStriking(): boolean {
    const { hands } = this.hands.underway;
    return hands === 'light' || hands === 'heavy';
  }

  /** How he carries himself, before the idle and his weight have their say. */
  private bearing(): Pose {
    const legs = this.legs.poseIn(0);
    const hands = this.hands.additionIn(0);
    return addPose(addPose(legs, hands), { footL: carriedBy(hands.hips, legs.footL), footR: carriedBy(hands.hips, legs.footR) });
  }
}

/** From where to where up from the floor a foot goes from staying put to going wherever his hips are thrown, in metres. */
const LOOSE = { from: 0.08, to: 0.6 };

function carriedBy([x, y, z]: Vec3, foot: Vec3): Vec3 {
  const share = smoothstep(LOOSE.from, LOOSE.to, foot[1]);
  return [x * share, y * share, z * share];
}

/** Standing in his guard. */
export const AT_REST: Moment = { legs: 'stand', legsTime: 0, hands: 'guard', handsTime: 0 };
