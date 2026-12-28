import { Matrix4, Vector3 } from 'three';
import type { Combatant, Effect } from '../fight/exchange';
import type { Force, Height, Limb, Presence, SpecialName, Strike, Target, Weight, Zone } from '../fight/presence';
import type { Hit } from '../fight/referee';
import { nearness, type Capsule } from '../geometry/capsule';
import { clamp, smoothstep, type Vec3 } from '../geometry/sdf';
import type { Fist, HeldAt, Holdable } from './holdable';
import type { BodyPart } from './body/body-part';
import { handsOf, shutGuardOf, targetsOn, type TargetPart } from './body/targets';
import { FACINGS, LEADING_FOOT, TOWARDS, builtFor, opposite, postureAway, postureFacing, type Facing, type Foot } from './facing';
import { goesInWith, hidesHisHead, withHisOtherShoulder } from './other-shoulder';
import { Lungs, drawsOn } from './lungs';
import type { Stance } from './motion/act';
import { AT_REST, Animator, type Doing, type Moment, type Press } from './motion/animator';
import type { Bearings, Dashing } from './motion/legs';
import type { StaysOn } from './motion/lean-in';
import { GETS_GOING } from './motion/pace';
import type { Ending, MoveSet } from './motion/move-set';
import { roomFor, type Blow } from './motion/range';
import type { BreatherMoves } from './motion/breather';
import type { Build, Ground, Spot } from './motion/stroll';
import { STRAIGHT_AT_HIM } from './motion/reel';
import { ankleHeld } from './ankle-held';
import { GRAB, LETTING_GO, gripIn, type GripName, type Throw, type ThrowCourse } from './motion/throw';
import type { Hold, Pose, Posture } from './rig/pose';
import type { Rig } from './rig/rig';
import type { Taken, Touchable } from './touch';
import type { BoneName } from './rig/skeleton';
import type { StrikeWindow } from './motion/strike-window';
import type { SpecialBlow } from './motion/special';
import { across, blowsFacing, courseOf, legOf, limbOf, type Blows } from './striking';
import { sufferedIn, type Suffered } from './suffered';
import { TURN_TAKES, headingAt, postureTurning } from './turning';

/** What is being held down right now, as the side camera sees it. */
export interface Steering {
  walk: Facing | null;
  crouch: boolean;
}

/** What plays once when asked for, as the side camera sees it. */
export type Asked = Press | `dash-${Facing}`;

/** From where to where along the stage something is, and how high up it goes, in metres. */
export interface Bounds {
  left: number;
  right: number;
  top: number;
}

/** A blow he is throwing. */
export interface Thrown {
  /** Tells it from the next. */
  id: number;
  force: Force;
  height: Height;
  with: Limb;
  /** Which of the blows only he has it is, if it is one, and whether the next one he takes in it doesn't stop him. */
  special: SpecialName | null;
  shrugsOff: boolean;
  /** Seconds since he set out to. */
  time: number;
  /** Whether it can still land: from then until it is as far out as it gets. */
  coming: boolean;
  /** Whether it is on its way out. */
  flies: boolean;
  /** Whether it is the last of a string: nothing follows it before he is through with it. */
  endsString: boolean;
  /** Whether it has landed on the other man, or on his guard. */
  landed: boolean;
  /** How far off the other man has to be for it to have room, in metres. */
  needs: number;
}

/** What he strikes with, how far into that he is, in seconds, and when it is on its way out. */
interface Striking extends Pick<Thrown, 'id' | 'force' | 'height' | 'with' | 'special' | 'shrugsOff' | 'time' | 'endsString' | 'landed' | 'needs'> {
  when: StrikeWindow;
  parts: readonly BodyPart[];
  limb: readonly BodyPart[];
}

/** What he is shown doing while the fight stands still. */
export interface Acting {
  pose: Pose;
  /** How far he is through with fighting, from 0 to 1. */
  easily: number;
  /** The ground that his pose goes by. */
  at: Ground;
}

/** What has to be known of a man to have him act: how he stands in the fight, where, how his poses get onto the stage, and what he has for it. */
export interface Actor {
  pose: Pose;
  at: Ground;
  build: Build;
  guard: Pose;
  moves: BreatherMoves;
}

/** How much longer he takes to gather himself, down there with all his weight in it, when a guard stops a heavy blow of his from below, in seconds: time enough for the other man to hit back. */
const OFF_BALANCE = 0.1;

/** How a blow thrown in each stance has to be guarded against, unless it is a heavy from below. */
const HEIGHT_FROM: Record<Stance, Height> = { standing: 'high', low: 'low', airborne: 'flying' };

/** About where a man's lips are, in the bind pose. */
const LIPS: Vec3 = [0, 1.655, 0.128];

/** About where the middle of a man's head is, in the bind pose. */
const MID_HEAD: Vec3 = [0, 1.7, 0.03];
/** How far a blow has thrown his head by the end of the pause it holds them both for, in metres, and how he who struck stays on him. Against a guard either goes `GUARDED` as far. */
const GIVES_WAY: Record<Force, number> = { light: 0.065, medium: 0.09, heavy: 0.135 };
const STAYS_ON: Record<Thrown['with'], Record<Blow, StaysOn>> = {
  fist: { light: { leans: 0.03, kicks: false }, heavy: { leans: 0.04, kicks: false } },
  leg: { light: { leans: 0.05, kicks: true }, heavy: { leans: 0.08, kicks: true } },
  knee: { light: { leans: 0.03, kicks: true }, heavy: { leans: 0.05, kicks: true } },
  // All of him is behind it, and his head goes past the other man's ribs.
  shoulder: { light: { leans: 0.05, kicks: false }, heavy: { leans: 0.12, kicks: false, past: { aside: 0.2, neck: [0.4, -0.4, 0] } } },
};
const GUARDED = 0.5;
/** How much further a throw sends a man who won't get up again. */
const THROWN_FOR_GOOD = 0.4;
/** How much further a fist goes that comes up from down there, in metres: the other man's head snaps back further from it. */
const DRIVES_ON = 0.03;
/** All the way out, his fist in a light or up under a chin, or his shoulder, counts so much further than it is, in metres, which sets in over the last hundredth of a second: whatever looks as if it landed has. As it lands he brings it the rest of the way. */
const NEARLY = { by: 0.05, fromBelow: 0.025, within: 0.012 };
/** What he has struck with gets this far into the other man before anything stops it, in metres. */
const GIVES = 0.015;
/** Between two looks at him it is held back by so much of what it is in too deep, which not all goes the way out, and by no more than so many metres, or he would jerk. */
const HOLDS_BACK = { share: 1, atOnce: { fist: 0.012, leg: 0.025, knee: 0.025, shoulder: 0.012 } };
/** How much further into a heavy that nothing stops he gets meanwhile, in seconds. */
const RUNS_ON: Record<Thrown['with'], number> = { fist: 0.003, leg: 0.005, knee: 0.006, shoulder: 0.01 };

