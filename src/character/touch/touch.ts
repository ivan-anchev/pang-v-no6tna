import { CORNERS, across, type Corner, type Pair } from '../../fight/presence';
import type { BodyPart } from '../body/body-part';
import type { BodyBone, Side } from '../rig/skeleton';
import { closeParts, takeApart, type Close, type Yielding } from './apart';
import { TouchedBody, type Trunk } from './body';
import { keepInSight } from './in-sight';
import { asFarAsItGot, broughtBy, foresee, gapOf, placeOf, type Coming, type Landing } from './landing';
import { bring, keepOn, letGo, type Both, type Off } from './reach';
import { SNAPS, snap } from './snap';
import type { Taken, Touchable } from './touchable';

/*
 * What the fight knows of two men is where each would be if the other weren't there. For a picture they are brought together: a blow to the
 * place it lands on, an arm to the blow it stops, a head along with what hits it, and whatever is inside the other man out of him. The fight
 * itself never sees any of it, so nobody hits any sooner, harder or from further off for it.
 */

/** Nothing goes further than this between two looks at both, in metres, and no picture takes more looks than so many. */
const STEP = { most: 0.05, looks: 8 };
/** How often each look goes over all that touches. */
const ROUNDS = 6;
/** What is still too deep after that is taken out by itself, again and again, until it is no more than so many metres. */
const STILL_DEEP = { most: 0.015, rounds: 14 };
/** How long he takes to be most of the way back in his pose once nothing keeps him out of it, in seconds. */
const LETS_GO = 0.07;
/** How long a blow takes to be most of the way back in his pose once it doesn't hold them any more, in seconds. */
const STAYS_ON = 0.05;
/** An arm that has stopped one stays there for so much longer, in seconds: a leg presses on for a moment, and would get to what that arm has covered. */
const COVERS = 0.13;
/** Two blows land together if they do within so many seconds. */
const AT_ONCE = 1 / 60;
/** How near to where it was going to land, in metres, a blow that lands is still brought there, even if what it met first was something else. */
const GETS_THERE = 0.3;
/** A blow that is still so far off where it was to land, in metres, so long after it did, in seconds, can't get there, and stays where it is. */
const IS_STUCK = { by: 0.02, after: 1 / 60 };
/** How often one that doesn't touch him yet in the picture it lands in is brought nearer. */
const CLOSES_IN = 3;
/** Once a blow has landed the two hardly move any more for as long as it holds them, next to how fast they do otherwise. */
const SETTLES = 0.25;
/** What the trunk of a man does to get him out of the other one: he who has just landed a blow, and hasn't been hit himself, stands his ground, and the other makes way. */
const MAKES_WAY: Trunk = { gives: 1, goes: 1 };
const STANDS_HIS_GROUND: Trunk = { gives: 0.15, goes: 1 };
/** What a limb that lands a blow does then, next to whatever is in its way: that is swept aside. */
const GOES_THROUGH = 0.2;
/** A kick that lands with the leg still bent so far, in radians, got him from too near for it to open. */
const TOO_NEAR_TO_OPEN = 1.9;
/** What a man lands with who goes in with all of him. */
const HIS_SHOULDER = /^clavicle/;

/** A blow that has landed, and for how long now, and since it stopped holding them, in seconds. */
interface Landed {
  landing: Landing;
  since: number;
  letGoFor: number;
  /** How far off the fight's own pose that has them. */
  off: Off;
}

/** All of him that is hard: the hand he strikes with is as thick as its knuckles. */
function solidNow({ solid, strikesWith }: Touchable): readonly BodyPart[] {
  const hand = strikesWith?.find(({ bone }) => bone.startsWith('hand'))?.bone;
  return hand ? [...solid.filter(({ bone }) => bone !== hand), ...strikesWith!] : solid;
}

const LEG = /^(thigh|shin|foot|toes)/;
const ARM = /^(upperArm|forearm|wristTwist|hand)/;

