import { lerp, smoothstep, type Vec3 } from '../../geometry/sdf';
import { combinePoses, type Pose } from '../rig/pose';
import { movedForward } from '../rig/pose-space';
import { outIn, steadied, type Addition, type Footwork, type Stance, type WayBack } from './act';
import { CUTS, Transition, atRest, motionOf, type Motion } from './blend';
import type { Step } from './box-step';
import type { OnItsWay } from './courses';
import { MakingRoom } from './making-room';
import { STRIKES_FROM } from './dash';
import { Momentum } from './momentum';
import type { ActName, Ending, MoveSet, Whole } from './move-set';
import { backOnChest, seenFromChest } from './on-chest';
import { GETS_GOING, goneIn, withTheRestIn } from './pace';
import { ON_HIS_FEET, drawnOut, fromLower, type Reel, type Reeling } from './reel';
import { Remembered } from './remembered';
import { shoving } from './shove';
import { shuffleBack, stopIn } from './shuffle';
import type { Planted, Stride } from './stride';
import { GRAB, reaching, type Throw } from './throw';
import type { Move } from './track';

/** Everything that can be asked of his legs. */
export const LEGS = ['stand', 'walk-forward', 'walk-back', 'dash-forward', 'dash-back', 'crouch', 'shut', 'shut-low', 'jump', 'over', 'leap', 'won', 'lost', 'drawn', 'enters'] as const;
export type AskedLegs = (typeof LEGS)[number];
/** What takes him off the floor. It runs its course before his legs do anything else. Over the other man is a jump too. */
export type Leaving = Extract<AskedLegs, 'jump' | 'over' | 'leap'>;
/** A burst along the floor. It runs its course as well, but a blow of his can break one forward off. */
export type Dashing = Extract<AskedLegs, 'dash-forward' | 'dash-back'>;
/** What his legs do otherwise, for as long as it is held. */
type Grounded = Exclude<AskedLegs, Leaving | Dashing | Ending | 'enters'>;
/** They strike when an act needs them for itself, as a kick does, and go with the rest of him in whatever takes all of him. They see both through as well. */
export type Legs = AskedLegs | 'strike' | Whole;

/** What is being held down right now. */
export interface Held {
  walk: 'forward' | 'back' | null;
  crouch: boolean;
}

/** How long his legs take to pass into each from whatever they were doing. His guard is shut before the quickest blow gets there. */
const EASE_IN: Record<Legs, number> = { stand: 0.12, 'walk-forward': 0.07, 'walk-back': 0.07, 'dash-forward': 0.05, 'dash-back': 0.05, crouch: 0.1, shut: 0.035, 'shut-low': 0.035, jump: 0.08, over: 0.08, leap: 0.08, strike: 0.08, reel: 0.12, grab: 0.05, throw: 0.1, shove: 0.06, won: 0.3, lost: 0.3, drawn: 0.3, enters: 0.3 };

/** How far what he strikes hard with takes him on out of a walk at full speed, in metres: further in, or still away. The walk runs out into it over so many seconds. */
const CARRIES_ON = { forward: 0.35, back: 0.2, runsOut: 0.2 };

/** How much further he steps into something quick on his way back, for how far that still takes him, in metres. */
const MAKES_UP = 0.05;

/** How long a walk in has to go on under something quick to carry it all the way out, in seconds. */
const WALKS_IT_OUT = 0.13;

/** How long he takes to hold himself still above a walk, in seconds. */
const STEADIES = 0.05;

/** How much further off than he would like the other man may be for something quick to land, in metres. */
const STILL_LANDS = 0.04;

/** How much further back a man's head is than the rest of him after a blow, in metres. */
const HEAD_GOES_BACK = 0.05;

/** With room for less of a dash than this share of it he stays where he is. */
const LEAST_DASH = 0.25;

/** Too little of a step to be worth taking. */
const LEAST_STEP = 0.004;

/** When a punch is as far out as it gets, in seconds. */
const outAt = ({ duration, lands = duration / 2 }: Addition): number => lands * 1.4;

const isLeaving = (legs: Legs): legs is Leaving => legs === 'jump' || legs === 'over' || legs === 'leap';
const isDashing = (legs: Legs): legs is Dashing => legs === 'dash-forward' || legs === 'dash-back';
const isShut = (legs: Legs): legs is 'shut' | 'shut-low' => legs === 'shut' || legs === 'shut-low';
const isAtGrips = (legs: Legs): legs is 'grab' | 'throw' | 'shove' => legs === 'grab' || legs === 'throw' || legs === 'shove';
const isEnding = (legs: Legs): legs is Ending => legs === 'won' || legs === 'lost' || legs === 'drawn';
/** How long before he can be hit again a man who gets up can do something about it, in seconds. */
const GUARDS_FIRST = 0.05;

/** A jump forward comes down this near to the other man, in metres, if it takes no more than so much on top of how far it goes. */
const LANDS_WITHIN = 1.15;
const STRETCHES = 0.3;

/** How long after he has landed from a jump he can walk or jump again, in seconds. He can strike and guard at once. */
const FINDS_HIS_FEET = 0.03;