/** A knee comes with all of him going up behind it: for as long as it holds them both, a picture has it go on so far at the most, and take so long for most of that and to be back at where he is, in seconds. */
const DRIVES_THROUGH = { most: 0.16, takes: 0.16 };

/** How long a heavy that nothing stops takes to be up to its pace again after it has held them both, in seconds: it stays on the other man until that one is out of its way. */
const PRESSES_ON = 0.16;

/** His hand still closes on a man who is this much further off than the throw would have him, in metres, and only goes for the cloth of one who is no more than that much further. */
const CATCHES = { within: 0.05, aimsWithin: 0.2 };
/** How long his hand takes to come off a man who shoves him off, in seconds, and how long that one's clothes take to gather in it as it closes, and to come out of it. */
const SHOVED_OFF = 0.06;
/** How long he takes at the least to be seen going in with his other shoulder, or with none again, in seconds. */
const SHOULDERS_TAKE = 0.16;
/** A kick at head height that lands with his knee still bent further than this, in radians, gets the other man with the shin: he was too near for the leg to open. A head is up out of its way, and what is under that is right in front of it. A picture has a knee instead if that is known within so many seconds of setting out, as the leg comes up, and gives up on one within so many. It takes so long to pass from the one to the other. */
const CRAMPED = { atHisHead: 1.45, underIt: 1.1, knownBy: 0.15, givenUpBy: 0.12, takes: 0.09 };
const CLOTH = { gathers: 0.06, comesOut: 0.1 };

/** How long he remembers what was pressed too early, in seconds. */
const REMEMBERS = 0.3;

/** A man as he moves about the stage, without anything there is to see of him: his skeleton, what it does, and what can hit and be hit. */
export class Figure implements Combatant, Holdable, Touchable {
  private animator: Animator;
  private readonly targets: readonly TargetPart[];
  private readonly shutGuard: readonly TargetPart[];
  /** All of him that is hard, hands and all. */
  readonly solid: readonly BodyPart[];
  private lungs = new Lungs();
  private readonly blows = new Map<Facing, Record<Blow, Blows>>();
  private faces: Facing;
  /** Where along the stage he would be if he hadn't gone forward or back, in metres. */
  private stood = 0;
  /** Seconds left until he has turned round to face the way he does. */
  private turnsFor = 0;
  /** Whether the other man is behind him, as when he has jumped over him. */
  private isPast = false;
  /** What was last pressed while he couldn't go for the other man, and how long ago: he does it once he faces him, unless that takes too long. */
  private pressed: { press: Asked; ago: number } | null = null;
  /** The last blow that hurt him, until he has got over it. */
  private hurtBy: Suffered | null = null;
  /** Where his head was as a blow got to him that still holds him, how far it goes until that lets go, in metres, and whether it is his guard that holds it. */
  private givesWay: { from: Vector3; metres: number; onGuard: boolean } | null = null;
  /** Whether what he strikes with has just landed, and has yet to be brought all the way to the other man. */
  private hasYetToReach = false;
  /** What he has last landed with. A blow may be over as it lands. */
  private landedWith: readonly BodyPart[] | null = null;
  /** The last blow that got to him in this round. */
  taken: Taken | null = null;
  /** Whether that holds him still: he hasn't moved on since, even if he shrugged it off. */
  isHeld = false;
  /** The other man, once he has met him, and the throw that one has him in. */
  private other: Holdable | null = null;
  private thrownIn: Throw | null = null;
  /** Seconds since his hold on the other man was broken. */
  private shovedOffFor = Infinity;
  /** The blow in which he has last shrugged one off, by its `id`. */
  private shruggedOffIn: number | null = null;
  moment = 0;
  /** What he is shown doing instead of what he does in the fight, if anything. */
  private acting: Acting | null = null;
  /** The smoke he has in him as he does that, which is none of what he has in the fight. */
  private actsWith = new Lungs();
  /** What `moment` of the other man his skeleton was put there for, if his hand is on him. */
  private posedFor = 0;
  /** Whether his skeleton is as he is now. It is only put there for whoever looks. */
  private posed = false;
  /** Where along the stage he is, once somebody has asked, for as long as he hasn't moved. */
  private isAt: number | null = null;
  /** How many seconds from now he is looked at. */
  private foresees = 0;
  /** Whether his skeleton is as a picture has him, and how far that has him going in with his other shoulder, from 0 to 1. */
  private isDrawn = false;
  private overHisOther = 0;
  /** How far a picture has him further on in a blow than he is, in seconds: his knee doesn't hang still where it lands. */
  private drivenOn = 0;
  /** Whether a picture has his kick as a knee, as he has no room for the leg to open, and how far it has got with that, from 0 to 1. */
  private isCramped = false;
  private cramped = 0;
  /** How he is posed, for as long. */
  private isPosed: Pose | null = null;

  constructor(private readonly skeleton: Rig, private readonly moves: MoveSet, private readonly body: readonly BodyPart[]) {
    this.animator = new Animator(moves);
    this.targets = targetsOn(body);
    this.shutGuard = shutGuardOf(body);
    this.solid = [...body, ...handsOf()];
    this.faces = 'right';
    this.startOver();
  }

  /** As he was made, with nothing left of all he has done since: two who start over do the same from then on when the same is asked of them. */
  startOver(): void {
    [this.animator, this.lungs] = [new Animator(this.moves), new Lungs()];
    [this.hurtBy, this.givesWay, this.hasYetToReach, this.other, this.thrownIn, this.shruggedOffIn, this.acting] = [null, null, false, null, null, null, null];
    [this.landedWith, this.taken, this.foresees, this.overHisOther, this.drivenOn, this.isCramped, this.cramped] = [null, null, 0, 0, 0, false, 0];
    this.backInTheFight();
    this.takePlace(0, LEADING_FOOT.right === this.skeleton.guards ? 'right' : 'left');
  }