/** Whether both are on the same arm or the same leg. */
const isOfOneLimb = (one: BodyBone, other: BodyBone): boolean => one.at(-1) === other.at(-1) && [LEG, ARM].some((limb) => limb.test(one) && limb.test(other));

/** How long after a blow has stopped holding them the two begin to go their own ways, in seconds. */
const lingers = ({ arm }: Landing): number => (arm ? COVERS : 0);
/** How much of a blow is still on him, from 1 while it holds them to 0. */
const isStillOn = ({ landing, letGoFor }: Landed): number => Math.exp(-Math.max(0, letGoFor - lingers(landing)) / STAYS_ON);

const each = <T>(make: (corner: Corner) => T): [T, T] => [make(0), make(1)];

export class Touch {
  private readonly both: Both;
  /** What has landed on each of them last, for as long as it can be seen, and what each is about to land. */
  private landed: [Landed | null, Landed | null] = [null, null];
  private coming: [Landing | null, Landing | null] = [null, null];
  private seen: Pair<Taken | null>;

  constructor(private readonly men: Pair<Touchable>) {
    this.both = { bodies: each((corner) => new TouchedBody(men[corner].rig)), meant: each((corner) => new TouchedBody(men[corner].rig)) };
    this.seen = each((corner) => men[corner].taken);
    this.settle();
  }

  /** Both have been put where they are in one jump. */
  settle(): void {
    this.forget();
    for (const corner of CORNERS) {
      this.men[corner].forThePicture();
      this.both.bodies[corner].reset();
      this.both.bodies[corner].remember();
      this.takeIn(corner, 1);
    }
  }

  /** The fight goes on from where it has them. Nothing that a picture shows of them counts there. */
  release(): void {
    for (const man of this.men) man.backInTheFight();
  }

  /** Has both as they are to be seen after so many more seconds. */
  follow(seconds: number): void {
    this.release();
    // At grips, or acting, one is where the other or the scene has him.
    const isOff = this.men.some(({ isGivenOver }) => isGivenOver);
    // Which blow lands is the fight's to say, and where that is seen to, the picture's.
    const foreseen = isOff ? null : foresee(this.men);
    for (const man of this.men) man.forThePicture();
    if (foreseen) this.watch(seconds, foreseen);
    else this.forget();
    const looks = this.looksNeeded();
    for (let look = 0; look < looks; look++) {
      for (const corner of CORNERS) {
        this.takeIn(corner, 1 / (looks - look));
        this.both.bodies[corner].relax(1 - Math.exp(-seconds / looks / LETS_GO));
      }
      if (!isOff) this.bringTogether();
    }
    this.ease(seconds);
    this.landed = each((corner) => this.whereItGot(this.landed[corner]));
    for (const corner of CORNERS) this.both.bodies[corner].folded = this.staysFolded(corner);
    for (const corner of CORNERS) if (this.both.bodies[corner].isMoved) this.both.bodies[corner].show(this.men[corner].rig, this.men[corner].toStage);
  }

  private forget(): void {
    for (const body of this.both.bodies) body.folded = null;
    [this.landed, this.coming] = [[null, null], [null, null]];
    this.seen = each((corner) => this.men[corner].taken);
  }

  private takeIn(corner: Corner, share: number): void {
    const { rig, toStage } = this.men[corner];
    for (const body of [this.both.bodies[corner], this.both.meant[corner]]) body.pose(rig, toStage, share);
  }

  private looksNeeded(): number {
    const furthest = Math.max(...CORNERS.map((corner) => this.both.meant[corner].furthestFrom(this.men[corner].rig, this.men[corner].toStage)));
    return Math.min(STEP.looks, Math.max(1, Math.ceil(furthest / STEP.most)));
  }

