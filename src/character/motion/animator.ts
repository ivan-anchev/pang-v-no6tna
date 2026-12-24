import { addPose, type Pose } from '../rig/pose';
import { GUARD } from './guard';
import { HandsLayer, type ActName, type Hands } from './hands';
import { Heft } from './heft';
import { withIdle } from './idle';
import { LegsLayer, type Held, type Legs } from './legs';

/** What plays once when asked for. */
export type Press = ActName | 'jump';

/** What he is doing: his legs and his upper body each go their own way, in any pairing. */
export interface Doing {
  legs: Legs;
  hands: Hands;
}

/** One moment of a pairing, with how long each half has been at it, in seconds. */
export interface Moment extends Doing {
  legsTime: number;
  handsTime: number;
}

/**
 * Decides what he does and where he stands. His legs hold him up in some pose and place, and what his upper body does
 * is added to that. The two only meet at the start of something: a punch is thrown to suit the stance he is in
 * and may take a step with it if he is standing still, and a jump breaks off a smoke. The idle's sway and the drag of his own weight go on top of everything.
 */
export class Animator {
  private readonly legs = new LegsLayer(() => this.hands.breakOffSmoke());
  private readonly hands = new HandsLayer({
    stance: () => this.legs.stance,
    onFootwork: (footwork) => this.legs.stepAlong(footwork),
  });
  private readonly heft = new Heft();
  private idleTime = 0;

  constructor() {
    this.heft.settle(this.bearing(), this.place);
  }

  get doing(): Doing {
    return { legs: this.legs.doing, hands: this.hands.doing };
  }

  /** Metres forward of where he was put. `pose` is relative to this, so it changes a step at a time. */
  get place(): number {
    return this.legs.place;
  }

  /** How far forward his weight is, in the same metres. It glides where `place` steps. */
  get whereabouts(): number {
    return this.legs.place + this.legs.poseIn(0).hips[2] - GUARD.hips[2];
  }

  /** Starts a move at once, or as soon as he can if that is within a moment. */
  press(press: Press): void {
    if (press === 'jump') this.legs.jump();
    else this.hands.start(press);
  }

  /** Says what is held. */
  steer(held: Held): void {
    this.legs.steer(held);
  }

  advance(deltaSeconds: number): void {
    this.idleTime += deltaSeconds;
    this.legs.advance(deltaSeconds);
    this.hands.advance(deltaSeconds);
    this.heft.advance(deltaSeconds, this.bearing(), this.place);
  }

  /** Puts him at one moment of a pairing, where he was put and with nothing left of what came before. */
  seek({ legs, legsTime, hands, handsTime }: Moment): void {
    this.legs.seek(legs, legsTime);
    this.hands.seek(hands, handsTime);
    this.idleTime = legs === 'stand' || legs === 'crouch' ? legsTime : 0;
    this.heft.settle(this.bearing(), this.place);
  }

  pose(): Pose {
    return withIdle(this.heft.weighDown(this.bearing()), this.idleTime);
  }

  /** How he carries himself, before the idle and his weight have their say. */
  private bearing(): Pose {
    return addPose(this.legs.poseIn(0), this.hands.additionIn(0));
  }
}

/** Standing in his guard. */
export const AT_REST: Moment = { legs: 'stand', legsTime: 0, hands: 'guard', handsTime: 0 };
