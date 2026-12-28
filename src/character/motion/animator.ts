import { smoothstep, type Vec3 } from '../../geometry/sdf';
import { addPose, type Pose } from '../rig/pose';
import type { WayBack } from './act';
import { HandsLayer, type Underway } from './hands';
import { drawnIn } from './drawn-in';
import { Balance } from './balance';
import { Heft } from './heft';
import { Jolt } from './jolt';
import { Idling } from './idle';
import { LeanIn, type StaysOn } from './lean-in';
import { LegsLayer, NOBODY, type AskedLegs, type Bearings, type Dashing, type Held, type Legs, type Room } from './legs';
import type { ActName, Ending, Hands, MoveSet } from './move-set';
import type { Effect } from '../../fight/exchange';
import { Remembered } from './remembered';
import { SHOVE } from './shove';
import type { SpecialBlow } from './special';
import type { Throw } from './throw';
import { STRAIGHT_AT_HIM, reelFrom, reelNamed, type Blow, type ReelName } from './reel';

/** What plays once when asked for. */
export type Press = ActName | 'jump' | 'grab';

/** How much faster a man gets up off the floor who wants to. */
const HURRIES = 1.5;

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
  /** How far into his combination it is, if not at the start of it. */
  turn?: number;
  /** Whether a heavy has a drag of smoke behind it. */
  charged?: boolean;
  /** Reeling from a blow instead, that found him as `legs` has him. */
  reel?: { name: ReelName; time: number };
}

/**
 * Decides what he does and where he stands. His legs hold him up in some pose and place, and what his upper body does
 * is added to that. The two only meet at the start of something: a blow is thrown to suit the stance he is in, a punch
 * may take a step with it if he is standing still, a kick takes his legs along, and leaving the floor breaks off a trick. The idle's sway, the drag of his own weight and what a blow does to his balance go on top of everything.
 */
export class Animator {
  private readonly legs: LegsLayer;
  private readonly hands: HandsLayer;
  private readonly heft = new Heft();
  private readonly balance = new Balance();
  private readonly jolt = new Jolt();
  private readonly leanIn = new LeanIn();
  private readonly idling: Idling;
  /** A dash asked for before he could. */
  private readonly dashes = new Remembered<Dashing>();
  /** The same for a hold. */
  private readonly holds = new Remembered<'grab'>();
  /** Whether he has asked for something since he was knocked down: he is up all the sooner. */
  private hurries = false;

  constructor(private readonly moves: MoveSet) {
    this.idling = new Idling(moves.idle);
    this.legs = new LegsLayer(moves, (how) => this.hands.onTakeOff(how));
    this.hands = new HandsLayer(moves, {
      walksOnUnder: (footwork) => this.legs.walksOnUnder(footwork),
      stance: () => this.legs.strikesFrom,
      letsStart: (act) => this.legs.letsStart(act),
      untilLanding: () => this.legs.untilLanding,
      carried: (ahead) => this.legs.poseIn(ahead),
      onFootwork: (...how) => this.legs.stepAlong(...how),
    });
    this.leanIn.settle();
    this.heft.settle(this.bearing(), this.place);
    this.balance.settle(this.bearing());
  }

  get doing(): Doing {
    return { legs: this.legs.doing, hands: this.hands.doing };
  }

  /** How far he is out of the fight as a round ends for him, from 0 to 1. */
  get hasEnded(): number {
    return this.legs.hasEnded;
  }

  /** What his upper body is in the middle of. */
  get underway(): Underway {
    return this.hands.underway;
  }

  /** The blow only he has that he is in the middle of, if he is. */
  get special(): SpecialBlow | null {
    return this.hands.special;
  }

  /** Seconds since he set out on a leap whose front foot hasn't hit anyone yet, if he is in one. */
  get leaping(): number | null {
    return this.legs.leaping;
  }

  /** Metres forward of where he was put. `pose` is relative to this, so it changes a step at a time. */
  get place(): number {
    return this.legs.place;
  }

  /** Where he would stand if he stopped where his feet are now, in the same metres. */
  get settlesAt(): number {
    return this.legs.settlesAt;
  }

  /** How far forward his weight is, in the same metres. It glides where `place` steps. */
  get whereabouts(): number {
    return this.legs.whereabouts;
  }

  /** Where the steps he is taking into a blow will leave him, in the same metres, or where he is if he is taking none. */
  get headsFor(): number {
    return this.legs.headsFor;
  }