  /** Takes note of what has landed since the last picture, and of what is about to. */
  private watch(seconds: number, foreseen: Pair<Coming | null>): void {
    this.landed = each((corner) => {
      const { taken } = this.men[corner];
      return taken && taken !== this.seen[corner] ? this.landsNow(taken) : this.staysOn(corner, seconds);
    });
    this.seen = each((corner) => this.men[corner].taken);
    this.coming = each((corner) => {
      const [now, before] = [foreseen[corner], this.coming[corner]];
      // Once it is there it doesn't look for another place any more.
      return now && (now.left > 0 || before?.onGuard !== now.onGuard) ? this.meeting(now) : now && before;
    });
  }

  private landsNow({ hit, onGuard }: Taken): Landed | null {
    const now = { hit, onGuard, left: 0 };
    const coming = this.coming[hit.by];
    const landing = coming?.onGuard === onGuard && this.getsThere(coming) ? { ...coming, ...now } : this.meeting(now);
    return landing && { landing, since: 0, letGoFor: 0, off: { blow: landing.short, arm: landing.arm?.short ?? landing.short } };
  }

  /** Whether a blow is as good as where it was about to land. */
  private getsThere({ hit: { by, on }, with: spot, on: struck }: Landing): boolean {
    const { bodies } = this.both;
    return bodies[by].whereIs(spot).distanceTo(bodies[on].whereIs(struck)) < GETS_THERE;
  }

  private staysOn(corner: Corner, seconds: number): Landed | null {
    const landed = this.landed[corner];
    if (!landed) return null;
    const letGoFor = landed.letGoFor + (this.men[corner].isHeld ? 0 : seconds);
    return letGoFor < lingers(landed.landing) + SNAPS.out ? { ...landed, since: landed.since + seconds, letGoFor } : null;
  }

  private whereItGot(landed: Landed | null): Landed | null {
    if (!landed || landed.letGoFor > 0 || landed.since < IS_STUCK.after || !this.men[landed.landing.hit.by].strikesWith) return landed;
    const { bodies } = this.both;
    return gapOf(landed.landing, bodies).length() > IS_STUCK.by ? { ...landed, landing: asFarAsItGot(landed.landing, this.men, bodies) } : landed;
  }

  /** The leg he has kicked with from too near, until he draws it back himself: there is no room for it to open in. */
  private staysFolded(corner: Corner): TouchedBody['folded'] {
    const { thrown, strikesWith } = this.men[corner];
    const body = this.both.bodies[corner];
    const foot = strikesWith?.find(({ bone }) => bone.startsWith('foot'))?.bone;
    if (!foot || !thrown) return null;
    const side = foot.at(-1) as Side;
    const { now, posed } = body.bendOf(side);
    if (this.landed[across(corner)]?.since === 0) return now > TOO_NEAR_TO_OPEN ? { side, by: now, wouldBeOpen: false } : null;
    const { folded } = body;
    if (!folded) return null;
    const opens = posed < folded.by;
    return folded.wouldBeOpen && !opens ? null : { ...folded, wouldBeOpen: opens };
  }

  /** Where that blow meets him, by how the fight will have both of them then. */
  private meeting(coming: Coming): Landing | null {
    const then = each((corner) => {
      const man = this.men[corner];
      const body = new TouchedBody(man.rig);
      man.foreseen(coming.left, () => body.pose(man.rig, man.toStage, 1));
      return body;
    });
    return placeOf(coming, this.men, then);
  }

  private bringTogether(): void {
    const { both, both: { bodies }, landed } = this;
    const coming = this.landsFirst();
    for (const corner of CORNERS) {
      bodies[corner].onHisToes = 0;
      bodies[corner].braces = this.goesInWith(corner);
      const on = landed[corner];
      if (on) snap(bodies[corner], on.landing, on.since, on.letGoFor);
    }
    const [close, trunks, yielding] = [this.closeNow(), this.trunksNow(), this.yieldingNow()];
    for (let round = 0; round < ROUNDS; round++) {
      for (const on of landed) {
        if (!on) continue;
        const share = isStillOn(on);
        if (on.letGoFor === 0) on.off = keepOn(both, on.landing, trunks);
        else letGo(both, on.landing, on.off, share);
        this.keepHisHeadInSight(on.landing, share);
      }
      for (const blow of coming) {
        bring(both, blow);
        this.keepHisHeadInSight(blow, broughtBy(blow.left, 'blow'));
      }
      takeApart(bodies, close, yielding);
    }
    this.untangle();
  }