  /** Works out his blows ahead of time, or the first of them would take as long as a few frames. Between any two steps of it something else can be done. */
  async learnBlows(pause: () => Promise<void>): Promise<void> {
    for (const facing of FACINGS) {
      const learning = blowsFacing(facing, this.skeleton, this.moves, this.body);
      let step = learning.next();
      for (; !step.done; step = learning.next()) await pause();
      this.blows.set(facing, step.value);
    }
    this.posed = false;
  }

  /** What he strikes with as he faces now, worked out on the spot if nobody has yet. */
  private get blowsNow(): Record<Blow, Blows> {
    const known = this.blows.get(this.faces);
    if (known) return known;
    const learning = blowsFacing(this.faces, this.skeleton, this.moves, this.body);
    let step = learning.next();
    while (!step.done) step = learning.next();
    this.blows.set(this.faces, step.value);
    this.posed = false;
    return step.value;
  }

  /** Which way the other man is. */
  get towards(): number {
    return TOWARDS[this.faces];
  }

  /** Whether he kicks as well as punches. */
  get kicks(): boolean {
    return Object.values(this.moves.strikesWith).includes('leg');
  }

  /** His skeleton, as he is posed. */
  get rig(): Rig {
    if (!this.posed || (this.holds > 0 && this.posedFor !== this.other?.moment)) {
      this.posed = true;
      this.posedFor = this.other?.moment ?? 0;
      this.skeleton.apply(this.posture());
    }
    return this.skeleton;
  }

  /** Has his skeleton as a picture shows him, until he is `backInTheFight`. */
  forThePicture(): void {
    this.isDrawn = true;
    [this.posed, this.isPosed] = [false, null];
  }

  /** What a picture made of him is gone: his skeleton is as he is in the fight. */
  backInTheFight(): void {
    this.isDrawn = false;
    [this.posed, this.isPosed] = [false, null];
  }

  /** Whether his body is the other man's to move, or his own to show something with: at grips, or acting. */
  get isGivenOver(): boolean {
    return this.acting !== null || this.animator.isGivenOver;
  }

  /** What he is seen to strike with, in the bind pose, or has last landed with. */
  get strikesWith(): readonly BodyPart[] | null {
    if (!this.striking) return this.landedWith;
    const { guards } = this.skeleton;
    if (this.isCramped && this.kicksHigh) return limbOf('knee', this.body, this.faces, guards).parts;
    return this.striking.with === 'shoulder' && hidesHisHead(this.faces, guards) ? limbOf('shoulder', this.body, this.faces, across(guards)).parts : this.striking.parts;
  }

  /** How far he is seen going in with his other shoulder so many seconds from now: as far as his weight is behind the one he goes in with. */
  private overHisOtherIn(seconds: number): number {
    const goesIn = this.animator.special?.strikesWith === 'shoulder' && hidesHisHead(this.faces, this.skeleton.guards);
    const furthest = seconds / SHOULDERS_TAKE;
    return this.overHisOther + clamp((goesIn ? goesInWith(this.pose) : 0) - this.overHisOther, -furthest, furthest);
  }

  /** Has a picture show a kick of his at head height as a knee if the leg has no room to open where it lands. */
  makesDoWithHisKnee(lands: { hit: Hit; left: number } | null, seconds: number): void {
    const { thrown } = this;
    if (thrown && !thrown.landed && thrown.time <= (this.isCramped ? CRAMPED.givenUpBy : CRAMPED.knownBy)) this.isCramped = this.kicksHigh && lands !== null && this.hasNoRoom(lands);
    this.cramped = this.crampedIn(seconds);
  }

  private hasNoRoom({ hit: { zone }, left }: { hit: Hit; left: number }): boolean {
    return this.foreseen(left, () => this.kneeBend) > (zone === 'head' ? CRAMPED.atHisHead : CRAMPED.underIt);
  }

  private crampedIn(seconds: number): number {
    const goes = seconds / CRAMPED.takes;
    return clamp(this.isCramped ? 1 : 0, this.cramped - goes, this.cramped + goes);
  }

  /** Whether he is on a kick at head height with both feet to stand on. */
  private get kicksHigh(): boolean {
    const { hands, stance } = this.animator.underway;
    return hands === 'heavy' && stance === 'standing' && this.moves.strikesWith.heavy === 'leg';
  }

  /** How far the leg he kicks with is bent, in radians. */
  private get kneeBend(): number {
    const side = across(LEADING_FOOT[this.faces]);
    const [hip, knee, ankle] = ([`thigh${side}`, `shin${side}`, `foot${side}`] as const).map((bone) => new Vector3().setFromMatrixPosition(this.rig.placement(bone)));
    return knee!.clone().sub(hip!).angleTo(ankle!.sub(knee!));
  }

  /** Where he can be hit in that place, in the bind pose. */
  partsIn(zone: Zone): readonly BodyPart[] {
    return this.targets.filter((target) => target.zone === zone).map(({ part }) => part);
  }

  /** The arms he shuts in front of him, in the bind pose, or nothing if they are open. */
  get shutArms(): readonly BodyPart[] {
    return this.isGuarding ? this.shutGuard.map(({ part }) => part) : [];
  }

  /** Has him looked at as he will be so many seconds from now, if he goes on with what he is doing and nothing gets in his way. */
  foreseen<Seen>(ahead: number, look: () => Seen): Seen {
    this.looksAhead(ahead);
    const seen = look();
    this.looksAhead(0);
    return seen;
  }

  private looksAhead(seconds: number): void {
    this.foresees = seconds;
    this.posed = false;
    this.isPosed = null;
  }

  /** Where the space he moves about in is on the stage, and which way it is turned. As he turns round, it turns about him. */
  get ground(): Ground {
    if (this.acting) return this.groundUnder(this.acting.at);
    const heading = headingAt(this.faces, this.turned);
    const from = this.ahead * this.skeleton.stature;
    const middle = this.stood + TOWARDS[this.faces] * from;
    return { along: middle - Math.sin(heading) * from, near: this.turnsFor > 0 ? -Math.cos(heading) * from : 0, up: 0, heading };
  }