  /** Where the step he takes towards the other man will leave him, in the same metres, or where he is if he takes none. */
  get stepsTo(): number {
    return this.legs.stepsTo;
  }

  /** Where he comes down, in the same metres as `place`, while he is in the air over the other man. */
  get landsAt(): number | null {
    return this.legs.landsAt;
  }

  /** How far up the jump or leap he is in takes his hips, in metres, from when he sets off until he lands. */
  get risesTo(): number {
    return this.legs.risesTo;
  }

  /** Whether a blow has taken him off his feet and he isn't back on them. */
  get isDown(): boolean {
    return this.legs.isDown;
  }

  /** Whether he would do something else at once: his legs hold him up and his hands are in his guard. */
  get isFree(): boolean {
    return this.legs.isFree && this.hands.isFree;
  }

  /** Whether he could shut his guard at once. */
  get canGuard(): boolean {
    return this.legs.isSteady && this.hands.isFree;
  }

  /** Whether he is off the floor, or about to be. */
  get isAloft(): boolean {
    return this.legs.untilLanding > 0 || this.legs.liftsHimself;
  }

  /** How far his hips are above where they are in his guard, in metres; below it is negative. */
  get rise(): number {
    return this.legs.rise;
  }

  /** Starts a move at once, or as soon as he can if that is within a moment. */
  press(press: Press | Dashing): void {
    this.hurries ||= this.isDown;
    if (press === 'jump') this.legs.takeOff(press);
    else if (press === 'special-up' && this.moves.leap) this.legs.takeOff('leap');
    else if (press === 'dash-forward' || press === 'dash-back') {
      this.dashes.keep(press);
      this.dashIfAsked();
    } else if (press === 'grab') this.askForHold();
    else this.hands.start(press);
  }

  /** In the middle of a blow of his there is no going for a hold, unless he has only just set out on it. */
  private askForHold(): void {
    if (this.hands.isStriking && !this.hands.makesWayForHold) return;
    this.holds.keep('grab');
    this.reachIfAsked();
  }

  private reachIfAsked(): void {
    if (this.holds.take(() => this.hands.makesWayForHold && this.legs.letsReach)) this.takeOver('grab', () => this.legs.reach());
  }

  /** Has something take all of him for as long as it says. */
  private takeOver(whole: 'grab' | 'throw' | 'shove', takesHisLegs: () => number): void {
    this.dashes.forget();
    this.holds.forget();
    this.hands.breakOff(() => {
      const over = takesHisLegs();
      return { free: over, over };
    }, whole);
  }

  /** Seconds he has been at a hold, a throw or a shove, if he is. */
  get atGripsFor(): number | null {
    return this.legs.atGripsFor;
  }

  /** Throws the man he has got hold of, from `standsAt` metres forward of where he was put, and ends `back` metres behind that. */
  throwDown(standsAt: number, back: number): void {
    this.takeOver('throw', () => this.legs.throwDown(standsAt, back));
  }

  /** Is thrown, and gets up `nearer` to him who does it than he stood, in metres. */
  goDown(by: Throw, nearer: number): void {
    this.forgetAll();
    this.hands.breakOff(() => this.legs.goDown(by, nearer));
  }

  /** Doesn't get up again after that throw. */
  stayDown(by: Throw): void {
    this.legs.stayDown(by);
  }

  /** Shoves off the man who holds him, and himself so many metres back. */
  shoveOff(metres: number): void {
    this.takeOver('shove', () => this.legs.shoveOff(metres));
  }

  /** Is shoved off the man he holds, so many metres back, and takes as long over it. */
  beShovedOff(metres: number): void {
    this.forgetAll();
    this.hands.breakOff(() => this.legs.reel({ ...reelNamed(this.moves.reels, 'head-heavy', 'standing'), push: metres }, STRAIGHT_AT_HIM, SHOVE));
  }

  /** Nothing he was about to do, nor any hurry he was in, outlasts what the other man does to him. */
  private forgetAll(): void {
    this.dashes.forget();
    this.holds.forget();
    this.hurries = false;
  }

  /** Dashes if he was asked to and has nothing else to do. */
  private dashIfAsked(): void {
    const asked = this.dashes.take(() => this.isFree);
    if (asked) this.legs.dash(asked === 'dash-forward' ? 'forward' : 'back');
  }

  /** Says how far he may go, where the other man stands, if there is one, and where a jump over him would land, if there is one to be had. */
  keepWithin(room: Room, other: Bearings = NOBODY, beyond: number | null = null): void {
    this.legs.room = room;
    this.legs.other = other;
    this.legs.beyond = beyond;
  }