/** What he does in one place for as long as it lasts, with either foot where his guard has it. */
const isInPlace = (legs: Legs) => legs === 'stand' || legs === 'crouch' || legs === 'shut' || legs === 'shut-low';

/** How far the floor goes either way from its middle, in metres. */
export const FLOOR_LIMIT = 4;

/** The least and the most he may go forward from where he was put, in metres. */
export type Room = readonly [least: number, most: number];
/** For what brings two men right up to each other. */
const ALL_THE_ROOM: Room = [-Infinity, Infinity];

/** For how long a man who is thrown is still on his feet, more or less, in seconds. */
const KEEPS_HIS_FEET = 0.25;
/** How long it takes at either end of a throw for his poses to be nothing but the throw's, in seconds. */
const GIVEN_OVER = { in: 0.1, out: 0.25 };

/** Where a man is, and where the steps he is taking into a blow will leave him, in metres. */
export interface Bearings {
  place: number;
  headsFor: number;
}

/** Nobody within reach. */
export const NOBODY: Bearings = { place: Infinity, headsFor: Infinity };

/** Something as it is, and as it looks where he has no room for it. */
type BothLooks<T> = readonly [asItIs: T, cramped: T];
const inBothLooks = <T>(make: (isCramped: boolean) => T): BothLooks<T> => [make(false), make(true)];

const holding = (pose: Pose): Move => ({ duration: Infinity, travel: 0, sample: () => pose });

/** His legs, and the trunk and guard they carry. They go wherever the held keys send them, once he is on the floor. */
export class LegsLayer {
  private current: Legs = 'stand';
  private readonly standing: Move;
  private readonly crouching: Move;
  private move: Move;
  private time = 0;
  private held: Held = { walk: null, crouch: false };
  /** Whether he shuts his guard, as a blow is coming. */
  private braced = false;
  private standsAt = 0;
  /** He takes no step that would end outside it. */
  room: Room = [-FLOOR_LIMIT, FLOOR_LIMIT];
  /** Where the other man is, forward of where he was put, and where the steps he is taking into a blow will leave that one, in metres. */
  other: Bearings = NOBODY;
  /** Where a jump over the other man would land him, forward of where he was put, if there is one to be had. */
  beyond: number | null = null;
  /** How he passes into what he does, and how that looks where he has no room for what he did. */
  private readonly transitions = inBothLooks(() => new Transition());
  private readonly makingRoom = new MakingRoom();
  private readonly momentum = new Momentum();
  private readonly early = new Remembered<Leaving>();
  /** How he was held when he last struck or was struck. */
  private struckFrom: Stance = 'standing';
  /** When all of him lay on the floor from the last blow that took him off his feet, and when he is back on them, in seconds from when it landed. */
  private liesFrom = 0;
  private downUntil = 0;
  /** The moment of his reeling that the pause at the blow shows, if there is one. */
  private heldAt: number | null = null;
  /** From when on he counts as off his feet, in the same seconds. */
  private downAfter = 0;
  /** From when on a throw takes him away from where he stands, and by when he stands where it leaves him, in seconds from its start, if he is in one: his hips go all over the place in between. */
  private settles: { from: number; by: number } | null = null;
  /** When he can do something else again after that blow, in the same seconds. */
  private freeFrom = 0;
  /** Seconds since a blow that he gives way to let go of him. */
  private letGoFor = GETS_GOING;
  /** When what he throws is as far out as it gets, if the steps he is taking are those of something quick from where he stood, in seconds. A walk may break them off, one back or right up to the other man only then, unless that has landed or goes after a man he has just hit. */
  private lungesUntil: number | null = null;
  /** What his hands do on a walk that goes on under it, and how long they have been at it, in seconds. */
  private under: { does: Addition; since: number } | null = null;
  /** What came of the front foot of his leap: still on its way, on the other man, or caught on his guard. */
  private leapt: 'out' | 'hit' | 'caught' = 'out';

  constructor(private readonly moves: MoveSet, private readonly onTakeOff: (how: Leaving) => void) {
    this.standing = holding(moves.guard);
    this.crouching = holding(moves.crouched);
    this.move = this.standing;
  }

  get doing(): Legs {
    return this.current;
  }

  /** How far he is into how a round ends for him, from 0, before it, to 1. */
  get hasEnded(): number {
    return isEnding(this.current) ? smoothstep(0, EASE_IN[this.current], this.time) : 0;
  }

  /** How his legs hold him, or are about to: a jump or leap counts from the press until he has landed. */
  get stance(): Stance {
    if (this.liftsHimself) return 'airborne';
    if (this.current === 'strike' || this.current === 'reel') return this.struckFrom;
    if (this.untilLanding > 0) return 'airborne';
    return this.current === 'crouch' || this.current === 'shut-low' ? 'low' : 'standing';
  }

  /** Whether a blow of his own has taken him off the floor. */
  get liftsHimself(): boolean {
    return this.current === 'strike' && this.rise > ON_HIS_FEET;
  }

  /** Whether they would do something else at once if it were asked of them. */
  get isFree(): boolean {
    return !this.isBusy;
  }