  /** Where he is seen to be: where he is in the fight, unless he is shown somewhere else. */
  get shownAt(): Pick<Spot, 'along' | 'near'> {
    return this.acting?.at ?? { along: this.place, near: 0 };
  }

  /** The same for a spot that his poses go by there. */
  private groundUnder({ along, near, up, heading }: Ground): Ground {
    const from = this.ahead * this.skeleton.stature;
    return { along: along - Math.sin(heading) * from, near: near - Math.cos(heading) * from, up, heading };
  }

  /** How he stands in the fight, for whoever has him act from there. */
  get asActor(): Actor {
    return {
      pose: this.animator.pose(), at: { along: this.stood + TOWARDS[this.faces] * this.ahead * this.skeleton.stature, near: 0, up: 0, heading: headingAt(this.faces, 1) }, build: builtFor(this.faces, this.skeleton),
      guard: this.moves.guard, moves: this.moves.breather,
    };
  }

  /** Shows him doing that from now on, or what he does in the fight again. The fight knows nothing of it: nothing about him there changes. */
  act(acting: Acting | null): void {
    if (!this.acting) this.actsWith = new Lungs();
    this.acting = acting;
    this.hasMoved();
    if (acting) this.actsWith.follow(acting.pose);
  }

  get doing(): Doing {
    return this.animator.doing;
  }

  get facing(): Facing {
    return this.faces;
  }

  /** Where along the stage he is, in metres. */
  get place(): number {
    this.isAt ??= this.stood + TOWARDS[this.faces] * this.animator.whereabouts * this.skeleton.stature;
    return this.isAt;
  }

  /** Where along the stage he would stand if he stopped where his feet are now, in metres. */
  get stands(): number {
    return this.stood + TOWARDS[this.faces] * this.animator.settlesAt * this.skeleton.stature;
  }

  /** Where along the stage the steps he is taking into a blow will leave him, in metres, or where he is if he is taking none. */
  get headsFor(): number {
    return this.stood + TOWARDS[this.faces] * this.animator.headsFor * this.skeleton.stature;
  }

  /** Where along the stage the step he takes towards the other man will leave him, in metres, or where he is if he takes none. */
  get stepsTo(): number {
    return this.stood + TOWARDS[this.faces] * this.animator.stepsTo * this.skeleton.stature;
  }

  /** Where along the stage the end of him is that is furthest from the other man, in metres: his feet's place, or his head's once he is taken off them. */
  get farEnd(): number {
    if (!this.animator.isDown) return this.place;
    const { z } = new Vector3().setFromMatrixPosition(this.rig.placement('head'));
    return this.stood + TOWARDS[this.faces] * (this.ahead + z) * this.rig.stature;
  }

  /** How far from him the other man goes as he swings him round and round, in metres: 0 when he doesn't. */
  get swings(): number {
    const { swings } = this.moves.throws;
    const time = this.doing.legs === 'throw' ? this.animator.atGripsFor! : null;
    return swings && time !== null && time >= swings.from && time < swings.until ? swings.reaches : 0;
  }

  /** What of the picture he takes up as the side camera sees him, all of him, in metres. */
  get bounds(): Bounds {
    const shapes = this.body.map(this.placing());
    const ends = (axis: 0 | 1) => shapes.flatMap(({ from, to, fromRadius, toRadius }) => [[from[axis], fromRadius], [to[axis], toRadius]] as const);
    return {
      left: Math.min(...ends(0).map(([at, radius]) => at - radius)),
      right: Math.max(...ends(0).map(([at, radius]) => at + radius)),
      top: Math.max(...ends(1).map(([at, radius]) => at + radius)),
    };
  }

  /** How far he is above where he stands in his guard, in metres; negative when he is down. */
  get rise(): number {
    return this.animator.rise * this.skeleton.stature;
  }

  /** How far forward his rig has to be put from where he was, before he is scaled to his stature, in metres. */
  get ahead(): number {
    return this.animator.place;
  }

  get pose(): Pose {
    this.isPosed ??= this.acting?.pose ?? this.animator.pose(this.foresees + (this.isDrawn && this.isKneeing ? this.drivenOn : 0), this.isDrawn ? this.crampedIn(this.foresees) : 0);
    return this.isPosed;
  }

  private get isKneeing(): boolean {
    return this.animator.special?.strikesWith === 'knee';
  }

  /** Whether he would do something else at once if it were asked of him. In the middle of a blow, a jump or his trick he wouldn't. */
  get isFree(): boolean {
    return this.turnsFor === 0 && this.animator.isFree;
  }

  /** Whether he could guard against a blow that lands now. He can while he turns round. */
  get canGuard(): boolean {
    return this.animator.canGuard;
  }

  /** The blow that hurts him now, if any: one he hasn't got over yet, or never will this round. */
  get suffers(): Suffered | null {
    return this.animator.doing.legs === 'reel' ? this.hurtBy : null;
  }

  /** Whether a blow keeps him from doing anything. */
  get isReeling(): boolean {
    return this.animator.doing.legs === 'reel' && !this.animator.isFree;
  }

  get isAloft(): boolean {
    return this.animator.isAloft;
  }

  /** Where along the stage he will come down, in metres, while he is in the air over the other man. */
  get landsAt(): number | null {
    const { landsAt } = this.animator;
    return landsAt === null ? null : this.stood + TOWARDS[this.faces] * landsAt * this.skeleton.stature;
  }

  /** How far up the jump or leap he is in takes him, in metres, from when he sets off until he lands: 0 on the floor. */
  get risesTo(): number {
    return this.animator.risesTo * this.skeleton.stature;
  }

  /** Whether a blow has taken him off his feet and he isn't back on them. */
  get isDown(): boolean {
    return this.animator.isDown;
  }

  get isStriking(): boolean {
    return this.striking !== null;
  }

  /** The blow he is in the middle of, if any. */
  get thrown(): Thrown | null {
    if (!this.striking) return null;
    const { id, force, height, with: what, special, shrugsOff, time, endsString, landed, needs, when: { from, until } } = this.striking;
    return { id, force, height, with: what, special, shrugsOff, time, endsString, landed, needs, coming: time <= until, flies: time >= from && time <= until };
  }

  /** Whether what he strikes with hurts so many seconds from now. */
  hurtsIn(seconds: number): boolean {
    if (!this.striking) return false;
    const { time, when: { from, until } } = this.striking;
    return time + seconds >= from && time + seconds <= until;
  }