  /** Lets him go so much further either way than he may as long as he is on his feet, until he is next told how far he may. */
  widenRoom(by: number): void {
    this.legs.widenRoom(by);
  }

  /** Says what is held. */
  steer(held: Held): void {
    this.legs.steer(held);
  }

  /** How far off the other man is, in metres. */
  get gap(): number {
    return this.legs.other.place - this.whereabouts;
  }

  /** Whether his guard is shut. */
  get isShut(): boolean {
    return this.legs.doing === 'shut' || this.legs.doing === 'shut-low';
  }

  /** Has him shut his guard, or open it again. */
  brace(braced: boolean): void {
    this.legs.brace(braced);
  }

  /** A blow breaks off whatever he is doing and sends him `back` so many metres, or as far as it comes to him. */
  take(blow: Blow, effect: Effect, back?: number): void {
    const how = reelFrom(this.moves.reels, blow, this.legs.stance, effect);
    this.forgetAll();
    if (effect.kind === 'reels') this.balance.take(blow.force, blow.way);
    this.hands.breakOff(() => this.legs.reel(back === undefined ? how : { ...how, push: back }, blow.way, 'stun' in effect ? effect.stun : undefined));
  }

  /** A blow hurts him and doesn't stop him. */
  shrugOff({ force, way }: Pick<Blow, 'force' | 'way'>): void {
    this.jolt.take(force, way);
  }

  /** Whether his next heavy has a drag of smoke behind it. */
  charge(charged: boolean): void {
    this.hands.charge(charged);
  }

  /** Says how weary he is, from 0 to 1. It shows in how he stands. */
  tire(weariness: number): void {
    this.idling.tire(weariness);
  }

  /** Has him stand about with his hands down, or get back into his guard. */
  standEasy(easy: boolean): void {
    this.idling.standEasy(easy);
  }

  /** Steps back so many metres to make room, if his legs are free to. */
  giveGround(metres: number): void {
    this.legs.giveGround(metres);
  }

  /** Has the other man move him so many metres back for a blow that needs the room, whatever he is doing. */
  makeRoom(metres: number): void {
    this.legs.makeRoom(metres);
  }

  /** Stays where he is after all. */
  holdGround(): void {
    this.legs.holdGround();
  }

  /** Drops whatever he is doing for how the round ends for him, and stays in that. */
  end(how: Ending): void {
    this.hands.drop();
    this.legs.end(how);
  }

  /** Lets go of the smoke he is having, or was about to have. */
  dropTrick(): void {
    this.hands.dropTrick();
  }

  /** Has him stand where he has got to, before he turns round there. */
  settle(): void {
    this.legs.settle();
  }

  /** Shows himself before a match, from however he stands about to his guard. */
  showIn(): void {
    const standing = this.pose();
    this.hands.drop();
    this.idling.standReady();
    this.legs.showIn(standing);
  }

  /** His blow has landed, `clean` or on a guard, and he goes on with it from there. While it holds them both he `stays` on the other man. */
  hasLanded(clean: boolean, back: WayBack, stays: StaysOn): void {
    this.hands.hasLanded(clean);
    this.leanIn.start(stays, back.runsOn);
    this.legs.cutTo(back);
    this.hands.cutTo(back);
  }

  /** The foot of his leap has hit the other man, or been `caught` on his guard, which leaves him nothing to do but find his feet. */
  cutLeapShort(caught: boolean): void {
    if (!caught) return void this.legs.cutLeapShort(caught);
    this.hands.breakOff(() => {
      const over = this.legs.cutLeapShort(caught);
      return { free: over, over };
    });
  }

  /** How much is left of his way into the pose the pause at a blow is for, from 1 to 0, if the blow has one. */
  get leftToFold(): number | null {
    return this.legs.leftToFold;
  }

  /** He gives way to a blow while that still holds him, `seconds` further into how he reels from it. */
  give(seconds: number): void {
    this.legs.give(seconds);
    this.hands.give(seconds);
    this.swing(seconds);
  }

  /** He leans on into a blow of his while that holds them both, or goes on with what a throw has set going. */
  lean(seconds: number): void {
    this.jolt.advance(seconds);
    const further = this.leanIn.hold(seconds);
    this.legs.runOn(further);
    this.hands.runOn(further);
    if (this.legs.givenOver === 0) return;
    this.legs.carryOn(seconds);
    this.swing(seconds);
  }