  /** Whether they hold him up well enough for him to guard himself, or to strike. That is a little sooner after a jump. */
  get isSteady(): boolean {
    return this.isFree || this.hasLanded;
  }

  /** Whether he is back on the floor from a jump or leap, and not off balance. */
  private get hasLanded(): boolean {
    return isLeaving(this.current) && this.untilLanding === 0 && this.leapt !== 'caught';
  }

  /** Seconds until he lands from a jump or leap: none once he has, or if he is in neither. */
  get untilLanding(): number {
    return isLeaving(this.current) ? Math.max(0, (this.moves[this.current]?.lands ?? 0) - this.time) : 0;
  }

  /** How far up the jump or leap he is in takes his hips, in metres: 0 once he has landed, or if he is in neither. */
  get risesTo(): number {
    return isLeaving(this.current) && this.untilLanding > 0 ? (this.moves[this.current]?.rises ?? 0) : 0;
  }

  /** Seconds since he set out on a leap whose front foot hasn't hit anyone yet, if he is in one. */
  get leaping(): number | null {
    return this.current === 'leap' && this.leapt === 'out' && this.untilLanding > 0 ? this.time : null;
  }

  /** Where he comes down, forward of where he was put, while he is in the air over the other man. */
  get landsAt(): number | null {
    return this.current === 'over' && this.untilLanding > 0 ? this.standsAt + this.move.travel : null;
  }

  /** Where the steps he is taking into a blow, or that one has him take, or a dash will leave him, forward of where he was put, or where he is if he is taking none. */
  get headsFor(): number {
    return this.current === 'strike' || this.current === 'reel' || isAtGrips(this.current) || isDashing(this.current) ? this.standsAt + this.move.travel : this.whereabouts;
  }

  /** Where the step he takes towards the other man will leave him, forward of where he was put, on a walk or in a dash, or where he is if he takes none. */
  get stepsTo(): number {
    return this.walks === 'forward' || this.current === 'dash-forward' ? this.standsAt + this.move.travel : this.whereabouts;
  }

  /** Whether a blow has taken him off his feet and he isn't back on them. */
  get isDown(): boolean {
    return this.current === 'reel' && this.time >= this.downAfter && this.time < this.downUntil;
  }

  /** Seconds he has been at a hold, a throw or a shove, if he is. */
  get atGripsFor(): number | null {
    return isAtGrips(this.current) ? this.time : null;
  }

  /** How far a throw has all of him, whoever throws, from 0 to 1. Who won't get up again it never gives back. */
  get givenOver(): number {
    if (!this.settles) return 0;
    const left = this.move.duration - this.time;
    return smoothstep(0, GIVEN_OVER.in, this.time) * smoothstep(0, GIVEN_OVER.out, left);
  }

  /** Whether he lies on the floor or is on his way up from it: he won't be if he has been knocked out. */
  get getsUp(): boolean {
    return this.isDown && this.time >= this.liesFrom;
  }

  /** Metres forward of where he was put. `poseIn` is relative to this. */
  get place(): number {
    return this.standsAt;
  }

  /** Where he would stand if he stopped where his feet are now, in the same metres. */
  get settlesAt(): number {
    return this.standsAt + plantedShift(motionOf((ahead) => this.bearingIn(ahead)), this.moves.guard);
  }

  /** How far forward his weight is, in the same metres. A man who is down still takes up the place where he will get up. */
  get whereabouts(): number {
    if (this.settles) return this.standsAt + this.move.travel * smoothstep(this.settles.from, this.settles.by, this.time);
    const gone = this.bearingIn(0).hips[2] - this.moves.guard.hips[2];
    return this.standsAt + (this.isDown ? Math.max(gone, this.move.travel) : gone);
  }

  /** How far his hips are above where they are in his guard, in metres; below it is negative. */
  get rise(): number {
    return this.bearingIn(0).hips[1] - this.moves.guard.hips[1];
  }

  steer(held: Held): void {
    this.held = held;
    this.doWhatIsHeld();
  }

  /** Has him shut his guard, or open it again. */
  brace(braced: boolean): void {
    if (braced === this.braced) return;
    this.braced = braced;
    this.doWhatIsHeld();
  }

  /** Jumps or leaps, or remembers to if he has yet to recover from the last one or from a kick. Does nothing if it is no move of his. */
  takeOff(how: Leaving): void {
    if (!this.moves[how]) return;
    if (this.isBusy) this.early.keep(how);
    else this.leave(how);
  }

  /** Dashes, if he is up and has the room. */
  dash(way: 'forward' | 'back'): void {
    if (!this.held.crouch && this.shareOf(this.moves.dash[way].travel, this.standsAt) >= LEAST_DASH) this.enter(`dash-${way}`);
  }

  /** Whether they let his hands start something: in a dash in, only once he is well on his way, and in one away not at all. */
  letsStart(act: ActName): boolean {
    if (this.current === 'dash-back') return false;
    return this.current !== 'dash-forward' || (this.time >= STRIKES_FROM && act !== 'trick' && !(act === 'light' && this.held.crouch));
  }