  /** Whether he goes for a hold and his hand could still close on one. */
  get isReaching(): boolean {
    return this.doing.legs === 'grab' && this.animator.atGripsFor! <= GRAB.until;
  }

  /** Whether it closes on the other man now. */
  get reachesHim(): boolean {
    return this.isReaching && this.animator.atGripsFor! >= GRAB.from && this.missesBy <= CATCHES.within;
  }

  /** How much further off the other man is than a throw would have him, once he is as near as he gets, in metres. It goes by his feet: his weight may well be further back, as when he ducks. */
  private get missesBy(): number {
    return this.other ? Math.abs(this.other.stands - this.headsFor) - this.moves.throws.apart : Infinity;
  }

  /** How far his free hand is on its way to the other man, from 0 to 1. */
  private get holds(): number {
    return this.grip?.share ?? 0;
  }

  /** What of the other man his free hand has hold of or is on its way to, and how far it is there, from 0 to 1. */
  private get grip(): { by: GripName; share: number } | null {
    if (this.doing.legs === 'throw') return gripIn(this.moves.throws, this.animator.atGripsFor!);
    const share = this.other ? this.reachesForCloth : 0;
    return share > 0 ? { by: 'chest', share } : null;
  }

  private get reachesForCloth(): number {
    const time = this.animator.atGripsFor;
    switch (this.doing.legs) {
      case 'grab': return smoothstep(0, GRAB.from, time!) * (1 - smoothstep(GRAB.until, GRAB.until + LETTING_GO, time!)) * (1 - smoothstep(CATCHES.within, CATCHES.aimsWithin, this.missesBy));
      default: return 1 - smoothstep(0, SHOVED_OFF, this.shovedOffFor);
    }
  }

  get fist(): Fist | null {
    const isThrowing = this.doing.legs === 'throw';
    if (!isThrowing && this.shovedOffFor > CLOTH.comesOut) return null;
    const time = this.animator.atGripsFor ?? 0;
    const letsGo = this.moves.throws.grips[0]!.until;
    const share = isThrowing ? smoothstep(0, CLOTH.gathers, time) * (1 - smoothstep(letsGo, letsGo + CLOTH.comesOut, time)) : 1 - smoothstep(0, CLOTH.comesOut, this.shovedOffFor);
    return share > 0 ? { at: this.rig.fist.applyMatrix4(this.toStage), share } : null;
  }

  /** The other man's hand on his clothes, if it is there. */
  get heldBy(): Fist | null {
    return this.other?.fist ?? null;
  }

  heldAt(by: GripName): HeldAt {
    if (by === 'ankle') return ankleHeld(this.skeleton.guards, (bone) => this.rig.carriedBy(bone).premultiply(this.toStage));
    const { at, out } = this.moves.heldAt;
    const chest = this.rig.carriedBy('chest').premultiply(this.toStage);
    return { at: new Vector3(...at).applyMatrix4(chest), out: new Vector3(...out).transformDirection(chest), up: new Vector3(0, 1, 0).transformDirection(chest) };
  }

  get weight(): Weight {
    return this.moves.weight;
  }

  private heightOf(hands: 'light' | 'heavy', stance: Stance): Height {
    return hands === 'heavy' && stance === 'low' ? this.moves.heavyFromBelow : HEIGHT_FROM[stance];
  }

  /** What he strikes with now: his fist or his kick, or in a leap the foot in front. */
  private get striking(): Striking | null {
    const { hands, stance, time, id, turn, charged, endsString, hasLanded } = this.animator.underway;
    if (hands === 'light' || hands === 'heavy') {
      const blows = this.blowsNow[hands];
      return { id, force: hands, height: this.heightOf(hands, stance), with: this.moves.strikesWith[hands], special: null, shrugsOff: false, time, endsString, landed: hasLanded, needs: roomFor(hands, stance), when: courseOf(blows, { turn, stance, charged }), parts: blows.parts, limb: blows.limb };
    }
    const [{ leap }, { leaping, special }] = [this.moves, this.animator];
    if (special) {
      const { name, height, strikesWith, strikes, shrugsOff, act: { footwork } } = special;
      const shrugs = !!shrugsOff && time >= shrugsOff.from && time < shrugsOff.until && !hasLanded && this.shruggedOffIn !== id;
      return { id, force: 'heavy', height, with: strikesWith, special: name, shrugsOff: shrugs, time, endsString: false, landed: hasLanded, needs: footwork!.standing!.strikesFrom, when: strikes, ...limbOf(strikesWith, this.body, this.faces, this.skeleton.guards) };
    }
    if (!leap || leaping === null) return null;
    const leg = legOf(this.body, LEADING_FOOT[this.faces]);
    return { id, force: 'medium', height: 'flying', with: 'leg', special: null, shrugsOff: false, time: leaping, endsString: false, landed: false, needs: 0, when: leap.strikes, parts: leg, limb: leg };
  }

  /** How high each of his feet is off the floor, in metres. */
  get feet(): Record<Foot, number> {
    const { footL, footR } = this.pose;
    return { front: footL[1] * this.skeleton.stature, back: footR[1] * this.skeleton.stature };
  }

  /** How hard he draws on what he smokes, from 0 to 1. */
  get drawsIn(): number {
    return drawsOn(this.pose);
  }

  /** How hard he blows out smoke, from 0 to 1. */
  get breathesOut(): number {
    return Math.min(1, this.smokes);
  }

  /** How much smoke comes out with it: 1 as he blows as hard as he can, and more if it is thicker than usual. */
  get smokes(): number {
    return (this.acting ? this.actsWith : this.lungs).blows;
  }

  /** Where on the stage his lips are, or his free hand, or the floor below his hips or one of his feet. */
  whereIs(part: Foot | 'hips' | 'lips' | 'free-hand'): Vec3 {
    if (part === 'free-hand') return this.rig.fist.applyMatrix4(this.toStage).toArray();
    if (part === 'lips') return new Vector3(...LIPS).applyMatrix4(this.rig.carriedBy('head')).applyMatrix4(this.toStage).toArray();
    const lead = LEADING_FOOT[this.faces];
    const bone = part === 'hips' ? 'hips' : (`toes${part === 'front' ? lead : lead === 'L' ? 'R' : 'L'}` as const);
    const { x, z } = new Vector3().setFromMatrixPosition(this.rig.placement(bone)).applyMatrix4(this.toStage);
    return [x, 0, z];
  }

