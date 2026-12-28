import { CORNERS, across, type Corner, type Pair } from '../../fight/presence';
import type { BodyBone, Side } from '../rig/skeleton';
import { closeParts, takeApart, type Close, type Yielding } from './apart';
import { TouchedBody, type Trunk } from './body';
import { keepInSight } from './in-sight';
import { asFarAsItGot, broughtBy, gapOf, isOnIt, type Landing } from './landing';
import { STAYS, keepOn, letGo, type Both, type Off } from './reach';
import { snap } from './snap';
import { solidNow, type Touchable } from './touchable';

/** How often each look goes over all that touches. */
const ROUNDS = 6;
/** What is still too deep after that is taken out by itself, again and again, until it is no more than so many metres. */
const STILL_DEEP = { most: 0.015, rounds: 14 };
/** How long a blow takes to be most of the way back in his pose once it doesn't hold them any more, in seconds. */
const STAYS_ON = 0.05;
/** An arm that has stopped one stays there for so much longer, in seconds: a leg presses on for a moment, and would get to what that arm has covered. */
const COVERS = 0.13;
/** A blow that is still so far off where it was to land, in metres, so long after it did, in seconds, can't get there, and stays where it is. */
const IS_STUCK = { by: 0.02, after: 1 / 60 };
/** How often one that doesn't touch him yet in the picture it lands in is brought nearer. */
const CLOSES_IN = 3;
/** What the trunk of a man does to get him out of the other one: he who has just landed a blow, and hasn't been hit himself, stands his ground, and the other makes way. */
const MAKES_WAY: Trunk = { gives: 1, goes: 1 };
const STANDS_HIS_GROUND: Trunk = { gives: 0.15, goes: 1 };
/** What a limb that lands a blow does then, next to whatever is in its way: that is swept aside. */
const GOES_THROUGH = 0.2;
/** What a man lands with who goes in with all of him. */
const HIS_SHOULDER = /^clavicle/;

/** A blow that has landed, and for how long now, and since it stopped holding them, in seconds. */
export interface Landed {
  landing: Landing;
  since: number;
  letGoFor: number;
  /** How far off the fight's own pose that has them. */
  off: Off;
}

const LEG = /^(thigh|shin|foot|toes)/;
const ARM = /^(upperArm|forearm|wristTwist|hand)/;

/** Whether both are on the same arm or the same leg. */
const isOfOneLimb = (one: BodyBone, other: BodyBone): boolean => one.at(-1) === other.at(-1) && [LEG, ARM].some((limb) => limb.test(one) && limb.test(other));

/** How long after a blow has stopped holding them the two begin to go their own ways, in seconds. */
export const lingers = ({ arm }: Landing): number => (arm ? COVERS : 0);
/** How much of a blow is still on him, from 1 while it holds them to 0. */
const isStillOn = ({ landing, letGoFor }: Landed): number => Math.exp(-Math.max(0, letGoFor - lingers(landing)) / STAYS_ON);

export const each = <T>(make: (corner: Corner) => T): [T, T] => [make(0), make(1)];

/** The two men at one moment, and what has them touch each other there. */
export class Together {
  readonly both: Both;
  /** What has landed on each of them last, for as long as it can be seen, and what each is about to land. */
  landed: Pair<Landed | null> = [null, null];
  coming: Pair<Landing | null> = [null, null];

  /** Whether the trunk of neither gives. */
  private standFirm = false;

  constructor(private readonly men: Pair<Touchable>) {
    this.both = { bodies: each((corner) => new TouchedBody(men[corner].rig)), meant: each((corner) => new TouchedBody(men[corner].rig)) };
  }

  /** Takes in how one of them is posed now, `share` of the way there from how he was. */
  pose(corner: Corner, share: number): void {
    const { bodies, meant } = this.both;
    const { rig, toStage } = this.men[corner];
    meant[corner].pose(rig, toStage, share);
    bodies[corner].poseAs(meant[corner]);
  }

  /** Has all that lands touch, and the rest of the two out of each other. */
  bringTogether(): void {
    const { both, both: { bodies }, landed } = this;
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
      takeApart(bodies, close, yielding);
    }
    this.untangle();
  }

  /** Has the two out of each other and what lands on them, `onTheirLimbs` alone if their trunks are to stay where they are. */
  bringNearest(onTheirLimbs = false): void {
    this.standFirm = onTheirLimbs;
    this.untangle();
    this.closeIn();
    this.standFirm = false;
  }

  /** In the picture a blow lands in it touches him, even if it is still on its way to where on him it is to be. */
  private closeIn(): void {
    const { bodies } = this.both;
    const trunks = this.trunksNow();
    for (let round = 0; round < CLOSES_IN; round++) {
      const apart = this.landed.filter((on) => on?.since === 0 && isOnIt(on.landing, this.men)).map((on) => asFarAsItGot(on!.landing, this.men, bodies)).filter((landing) => gapOf(landing, bodies).length() > IS_STUCK.by);
      if (apart.length === 0) return;
      for (const landing of apart) keepOn(this.both, landing, trunks);
      this.untangle();
    }
  }

  /** What can't get to where on the other man it was to be stays where it has got to. */
  settleForWhereItGot(): void {
    this.landed = each((corner) => this.whereItGot(this.landed[corner]));
  }

  private whereItGot(landed: Landed | null): Landed | null {
    if (!landed || landed.letGoFor > 0 || landed.since < IS_STUCK.after || !isOnIt(landed.landing, this.men)) return landed;
    const { bodies } = this.both;
    return gapOf(landed.landing, bodies).length() > IS_STUCK.by ? { ...landed, landing: asFarAsItGot(landed.landing, this.men, bodies) } : landed;
  }

  /** Takes out what is too deep still, by itself. */
  private untangle(): void {
    const { bodies } = this.both;
    const [close, yielding] = [this.closeNow(), this.yieldingNow()];
    for (let round = 0; round < STILL_DEEP.rounds && takeApart(bodies, close, yielding) > STILL_DEEP.most; round++);
  }

  /** What of the one is close to what of the other. */
  closeNow(): Close[] {
    return closeParts(this.both.bodies, each((corner) => solidNow(this.men[corner])));
  }

  /** He who has just hit the other man stands his ground, and that one makes way. */
  private trunksNow(): Pair<Trunk> {
    if (this.standFirm) return [STAYS, STAYS];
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
    return coming ? { bone: coming.with.bone, share: broughtBy(coming.left) } : { bone: null, share: 0 };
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