  /** Whether they let him go for a hold: on the floor, and not on his way out. They break off a blow for it that he has only just set out on. */
  get letsReach(): boolean {
    if (this.current === 'dash-forward') return this.time >= STRIKES_FROM;
    return this.isSteady || this.current === 'strike';
  }

  /** How he strikes from how they hold him now: out of a dash he may drop into his crouch for it. */
  get strikesFrom(): Stance {
    return this.current === 'dash-forward' && this.held.crouch ? 'low' : this.stance;
  }

  /** Has him stand where whatever he is getting over has taken him, before he turns round there. */
  settle(): void {
    if (this.current === 'reel' || isLeaving(this.current)) this.enter('stand');
  }

  /** Plays how a round ends for him, and stays in that. */
  end(how: Ending): void {
    this.enter(how);
  }

  /** Shows himself before a match, out of `standing`: however he stood about. */
  showIn(standing: Pose): void {
    this.seek('enters', 0);
    const entering = motionOf((ahead) => this.bearingIn(ahead));
    this.passFrom(inBothLooks(() => atRest(standing)), [entering, entering], EASE_IN.enters);
  }

  /** Gives `metres` of ground in two quick steps, unless he is in the middle of something his legs see through. */
  giveGround(metres: number): void {
    if (this.isBusy) return;
    const low = this.stance === 'low';
    this.play(low ? 'crouch' : 'stand', () => shuffleBack(low ? this.moves.crouched : this.moves.guard, metres * this.shareOf(-metres, this.standsAt)));
  }

  /** Has the other man move him `metres` back for a blow that needs the room, whatever he is doing. */
  makeRoom(metres: number): void {
    if (this.walks === 'forward' || this.current === 'dash-forward') this.enter('stand');
    this.makingRoom.start(metres * this.shareOf(-metres, this.standsAt));
  }

  /** Stays where he is after all, however far back that has sent him. */
  holdGround(): void {
    this.makingRoom.stop();
  }

  /** Puts his feet through the steps that go with what his hands do, starting `from` seconds into them if he sees them through. */
  stepAlong(footwork: Footwork, followsUp: boolean, from: number, does: Addition): void {
    if (footwork.seenThrough) {
      this.struckFrom = footwork.standsUp ? 'standing' : this.strikesFrom;
      if (this.walks || isDashing(this.current)) this.strideInto(footwork);
      else this.play('strike', () => (followsUp ? this.goingAfter(footwork) : this.steppingInto(footwork)), plantedShift, from);
    } else if (isInPlace(this.current) || this.current === 'reel') {
      this.play(this.stance === 'low' ? 'crouch' : 'stand', () => (followsUp ? this.goingAfter(footwork) : this.steppingInto(footwork)));
      this.lungesUntil = followsUp ? null : outAt(does);
    } else if (this.walksOnUnder(footwork) || isDashing(this.current)) this.goOnUnder(does);
    else if (this.walks) {
      this.stopFor(footwork);
      this.lungesUntil = outAt(does);
    }
  }

  /** Which way he goes on walking under something quick, if he does: on his way back he stops for a man in reach, and on his way in for one he is about to walk into, who would take the walk out of his punch. */
  walksOnUnder(footwork: Footwork): 'forward' | 'back' | null {
    return this.walks && (this.walks === 'back' ? this.isInReachOf(footwork) : this.isRunningOutOfRoom) ? null : this.walks;
  }

  /** Whether he would have to stop before something quick that he throws now is out. */
  private get isRunningOutOfRoom(): boolean {
    const { duration, travel } = this.moves.walk.forward;
    return this.room[1] - this.whereabouts < (travel / duration) * WALKS_IT_OUT;
  }

  /** Out of a walk or a dash he goes on from where his hips are. A foot that is down stays there until it is its turn to step. */
  private strideInto(footwork: Footwork): void {
    const { carriesOn, whereabouts, standsAt } = this;
    const { pose, speed } = motionOf((ahead) => this.bearingIn(ahead));
    this.play('strike', () => this.steppingInto(footwork, carriesOn, feetIn({ pose: movedForward(pose, standsAt - this.standsAt), speed })), () => whereabouts - standsAt, 0, CARRIES_ON.runsOut);
  }

  /** Walks on under what his hands do, holding himself still for that from however still he did before. */
  private goOnUnder(does: Addition): void {
    const from = this.goingOn;
    this.under = { does, since: 0 };
    this.passFrom(from, inBothLooks((isCramped) => motionOf((ahead) => this.steady(this.move.sample(this.time + ahead, isCramped), ahead))), STEADIES);
  }

  /** Whether something quick would land well from here if he stepped into it. */
  private isInReachOf({ strikesFrom, reach }: Footwork): boolean {
    return this.other.headsFor - this.whereabouts <= strikesFrom + reach.free + STILL_LANDS;
  }

  /** Stops where he is to step into something quick. */
  private stopFor(footwork: Footwork): void {
    const { whereabouts, standsAt } = this;
    const makesUp = this.walks === 'back' ? MAKES_UP : 0;
    this.play('stand', () => this.steppingInto(footwork, makesUp), () => whereabouts - standsAt);
  }