  /** Where he can be hit and what he strikes with, as he is posed. */
  get presence(): Presence {
    const placed = this.placing();
    const targets = [...this.targets, ...(this.isGuarding ? this.shutGuard : [])].map(({ zone, part, isGuard }) => ({ zone, isGuard, shape: placed(part) }));
    return { targets, canBeHit: !this.animator.isDown, slips: this.slips, strike: this.strikeAs(placed) };
  }

  /** Whether he has his arms shut in front of him. */
  private get isGuarding(): boolean {
    return this.animator.isShut || !!this.givesWay?.onGuard;
  }

  private get slips(): Height | null {
    const { special, underway: { time } } = this.animator;
    return special?.slips && time >= special.slips.from && time < special.slips.until ? special.slips.height : null;
  }

  /** Where he can be hit as he stands ready in the middle of the stage, and as he crouches there. He is left like that. */
  outlines(facing: Facing): readonly (readonly Capsule[])[] {
    this.takePlace(0, facing);
    return (['stand', 'crouch'] as const).map((legs) => {
      this.seek({ ...AT_REST, legs });
      return this.presence.targets.map(({ shape }) => shape);
    });
  }

  /** Stands him somewhere along the stage, ready or as easy as he stood. */
  takePlace(place: number, facing: Facing): void {
    [this.stood, this.faces, this.turnsFor, this.isPast, this.pressed, this.shovedOffFor] = [place, facing, 0, false, null, Infinity];
    this.seek(AT_REST);
  }

  /** Says who the other man is. */
  meets(other: Holdable): void {
    this.other = other;
  }

  /** Throws the other man, whom he has got hold of. What he has no room for behind him the other man has to go, further still if it `beatsHim`. Returns the course of that. */
  throwDown({ behind, behindHim, beatsHim }: { behind: number; behindHim: number; beatsHim: boolean }): ThrowCourse {
    const { throws } = this.moves;
    const { stature } = this.skeleton;
    const other = this.other!;
    const standsAt = other.stands - TOWARDS[this.faces] * throws.apart;
    const back = clamp((behind + TOWARDS[this.faces] * (standsAt - this.place)) / stature, 0, throws.stepsBack);
    const goes = throws.comesNearer - (beatsHim ? THROWN_FOR_GOOD : 0) - (throws.stepsBack - back);
    other.goDown(throws, Math.max(-behindHim, goes));
    this.animator.throwDown((TOWARDS[this.faces] * (standsAt - this.stood)) / stature, back);
    this.hasMoved();
    return throws;
  }

  goDown(by: Throw, nearer: number): void {
    [this.thrownIn, this.givesWay, this.isHeld, this.hurtBy] = [by, null, false, null];
    this.animator.goDown(by, nearer);
    this.hasMoved();
  }

  /** His back has just hit the floor in a throw. He gets up again, unless it has beaten him. */
  hitTheFloor(beaten: boolean): void {
    this.hurtBy = { zone: 'chest', force: 'heavy', way: STRAIGHT_AT_HIM, ago: 0, isOut: beaten };
    if (beaten) this.animator.stayDown(this.thrownIn!);
  }

  /** Breaks the other man's hold on him, and goes so many metres back. */
  shoveOff(metres: number): void {
    this.animator.shoveOff(metres / this.skeleton.stature);
    this.hasMoved();
  }

  /** The other man breaks his hold, which sends him so many metres back. */
  beShovedOff(metres: number): void {
    this.animator.beShovedOff(metres / this.skeleton.stature);
    this.shovedOffFor = 0;
    this.hasMoved();
  }

  /** Starts a move that plays once, or remembers it for a moment when it comes a little too early. */
  press(asked: Asked): void {
    const press = this.pressFor(asked);
    if (this.facesHim) this.animator.press(press);
    else this.pressed = { press: asked, ago: 0 };
  }

  /** The side camera's left and right are forward and back to him. */
  private pressFor(asked: Asked): Press | Dashing {
    if (asked !== 'dash-left' && asked !== 'dash-right') return asked;
    return asked === `dash-${this.faces}` ? 'dash-forward' : 'dash-back';
  }

  /** Turns round to face the other way. */
  turnRound(): void {
    this.animator.settle();
    // As far forward as he had gone one way he now counts as having gone the other.
    this.stood += 2 * TOWARDS[this.faces] * this.ahead * this.skeleton.stature;
    this.faces = opposite(this.faces);
    this.turnsFor = TURN_TAKES;
    this.isPast = false;
    this.hasMoved();
  }

  /** Has him shut his guard, or open it again. */
  brace(braced: boolean): void {
    this.animator.brace(braced);
  }

  /** Steps back so many metres to make room, if his legs are free to. */
  giveGround(metres: number): void {
    this.animator.giveGround(metres / this.skeleton.stature);
  }

  /** Has the other man move him so many metres back for a blow that needs the room, whatever he is doing. */
  makeRoom(metres: number): void {
    this.animator.makeRoom(metres / this.skeleton.stature);
  }

  /** Stays where he is after all. */
  holdGround(): void {
    this.animator.holdGround();
    this.hasMoved();
  }

  charge(charged: boolean): void {
    this.animator.charge(charged);
  }

  /** Says how weary he is, from 0 to 1. */
  tire(weariness: number): void {
    this.animator.tire(weariness);
  }

  /** Has him stand about with his hands down while nobody fights, or get back into his guard. He goes on standing like that wherever he is put. */
  standEasy(easy: boolean): void {
    this.animator.standEasy(easy);
  }

  /** Does what he does once a round is won or lost, and stays in that. */
  end(how: Ending): void {
    this.animator.end(how);
  }

  /** Shows himself before a match, from however he stands about to his guard. */
  enter(): void {
    this.animator.showIn();
    this.hasMoved();
  }

  dropTrick(): void {
    this.pressed = null;
    this.animator.dropTrick();
    this.hasMoved();
  }

  /** Says what is held: he walks or stays down for as long as it is. */
  steer({ walk, crouch }: Steering): void {
    // Until he has turned round he stays where he is.
    this.animator.steer({ walk: this.turnsFor > 0 ? null : walk && (walk === this.faces ? 'forward' : 'back'), crouch });
  }