  /** Neither jerks, but for what it takes to be out of the other man. */
  private ease(seconds: number): void {
    const { bodies } = this.both;
    const settles = this.landed.some((on) => on && on.since > 0 && on.letGoFor === 0) ? SETTLES : 1;
    for (const body of bodies) body.ease(seconds * settles);
    this.untangle();
    this.closeIn();
    for (const body of bodies) body.remember();
  }

  /** In the picture a blow lands in it touches him, even if it is still on its way to where on him it is to be. */
  private closeIn(): void {
    const { bodies } = this.both;
    const trunks = this.trunksNow();
    for (let round = 0; round < CLOSES_IN; round++) {
      const apart = this.landed.filter((on) => on?.since === 0 && this.men[on.landing.hit.by].strikesWith).map((on) => asFarAsItGot(on!.landing, this.men, bodies)).filter((landing) => gapOf(landing, bodies).length() > IS_STUCK.by);
      if (apart.length === 0) return;
      for (const landing of apart) keepOn(this.both, landing, trunks);
      this.untangle();
    }
  }

  /** Takes out what is too deep still, by itself. */
  private untangle(): void {
    const { bodies } = this.both;
    const [close, yielding] = [this.closeNow(), this.yieldingNow()];
    for (let round = 0; round < STILL_DEEP.rounds && takeApart(bodies, close, yielding) > STILL_DEEP.most; round++);
  }

  private closeNow(): Close[] {
    return closeParts(this.both.bodies, each((corner) => solidNow(this.men[corner])));
  }

  /** He who has just hit the other man stands his ground, and that one makes way. */
  private trunksNow(): Pair<Trunk> {
    return each((corner) => (this.landed[across(corner)] && !this.landed[corner] ? STANDS_HIS_GROUND : MAKES_WAY));
  }

  private yieldingNow(): Pair<Yielding> {
    const trunks = this.trunksNow();
    return each((corner) => {
      const { bone, share } = this.strikesNow(corner);
      return { trunk: trunks[corner], goes: (part) => (bone && isOfOneLimb(part, bone) ? 1 - (1 - GOES_THROUGH) * share : 1) };
    });
  }

  /** What he strikes with just now, and how far that has got, from 0 to 1. */
  private strikesNow(corner: Corner): { bone: BodyBone | null; share: number } {
    const [landed, coming] = [this.landed[across(corner)], this.coming[corner]];
    if (landed) return { bone: landed.landing.with.bone, share: isStillOn(landed) };
    return coming ? { bone: coming.with.bone, share: broughtBy(coming.left, 'blow') } : { bone: null, share: 0 };
  }

  /** What is about to land, without what comes too late: what lands before it breaks that off. */
  private landsFirst(): Landing[] {
    const coming = this.coming.filter((blow) => blow !== null);
    const first = Math.min(...coming.map(({ left }) => left));
    return coming.filter(({ left }) => left <= first + AT_ONCE);
  }

  /** The side of the shoulder he goes in with, if he does. */
  private goesInWith(corner: Corner): Side | null {
    const landing = this.landed[across(corner)]?.landing ?? this.coming[corner];
    return landing && HIS_SHOULDER.test(landing.with.bone) ? (landing.with.bone.at(-1) as Side) : null;
  }

  /** He who goes in with all of him has his head right next to the other man, whose arms come over it. */
  private keepHisHeadInSight({ hit: { by, on }, with: { bone } }: Landing, share: number): void {
    if (HIS_SHOULDER.test(bone)) keepInSight(this.both.bodies[by], this.men[by].partsIn('head'), this.both.bodies[on], this.men[on].solid, share);
  }
}