  /** His blow has landed: his steps go on with it, from rest if it goes no further. One thrown as he walks has him stand, at whichever end of the step he is nearer to. */
  cutTo(back: WayBack): void {
    this.lungesUntil = null;
    if (this.walks) return this.play('stand', () => this.standing, nearerEndOf(this.move.travel));
    if (this.current !== 'strike' && !this.isOutOnAStep) return;
    const [[asItIs, cramped], goesOn] = [this.goingOn, back.from === this.time];
    this.time = back.from;
    this.move = withTheRestIn(this.move, back);
    if (goesOn) return;
    this.passFrom([atRest(asItIs.pose), atRest(cramped.pose)], inBothLooks((isCramped) => motionOf((ahead) => this.move.sample(back.from + ahead, isCramped))), CUTS);
  }

  /** The foot of his leap has hit the other man, or been `caught` on his guard: he comes down where he is. Returns how much longer that takes him. */
  cutLeapShort(caught: boolean): number {
    const { leap } = this.moves;
    if (!leap || this.leaping === null) return 0;
    const from = this.goingOn;
    this.leapt = caught ? 'caught' : 'hit';
    this.move = leap.cutShort(this.move.travel, this.time, caught);
    this.passFrom(from, inBothLooks((isCramped) => motionOf((ahead) => this.move.sample(this.time + ahead, isCramped))), CUTS);
    return this.move.duration - this.time;
  }

  /** Lets him go so much further either way than he may as long as he is on his feet. */
  widenRoom(by: number): void {
    this.room = [this.room[0] - by, this.room[1] + by];
  }

  /** All of him reels from a blow that goes `way`, out of whatever he was doing. He can do something else `stun` seconds from now, or once he is through it. Returns when that is, and when he is through it. */
  reel(how: Reel, way: Vec3, stun?: number): { free: number; over: number } {
    const [stance, rise] = [this.stance, this.rise];
    this.early.forget();
    this.play('reel', () => this.reelingBack(how, way, rise, stun));
    this.struckFrom = this.downUntil > 0 ? 'standing' : stance;
    return { free: this.freeFrom, over: this.move.duration };
  }

  /** Goes for a hold on the other man, a step nearer if he has to be. Returns when he is through with it if he gets none. */
  reach(): number {
    const { throws, guard } = this.moves;
    this.room = ALL_THE_ROOM;
    this.play('grab', () => reaching(guard, throws, Math.min(GRAB.steps, Math.max(0, this.other.headsFor - this.standsAt - throws.apart))));
    this.struckFrom = 'standing';
    return this.move.duration;
  }

  /** Throws the man he has got hold of, from `standsAt`, which is as far from him as it takes, and ends `back` metres behind that. Returns when he is through with it. */
  throwDown(standsAt: number, back: number): number {
    const shift = standsAt - this.standsAt;
    this.room = ALL_THE_ROOM;
    this.play('throw', () => this.moves.throws.throws(back), () => shift);
    [this.settles, this.letGoFor] = [{ from: 0, by: this.move.duration }, GETS_GOING];
    return this.move.duration;
  }

  /** Is thrown, and gets up `nearer` to him who does it than he stood. Returns the same as `reel`. */
  goDown({ goesDown, floor }: Throw, nearer: number): { free: number; over: number } {
    this.early.forget();
    this.room = ALL_THE_ROOM;
    this.play('reel', () => this.fallingIn(goesDown(nearer)));
    [this.struckFrom, this.downAfter, this.settles, this.letGoFor] = ['standing', KEEPS_HIS_FEET, { from: KEEPS_HIS_FEET, by: floor }, GETS_GOING];
    return { free: this.freeFrom, over: this.move.duration };
  }

  /** Doesn't get up again after that throw. */
  stayDown({ goesDown }: Throw): void {
    this.move = { ...goesDown(this.move.travel, true), duration: Infinity };
    [this.downUntil, this.freeFrom] = [Infinity, Infinity];
  }

  /** Shoves off the man who holds him, and himself `metres` back. Returns when he is through with it. */
  shoveOff(metres: number): number {
    this.early.forget();
    this.play('shove', () => shoving(this.moves.guard, metres * this.shareOf(-metres, this.standsAt)));
    return this.move.duration;
  }

  /** How much is left of his way to the moment the pause at a blow shows, from 1 to 0. */
  get leftToFold(): number | null {
    return this.heldAt === null ? null : Math.max(0, 1 - this.time / this.heldAt);
  }

  /** Goes on so far into reeling from a blow while that still holds him. It takes nothing from how long he can't do anything else once it lets go. */
  give(seconds: number): void {
    this.time += seconds;
    for (const transition of this.transitions) transition.advance(seconds);
    this.recoversBy(seconds);
    this.letGoFor = 0;
  }

  /** Gets a little further into a blow while that holds him. */
  runOn(seconds: number): void {
    if (this.current !== 'strike' && !this.isOutOnAStep) return;
    this.time += seconds;
    for (const transition of this.transitions) transition.advance(seconds);
  }

  /** The other man's back has hit the floor, which holds both, but not what the throw has set going. */
  carryOn(seconds: number): void {
    if (this.settles) this.momentum.hold(this.time, seconds);
  }