  /** Says between which two places along the stage he has to stay, where the other man is, if there is one, and where a jump over that one would land him, if he may take it. */
  keepWithin(least: number, most: number, other?: Bearings, beyond?: number): void {
    const forward = (place: number) => ((place - this.stood) * TOWARDS[this.faces]) / this.skeleton.stature;
    const [a, b] = [forward(least), forward(most)];
    this.isPast = other !== undefined && forward(other.place) < this.animator.whereabouts;
    this.animator.keepWithin([Math.min(a, b), Math.max(a, b)], other && { place: forward(other.place), headsFor: forward(other.headsFor) }, beyond === undefined ? null : forward(beyond));
  }

  /** Puts him at an exact moment, where he was put. */
  seek(moment: Moment): void {
    this.animator.seek(moment);
    [this.givesWay, this.taken, this.isHeld, this.overHisOther, this.drivenOn, this.isCramped, this.cramped] = [null, null, false, 0, 0, false, 0];
    this.lungs.clear();
    this.hurtBy = moment.reel ? sufferedIn(moment.reel) : null;
    this.hasMoved();
  }

  advance(seconds: number): void {
    // The fight goes on from how he is in it, even if nobody has had the time yet to stop showing him elsewhere.
    this.acting = null;
    [this.givesWay, this.isHeld] = [null, false];
    this.animator.advance(seconds);
    this.hurtBy &&= { ...this.hurtBy, ago: this.hurtBy.ago + seconds };
    this.turnsFor = Math.max(0, this.turnsFor - seconds);
    this.shovedOffFor += seconds;
    this.doWhatWasPressed(seconds);
    this.hasMoved();
    this.overHisOther = this.overHisOtherIn(seconds);
    this.drivenOn *= Math.exp(-seconds / DRIVES_THROUGH.takes);
    this.lungs.follow(this.pose);
  }

  /** Whether the other man is in front of him, and he isn't on his way over him or still turning round. */
  private get facesHim(): boolean {
    return this.turnsFor === 0 && !this.isPast && this.animator.landsAt === null;
  }

  private doWhatWasPressed(seconds: number): void {
    if (!this.pressed) return;
    const { press, ago } = this.pressed;
    if (this.facesHim) this.animator.press(this.pressFor(press));
    // It doesn't get any older while he turns.
    this.pressed = this.facesHim || ago > REMEMBERS ? null : { press, ago: this.turnsFor > 0 ? ago : ago + seconds };
  }

  takeBack(seconds: number): void {
    this.animator.takeBack(seconds);
    this.hurtBy &&= { ...this.hurtBy, ago: this.hurtBy.ago - seconds };
    this.hasMoved();
  }

  /** A blow snaps back off the other man, except a heavy one that goes on through where he was: one from down there on its way up, whatever it meets, and one thrown on his feet or in the air that nothing has stopped. */
  land(effect: Effect): void {
    const { kind } = effect;
    this.landedWith = this.strikesWith;
    const { hands, time, ...way } = this.animator.underway;
    const { special } = this.animator;
    if (special) this.landSpecial(special, time, effect);
    else if (hands !== 'light' && hands !== 'heavy') this.animator.cutLeapShort(kind === 'guards');
    else {
      const { backFrom, recovers } = courseOf(this.blowsNow[hands], way);
      const rises = this.heightOf(hands, way.stance) === 'rising';
      const snapsBack = !rises && (hands === 'light' || way.stance === 'low' || kind === 'guards');
      const limb = this.moves.strikesWith[hands];
      const { leans, kicks } = STAYS_ON[limb][hands];
      const back = { from: snapsBack ? backFrom(time) : time, runsOn: snapsBack ? 0 : RUNS_ON[limb], takes: recovers + (hands === 'heavy' && way.stance === 'low' && kind === 'guards' ? OFF_BALANCE : 0), getsGoing: snapsBack ? GETS_GOING : PRESSES_ON };
      this.animator.hasLanded(kind !== 'guards', back, { leans: (rises ? leans + DRIVES_ON : leans) * (kind === 'guards' ? GUARDED : 1), kicks });
      this.hasYetToReach = true;
    }
    this.hasMoved();
  }

  /** He goes on through where the other man was with all of him, unless a guard stops him: then what is left of it takes him as long as that says. */
  private landSpecial({ strikesWith, act: { standing: { duration, lands } } }: SpecialBlow, time: number, effect: Effect): void {
    const isGuarded = effect.kind === 'guards';
    const takes = isGuarded && effect.behind !== undefined ? effect.stun + effect.behind : duration - lands!;
    const { past, ...stays } = STAYS_ON[strikesWith].heavy;
    this.animator.hasLanded(!isGuarded, { from: time, runsOn: isGuarded ? 0 : RUNS_ON[strikesWith], takes, getsGoing: isGuarded ? GETS_GOING : PRESSES_ON }, isGuarded ? { ...stays, leans: stays.leans * GUARDED } : { ...stays, past });
    this.hasYetToReach = true;
  }

  /** What he has struck with gets to the other man, and goes no further into him than cloth and flesh give: his knee bends for the rest, or he takes his weight back. */
  stopAt(other: Pick<Combatant, 'presence'>): void {
    if (!this.striking?.landed) return;
    const { limb, with: what } = this.striking;
    const { targets } = other.presence;
    const parts = limb.map(this.placing());
    const nearestOf = (some: readonly Target[]) => Math.min(...parts.flatMap((part) => some.map(({ shape }) => nearness(part, shape).apart)));
    if (this.hasYetToReach) this.animator.leanFurther(clamp(nearestOf(targets), 0, NEARLY.by) / this.skeleton.stature);
    this.hasYetToReach = false;
    const tooDeep = -nearestOf(targets.filter(({ isGuard }) => !isGuard)) - GIVES;
    if (tooDeep <= 0) return;
    this.animator.holdBack(Math.min(HOLDS_BACK.atOnce[what], tooDeep * HOLDS_BACK.share) / this.skeleton.stature);
    this.hasMoved();
  }