  /** What he has struck with has so many metres left to go to the other man, and he leans into it that much more. */
  leanFurther(metres: number): void {
    this.leanIn.further(metres);
  }

  /** Holds what he has struck with so many metres further back from the other man. */
  holdBack(metres: number): void {
    this.leanIn.holdBack(metres);
  }

  /** Undoes the end of the last `advance`: no more than all of it. How his weight swings is left as it is, as that hardly shows. */
  takeBack(elapsed: number): void {
    const seconds = elapsed * this.pace;
    this.idling.takeBack(seconds);
    this.legs.takeBack(seconds);
    this.hands.takeBack(seconds);
  }

  advance(elapsed: number): void {
    const deltaSeconds = elapsed * this.pace;
    this.legs.advance(deltaSeconds);
    this.hands.advance(deltaSeconds);
    this.dashes.advance(deltaSeconds);
    this.dashIfAsked();
    this.holds.advance(deltaSeconds);
    this.reachIfAsked();
    this.idling.advance(deltaSeconds, this.isStriking || this.isGivenOver);
    this.leanIn.advance(deltaSeconds);
    this.jolt.advance(deltaSeconds);
    this.swing(deltaSeconds);
  }

  /** How fast his time goes by. */
  private get pace(): number {
    return this.hurries && this.legs.getsUp ? HURRIES : 1;
  }

  /** His weight follows what the rest of him does. */
  private swing(seconds: number): void {
    const bearing = this.bearing();
    this.heft.advance(seconds, bearing, this.place);
    this.balance.advance(seconds, bearing);
  }

  /** Puts him at one moment of a pairing, where he was put and with nothing left of what came before. */
  seek({ legs, legsTime, hands, handsTime, turn = 0, charged = false, reel }: Moment): void {
    this.legs.seek(legs, legsTime);
    this.hands.seek(hands, handsTime, turn, charged);
    const { footwork } = this.hands;
    if (footwork) this.legs.seekAlong(footwork, handsTime);
    if (reel) this.legs.seekReel(reelNamed(this.moves.reels, reel.name, legs === 'crouch' ? 'low' : 'standing'), STRAIGHT_AT_HIM, reel.time);
    this.idling.seek(legs === 'stand' || legs === 'crouch' ? legsTime : 0, this.isStriking);
    this.leanIn.settle();
    this.jolt.settle();
    this.heft.settle(this.bearing(), this.place);
    this.balance.settle(this.bearing());
  }

  /** Whether a hold, a throw or a shove has him. */
  get isGivenOver(): boolean {
    return this.legs.atGripsFor !== null || this.legs.givenOver > 0;
  }

  /** How he is, or will be `ahead` seconds from now if he goes on with what he is doing. How his weight swings is taken as it is. `cramped` is how far that looks as it does where he has no room for it, from 0 to 1. */
  pose(ahead = 0, cramped = 0): Pose {
    const { givenOver } = this.legs;
    const balanced = this.balance.apply(this.heft.weighDown(this.bearing(ahead, cramped), 1 - givenOver), this.idling.freely);
    // His hands sway where he has drawn them in to as well. In a throw they have something better to do.
    return this.idling.apply(drawnIn(this.jolt.apply(this.leanIn.apply(balanced)), this.moves.drawnIn, this.gap + givenOver * HANDS_BUSY));
  }

  private get isStriking(): boolean {
    return this.hands.isStriking;
  }

  /** How he carries himself, before the idle and his weight have their say. */
  private bearing(ahead = 0, cramped = 0): Pose {
    const legs = this.legs.poseIn(ahead, cramped);
    const hands = this.hands.additionIn(ahead);
    return addPose(addPose(legs, hands), { footL: carriedBy(hands.hips, legs.footL), footR: carriedBy(hands.hips, legs.footR) });
  }
}

/** As if the other man were so much further off, in metres: too far to draw his hands in for. */
const HANDS_BUSY = 1.3;

/** From where to where up from the floor a foot goes from staying put to going wherever his hips are thrown, in metres. */
const LOOSE = { from: 0.08, to: 0.6 };

function carriedBy([x, y, z]: Vec3, foot: Vec3): Vec3 {
  const share = smoothstep(LOOSE.from, LOOSE.to, foot[1]);
  return [x * share, y * share, z * share];
}

/** Standing in his guard. */
export const AT_REST: Moment = { legs: 'stand', legsTime: 0, hands: 'guard', handsTime: 0 };