  /** Undoes the end of the last `advance`. */
  takeBack(seconds: number): void {
    this.pass(-seconds);
  }

  /** So many seconds go by for him. */
  private pass(seconds: number): void {
    const gone = goneIn(this.letGoFor + seconds) - goneIn(this.letGoFor);
    this.letGoFor += seconds;
    this.time += gone;
    for (const transition of this.transitions) transition.advance(gone);
    this.standsAt -= this.makingRoom.pass(seconds);
    if (this.under) this.under.since += seconds;
    this.recoversBy(gone - seconds);
  }

  /** Puts off when he can do something else again, or stands again, by so many seconds of what he goes through. */
  private recoversBy(seconds: number): void {
    this.freeFrom += seconds;
    if (this.downUntil > 0) {
      this.liesFrom += seconds;
      this.downUntil += seconds;
    }
  }

  advance(deltaSeconds: number): void {
    if (this.letGoFor === 0 && this.downUntil === 0) this.move = drawnOut(this.move, this.freeFrom - goneIn(GETS_GOING));
    this.pass(deltaSeconds);
    this.early.advance(deltaSeconds);
    if (this.hasLanded && (this.held.crouch || this.braced)) this.goOn(this.whatIsHeld());
    if ((this.current === 'reel' || isLeaving(this.current)) && !this.isBusy) this.leaveIfAsked();
    while (this.time >= this.move.duration) this.finish();
  }

  /** Puts him at one moment of something, where he was put and with nothing left of what came before. */
  seek(legs: AskedLegs, time: number): void {
    this.standsAt = 0;
    this.under = null;
    this.settles = null;
    this.current = legs === 'leap' && !this.moves.leap ? 'stand' : legs;
    this.move = this.moveFor(this.current);
    this.time = time;
    this.letGoFor = GETS_GOING;
    this.momentum.settle();
    for (const transition of this.transitions) transition.clear();
    this.makingRoom.settle();
    this.early.forget();
  }