  /** While a blow holds him he gives way to it, until his head has gone so far, and he who struck leans on into it. */
  hold(seconds: number): void {
    if (this.givesWay) {
      const { from, metres } = this.givesWay;
      // All of a blow is in how he starts: the further he has gone, the slower he goes on.
      this.animator.give(seconds * (this.animator.leftToFold ?? Math.max(0, 1 - this.headAt.distanceTo(from) / metres)));
    } else {
      this.animator.lean(seconds);
      if (this.isKneeing) this.drivenOn += (DRIVES_THROUGH.most - this.drivenOn) * (1 - Math.exp(-seconds / DRIVES_THROUGH.takes));
    }
    this.hasMoved();
  }

  /** Where on the stage the middle of his head is. */
  private get headAt(): Vector3 {
    return new Vector3(...MID_HEAD).applyMatrix4(this.rig.carriedBy('head')).applyMatrix4(this.toStage);
  }

  take(hit: Hit, effect: Effect): void {
    const { zone, force, height, way } = hit;
    const onGuard = effect.kind === 'guards';
    [this.taken, this.isHeld] = [{ hit, onGuard }, true];
    if (effect.kind === 'shrugs') return this.shrugOff(force, way);
    this.givesWay = { from: this.headAt, metres: GIVES_WAY[force] * (onGuard ? GUARDED : 1), onGuard };
    const blow = { zone, force, height, way: this.asHisPosesSee(way) };
    const back = 'sends' in effect ? effect.sends : 'back' in effect ? effect.back : undefined;
    if (effect.kind === 'beaten') this.animator.widenRoom((effect.beyond ?? 0) / this.skeleton.stature);
    this.animator.take(blow, effect, back && back / this.skeleton.stature);
    this.hurtBy = onGuard ? null : { zone, force, way: this.asHeFeels(way), ago: 0, isOut: effect.kind === 'beaten' };
    this.hasMoved();
  }

  /** He keeps coming. */
  private shrugOff(force: Force, way: Vec3): void {
    this.shruggedOffIn = this.animator.underway.id;
    this.animator.shrugOff({ force, way: this.asHisPosesSee(way) });
    this.hasMoved();
  }

  /** What anybody saw of him before no longer holds. */
  private hasMoved(): void {
    this.moment++;
    this.posed = false;
    this.isAt = null;
    this.isPosed = null;
  }

  private posture(): Posture {
    const posture = this.postureInTheFight();
    const share = this.isDrawn ? this.overHisOtherIn(this.foresees) : 0;
    if (share === 0) return posture;
    const pose = withHisOtherShoulder(posture.pose, share);
    return { pose, arms: pose };
  }

  /** He stands as his poses have him for the way he faces, or is still on his way round to that. */
  private postureInTheFight(): Posture {
    const { guards } = this.skeleton;
    if (this.acting) return postureAway(this.faces, guards, this.pose, this.moves.guard, this.acting.easily);
    if (this.holds > 0) return { ...postureFacing(this.faces, guards, this.pose, this.moves.guard), holds: this.holding(this.grip!) };
    if (this.turned < 1) return postureTurning(this.faces, guards, this.pose, this.moves.guard, this.turned, this.animator.hasEnded);
    return postureFacing(this.faces, guards, this.pose, this.moves.guard, this.animator.hasEnded);
  }

  /** What his free hand is on or on its way to, as his poses see it: the rig mirrors them for a man who guards with his right. */
  private holding({ by, share }: { by: GripName; share: number }): Hold {
    const { at, out, up } = this.other!.heldAt(by);
    const toHim = this.toStage.invert();
    const mirrored = this.skeleton.guards === 'R' ? -1 : 1;
    const asSeen = ({ x, y, z }: Vector3): Vec3 => [mirrored * x, y, z];
    return { at: asSeen(at.applyMatrix4(toHim)), out: asSeen(out.transformDirection(toHim)), up: asSeen(up.transformDirection(toHim)), share };
  }

  /** How much of the way round he is, from 0 to 1. */
  private get turned(): number {
    return 1 - this.turnsFor / TURN_TAKES;
  }

  private strikeAs(placed: (part: BodyPart) => Capsule): Strike | null {
    if (!this.striking) return null;
    const { id, force, height, with: what, when: { furthest }, parts } = this.striking;
    const time = this.striking.time + this.foresees;
    const further = (force === 'light' || what === 'shoulder' ? NEARLY.by : height === 'rising' ? NEARLY.fromBelow : 0) * smoothstep(furthest - NEARLY.within, furthest, time);
    return { id, force, height, live: this.hurtsIn(this.foresees), shapes: parts.map(placed), further };
  }

  /** From the space he moves about in to the stage. */
  get toStage(): Matrix4 {
    const { along, near, up, heading } = this.ground;
    return new Matrix4().makeRotationY(heading)
      .scale(new Vector3().setScalar(this.skeleton.stature)).multiply(new Matrix4().makeTranslation(0, 0, this.ahead)).premultiply(new Matrix4().makeTranslation(along, up, near));
  }

  /** Takes parts of him from the bind pose to where they are on the stage. */
  private placing(): (part: BodyPart) => Capsule {
    const onStage = this.toStage;
    const carried = new Map<BoneName, Matrix4>();
    const carriedBy = (bone: BoneName): Matrix4 => {
      const matrix = carried.get(bone) ?? this.rig.carriedBy(bone).premultiply(onStage);
      carried.set(bone, matrix);
      return matrix;
    };
    return ({ bone, from, to, fromRadius, toRadius }) => {
      const matrix = carriedBy(bone);
      const at = (point: Vec3): Vec3 => new Vector3(...point).applyMatrix4(matrix).toArray();
      const scale = matrix.getMaxScaleOnAxis();
      return { from: at(from), to: at(to), fromRadius: fromRadius * scale, toRadius: toRadius * scale };
    };
  }

  /** Turns a way on the stage into one his poses are written in: the rig mirrors them for a man who guards with his right, and again when his feet are switched. */
  private asHisPosesSee(onStage: Vec3): Vec3 {
    const mirrored = this.rig.guards === 'R' ? -1 : 1;
    const switched = LEADING_FOOT[this.faces] === this.rig.guards ? 1 : -1;
    const [toLeft, up, ahead] = this.asHeFeels(onStage);
    return [toLeft * mirrored * switched, up, ahead];
  }

  /** Turns a way on the stage into one to his own left, up, and the way he faces. */
  private asHeFeels([along, up, near]: Vec3): Vec3 {
    const towards = TOWARDS[this.faces];
    return [-towards * near, up, towards * along];
  }
}