  /** Puts him at one moment of the steps that go with what his hands do, out of the way `seek` has left him. */
  seekAlong(footwork: Footwork, time: number): void {
    if (footwork.seenThrough) {
      this.struckFrom = footwork.standsUp ? 'standing' : this.stance;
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

  /** How he is `ahead` seconds from now, or how that looks where he is `cramped`, from 0 to 1. */
  poseIn(ahead: number, cramped = 0): Pose {
    return this.makingRoom.apply(this.bearingAs(cramped, ahead), ahead);
  }

  /** The same, but for the room he makes. */
  private bearingAs(cramped: number, ahead: number): Pose {
    if (cramped === 0 || cramped === 1) return this.bearingIn(ahead, cramped === 1);
    return combinePoses(inBothLooks((isCramped) => this.bearingIn(ahead, isCramped)), (asItIs, look) => lerp(asItIs, look, cramped));
  }

  private bearingIn(ahead: number, isCramped = false): Pose {
    const sampled = this.move.sample(this.momentum.at(this.time + ahead, this.move.duration), isCramped);
    const blended = this.transitions[isCramped ? 1 : 0].apply(this.asBlended(this.steady(sampled, ahead)), ahead);
    return this.current === 'reel' ? backOnChest(blended) : blended;
  }

  /** On a walk or a dash under a punch he keeps the rest of himself as still as he can. */
  private steady(pose: Pose, ahead: number): Pose {
    return this.under && (this.walks || isDashing(this.current)) ? steadied(pose, this.moves.guard, outIn(this.under.does, this.under.since + ahead)) : pose;
  }

  /** A blow throws his trunk about, and wherever he had his guard, it goes along. */
  private asBlended(pose: Pose): Pose {
    return this.current === 'reel' ? seenFromChest(pose) : pose;
  }

  /** Whether he is in the middle of something his legs see through. */
  private get isBusy(): boolean {
    if (this.current === 'reel') return this.time < this.freeFrom;
    if (isLeaving(this.current)) return !this.hasLanded || this.time < (this.moves[this.current]?.lands ?? 0) + FINDS_HIS_FEET;
    return this.current === 'strike' || isAtGrips(this.current) || isDashing(this.current) || isEnding(this.current) || this.current === 'enters';
  }

  /** Turns to what is held, unless there is something to see through first. A blow he could shake off he gets over in his own time, if nothing is held, and a landing as well. */
  private doWhatIsHeld(): void {
    const wanted = this.whatIsHeld();
    if (this.isBusy || (this.isOutOnAStep && !this.braced && !this.makesWayFor(wanted)) || wanted === this.current) return;
    if ((this.current !== 'reel' && !isLeaving(this.current)) || wanted !== 'stand') this.enter(wanted);
  }

  /** Whether the steps he is taking let him walk off instead. */
  private makesWayFor(wanted: Grounded): boolean {
    if (this.lungesUntil === null) return false;
    if (this.time >= this.lungesUntil) return wanted === 'walk-forward' || wanted === 'walk-back';
    return wanted === 'walk-forward' && !this.isRunningOutOfRoom;
  }

  /** Does what was asked for a little early, or else `otherwise`. */
  private goOn(otherwise: Grounded): void {
    if (!this.leaveIfAsked()) this.enter(otherwise);
  }

  /** Leaves the floor if that was asked for a little early. Returns whether he does. */
  private leaveIfAsked(): boolean {
    const how = this.early.take();
    if (how) this.leave(how);
    return how !== null;
  }

  /** Leaves the floor. A jump towards the other man goes over him if it can. */
  private leave(how: Leaving): void {
    this.enter(how === 'jump' && this.held.walk === 'forward' && this.beyond !== null ? 'over' : how);
  }

  /** Which way he walks, if he does. */
  get walks(): 'forward' | 'back' | null {
    return this.current === 'walk-forward' ? 'forward' : this.current === 'walk-back' ? 'back' : null;
  }

  /** Whether there is room to go on from the step he is on with another whole one. */
  private get canRepeat(): boolean {
    const { forward, back } = this.moves.walk;
    return (this.move === forward || this.move === back) && this.shareOf(this.move.travel, this.standsAt + this.move.travel) === 1;
  }

  /** Thrown away from the other man, as far as there is room for: even by a fist that was already on its way back. From the floor he is free just before he can be hit again. */
  private reelingBack({ push, create }: Reel, way: Vec3, rise: number, stun?: number): Reeling {
    const thrown = this.other.place < this.standsAt ? push : -push;
    const reeling = this.fallingIn(create(thrown * this.shareOf(thrown, this.standsAt), way, Math.max(0, rise)));
    this.heldAt = reeling.heldAt ?? null;
    if (this.downUntil > 0) return rise < 0 ? fromLower(reeling, this.moves.guard.hips[1], -rise) : reeling;
    this.freeFrom = stun ?? reeling.duration;
    return drawnOut(reeling, this.freeFrom);
  }

  /** Takes in for how long a blow or a throw has him on the floor. */
  private fallingIn(reeling: Reeling): Reeling {
    [this.liesFrom, this.downUntil, this.downAfter] = [reeling.liesFrom, reeling.downUntil, 0];
    this.freeFrom = this.downUntil - GUARDS_FIRST;
    return reeling;
  }

  /** Whether he is in the middle of the footwork of something quick. Only what takes him off the floor breaks that off. */
  private get isOutOnAStep(): boolean {
    return isInPlace(this.current) && this.move.duration < Infinity;
  }

  /** What the held keys ask for, once he stands at `place`. */
  private whatIsHeld(place = this.standsAt): Grounded {
    if (this.braced) return this.held.crouch ? 'shut-low' : 'shut';
    if (this.held.crouch) return 'crouch';
    const { walk } = this.held;
    return walk && this.shareOf(this.moves.walk[walk].travel, place) > LEAST_STEP ? `walk-${walk}` : 'stand';
  }

  private moveFor(legs: AskedLegs): Move {
    switch (legs) {
      case 'stand': return this.standing;
      case 'crouch': return this.crouching;
      case 'shut': return holding(this.moves.shut.standing);
      case 'shut-low': return holding(this.moves.shut.low);
      case 'walk-forward': return this.stepWithin(this.moves.walk.forward);
      case 'walk-back': return this.stepWithin(this.moves.walk.back);
      case 'dash-forward': return this.stepWithin(this.moves.dash.forward);
      case 'dash-back': return this.stepWithin(this.moves.dash.back);
      case 'jump': return this.jumpingAt(this.moves.jump);
      case 'leap': return this.asHeld(this.moves.leap ?? this.moves.jump);
      case 'over': return this.moves.over.create((this.beyond ?? this.standsAt) - this.standsAt);
      case 'won':
      case 'lost':
      case 'drawn': return this.moves.endings[legs];
      case 'enters': return this.moves.entrance;
    }
  }

  /** The last step before he is out of room is a shorter one, and so is a dash. */
  private stepWithin(step: Step): Move {
    const share = this.shareOf(step.travel, this.standsAt);
    return share === 1 ? step : step.shortened(share);
  }

  private asHeld({ create, reach }: Stride): Move {
    return this.goingBy(this.distanceHeld(reach), create);
  }

  /** A jump that would come down a little short of the other man goes on until he is within reach. */
  private jumpingAt({ create, reach }: Stride): Move {
    const distance = this.distanceHeld(reach);
    const short = this.other.headsFor - this.standsAt - distance - LANDS_WITHIN;
    return this.goingBy(distance + (distance > 0 && short > 0 && short < STRETCHES ? short : 0), create);
  }

  /** As far as it takes to have the other man where he can strike him best. If that one is on his way in or out for a blow of his own, he goes by where that ends. */
  private steppingInto({ create, reach, strikesFrom }: Footwork, carriesOn = 0, planted?: Planted): Move {
    const missing = Math.max(0, this.other.headsFor - this.standsAt - strikesFrom);
    return this.goingBy(Math.min(this.distanceHeld(reach) + carriesOn, missing), (distance) => create(distance, planted));
  }

  /** How far the speed of his walk or his dash takes him on into what he throws out of it, in metres. */
  private get carriesOn(): number {
    const goes = this.current === 'dash-forward' ? 'forward' : this.walks;
    if (!goes) return 0;
    const { duration, travel } = this.moves.walk[goes];
    const share = (motionOf((ahead) => this.bearingIn(ahead)).speed.hips[2] * duration) / travel;
    return Math.min(1, Math.max(0, share)) * (goes === 'forward' ? CARRIES_ON.forward : -CARRIES_ON.back);
  }

  /** The other man has just been knocked back, his head furthest of all, so he goes on nearer than he would have to otherwise. */
  private goingAfter(footwork: Footwork): Move {
    const { followsUp, strikesFrom, reach, create } = footwork;
    const missing = this.other.headsFor - this.standsAt - strikesFrom + HEAD_GOES_BACK;
    if (!followsUp) return this.goingBy(Math.min(reach.free, Math.max(0, missing)), create);
    const stays = Math.min(followsUp.metres, Math.max(0, missing - reach.free));
    return followsUp.create(reach.free, stays * this.shareOf(stays, this.standsAt));
  }

  private distanceHeld({ held, free }: Stride['reach']): number {
    return this.held.walk === null ? free : held[this.held.walk];
  }

  private goingBy(distance: number, create: Stride['create']): Move {
    return create(distance * this.shareOf(distance, this.standsAt));
  }

  private enter(legs: AskedLegs): void {
    if (this.walks && isShut(legs)) return this.shutOnTheWay(legs);
    this.play(legs, () => this.moveFor(legs));
    if (isLeaving(legs)) this.onTakeOff(legs);
  }

  /** Out of a walk he shuts his guard where his weight is, and his feet come after it. */
  private shutOnTheWay(legs: 'shut' | 'shut-low'): void {
    const { whereabouts, standsAt } = this;
    const { pose, speed } = motionOf((ahead) => this.bearingIn(ahead));
    this.play(legs, () => stopIn(this.moves.shut[legs === 'shut' ? 'standing' : 'low'], feetIn({ pose: movedForward(pose, standsAt - this.standsAt), speed })), () => whereabouts - standsAt);
  }

  /** Passes into a move, which may depend on where he will be standing by then. */
  private play(legs: Legs, moveFrom: () => Move, shiftFrom = plantedShift, time = 0, easesIn = EASE_IN[legs]): void {
    const from = this.goingOn;
    const planted = shiftFrom(from[0], this.moves.guard);
    const shift = planted * this.shareOf(planted, this.standsAt);
    this.standsAt += shift;
    this.current = legs;
    this.move = moveFrom();
    this.time = time;
    this.momentum.settle();
    this.leapt = 'out';
    this.lungesUntil = null;
    this.settles = null;
    const to = inBothLooks((isCramped) => motionOf((ahead) => this.asBlended(this.steady(this.move.sample(time + ahead, isCramped), ahead))));
    // A blow decides how fast he goes, whatever he was doing.
    const leaving = ({ pose, speed }: Motion, { speed: struck }: Motion): Motion => ({ pose: this.asBlended(movedForward(pose, -shift)), speed: legs === 'reel' ? struck : speed });
    this.passFrom([leaving(from[0], to[0]), leaving(from[1], to[1])], to, easesIn);
  }

  /** What he is in the middle of, as it goes on from now. */
  private get goingOn(): BothLooks<Motion> {
    return inBothLooks((isCramped) => motionOf((ahead) => this.bearingIn(ahead, isCramped)));
  }

  /** Carries that into what he does now. */
  private passFrom(from: BothLooks<Motion>, to: BothLooks<Motion>, takes: number): void {
    this.transitions[0].start(from[0], to[0], takes);
    this.transitions[1].start(from[1], to[1], takes);
  }

  /** Stands him where the move took him, then goes on with whatever is held. */
  private finish(): void {
    const beyond = this.time - this.move.duration;
    const next = this.whatIsHeld(this.standsAt + this.move.travel);
    if (!this.early.has(() => true) && next === this.current && this.canRepeat) {
      this.standsAt += this.move.travel;
      this.time = beyond;
      return;
    }
    this.time = this.move.duration;
    this.goOn(next);
    this.time = beyond;
    for (const transition of this.transitions) transition.advance(beyond);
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

/** This near to the floor a foot has all but come down where it goes, or has yet to leave where it was, in metres. */
const AS_GOOD_AS_DOWN = 0.012;

/** Where each foot stands, or how it is on its way. */
function feetIn({ pose, speed }: Motion): Record<'footL' | 'footR', Vec3 | OnItsWay> {
  const footIn = (foot: 'footL' | 'footR'): Vec3 | OnItsWay => {
    const [x, height, z] = pose[foot];
    return height < AS_GOOD_AS_DOWN ? [x, 0, z] : { at: pose[foot], speed: speed[foot] };
  };
  return { footL: footIn('footL'), footR: footIn('footR') };
}

/** How far his left foot and his right one are ahead of where his guard has them. */
const shiftsOf = ({ footL, footR }: Pose, guard: Pose) => [footL[2] - guard.footL[2], footR[2] - guard.footR[2]] as const;
