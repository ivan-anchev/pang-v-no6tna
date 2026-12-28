import { Quaternion, Vector3 } from 'three';
import { clamp, lerp } from '../../geometry/sdf';
import { SIDES, type BodyBone } from '../rig/skeleton';
import type { TouchedBody } from './body';
import { BEGINS_A_LIMB, IN_HIS_TRUNK, angleAbout, facingOf, type Joint } from './joints';

/*
 * How fast a man is seen to move. What brings him to the other one, or out of him, can be anywhere from one picture to the next. He can't: he
 * comes as far as he gets in that time, and what is left of it has to wait or isn't seen.
 */

/** No more than so much of how far he is out of his pose changes in a second, or he would jerk: radians for his trunk, his thighs, the rest of his limbs and what bends in them, and metres for all of him. */
const CHANGES = { trunk: 8, thighs: 30, limbs: 34, bends: 34, goes: 4 };
/** No place on him goes this much faster than his pose has it go, or just had it go, in metres a second: he would jump. Nor do his hips go faster than so, unless the pose has them do it. */
const HURRIES = { by: 2.4, hips: 6.9 };
/** An arm that hangs loose can be swept along at least so fast by whatever of the other man runs into it, in metres a second. */
const SWEPT_ALONG = 1.4;
/** A limb goes at least this much faster than where it hangs on his trunk, or it would never get anywhere of itself, in metres a second. */
const GETS_ALONG = 0.7;
/** How long what has gone fast takes to have lost most of that, in seconds. */
const SLOWS_DOWN = 0.12;
/** How finely it is looked for how much of a change that leaves, in halvings. */
const HALVINGS = 6;
const IS_AN_ARM = /^(forearm|wristTwist|hand)/;

/** What moves on his trunk by itself: his head, and each limb from its root. */
const LIMBS: BodyBone[][] = [['neck', 'head'], ...SIDES.flatMap((side) => [[`upperArm${side}`, `forearm${side}`, `wristTwist${side}`, `hand${side}`], [`thigh${side}`, `shin${side}`, `foot${side}`, `toes${side}`]] as BodyBone[][])];

/** Joints that move together, in the order they hang from each other, and what these take along: where a limb hangs on his trunk goes with that. */
interface Moving {
  joints: readonly Joint[];
  takes: readonly Joint[];
  /** All there is to place anew to see how far that goes. */
  places: readonly Joint[];
}

/** A joint as it was in the last picture. */
interface Seen {
  /** Where the far end of it was. */
  end: Vector3;
  /** How it was turned and bent, all in all: against what it hangs from, or on the stage for his hips and where a limb begins. */
  facing: Quaternion;
  bend: number;
  /** How far out of the pose that was. */
  turned: Quaternion;
  more: number;
}

/** All of him as he was in it. */
interface Picture {
  joints: ReadonlyMap<BodyBone, Seen>;
  hips: Vector3;
  shift: Vector3;
  onHisToes: number;
}

export class Pace {
  private readonly trunk: Moving;
  private readonly limbs: readonly Moving[];
  private last: Picture;
  /** Where his pose alone had the far end of each joint in it, and how fast that has gone of late, in metres a second. */
  private readonly posed = new Map<BodyBone, { end: Vector3; pace: number }>();

  /** `body` is how he is seen, and `meant` how he would be by his pose alone. */
  constructor(private readonly body: TouchedBody, private readonly meant: TouchedBody) {
    const limbs = LIMBS.map((bones) => bones.map((bone) => body.joints.get(bone)!));
    const trunk = body.inOrder.filter(({ bone }) => IN_HIS_TRUNK.test(bone));
    const takes = [...trunk, ...limbs.map(([root]) => root!)];
    this.trunk = { joints: trunk, takes, places: takes };
    this.limbs = limbs.map((joints) => ({ joints, takes: joints.slice(1), places: joints }));
    this.last = this.pictured();
    this.startOver();
  }

  /** He is somewhere else from one picture to the next. */
  startOver(): void {
    for (const { bone } of this.meant.inOrder) this.posed.set(bone, { end: this.meant.endOf(bone), pace: 0 });
    this.remember();
  }

  /** This is how he is seen. */
  remember(): void {
    this.last = this.pictured();
    this.body.standsThere();
    for (const [bone, posed] of this.posed) posed.end = this.meant.endOf(bone);
  }

  /** Has none of how far he is out of the pose change faster than a body does in so many seconds. */
  ease(seconds: number): void {
    const { body, last } = this;
    body.shift.sub(last.shift).clampLength(0, CHANGES.goes * seconds).add(last.shift);
    for (const { bone, turned, hinge } of body.inOrder) {
      const was = last.joints.get(bone)!;
      const most = CHANGES[IN_HIS_TRUNK.test(bone) ? 'trunk' : bone.startsWith('thigh') ? 'thighs' : 'limbs'] * seconds;
      turned.copy(was.turned.clone().rotateTowards(turned, most));
      if (hinge) hinge.more = was.more + clamp(hinge.more - was.more, -CHANGES.bends * seconds, CHANGES.bends * seconds);
    }
    body.stayFolded();
    body.place();
  }

  /** Has his trunk go no faster in so many seconds than it can, next to how fast his pose goes. */
  keepTrunk(seconds: number): void {
    for (const [bone, posed] of this.posed) posed.pace = Math.max(this.posedBy(bone) / seconds, posed.pace * Math.exp(-seconds / SLOWS_DOWN));
    this.keep(this.trunk, seconds);
    this.body.place();
  }

  /** The same for his head and each of his limbs. */
  keepLimbs(seconds: number): void {
    for (const limb of this.limbs) this.keep(limb, seconds);
  }

  /** There are two ways to come short: he is still on his way from where he was seen last, or goes with his pose and is still as far out of it as he was. The one that gets him nearer is his. */
  private keep(moving: Moving, seconds: number): void {
    const jumps = (): boolean => this.jumps(moving, seconds);
    if (!jumps()) return;
    const wanted = moving.takes.map(({ bone }) => this.body.endOf(bone));
    const comesShort = (comes: (share: number) => void): Way => {
      const share = furthest(comes, jumps);
      comes(share);
      const misses = Math.max(...moving.takes.map(({ bone }, i) => this.body.endOf(bone).distanceTo(wanted[i]!)));
      return { get: () => comes(share), misses: jumps() ? Infinity : misses };
    };
    const [fromThere, outOfPose] = [this.fromWhereHeWas(moving), this.fromHowFarOutHeWas(moving)];
    const nearest = (): Way => [fromThere, outOfPose].map(comesShort).reduce((one, other) => (other.misses < one.misses ? other : one));
    const way = nearest();
    if (way.misses < Infinity) return way.get();
    // The floor has his foot already, while that is still on its way down.
    this.body.liftFoot(moving.joints[0]!.bone);
    nearest().get();
  }

  /** Has these so much of the way from how they were seen in the last picture to how they are now. */
  private fromWhereHeWas(moving: Moving): (share: number) => void {
    const { body, last } = this;
    const goes = this.pictured(moving.joints);
    return (share) => {
      if (moving === this.trunk) {
        body.shift.lerpVectors(last.hips, goes.hips, share).sub(body.hips);
        body.onHisToes = lerp(last.onHisToes, goes.onHisToes, share);
      }
      for (const joint of moving.joints) {
        const [from, to] = [last.joints.get(joint.bone)!, goes.joints.get(joint.bone)!];
        if (joint.hinge) joint.hinge.more = lerp(from.bend, to.bend, share) - joint.hinge.posed;
        else joint.turned.slerpQuaternions(from.facing, to.facing, share).premultiply(this.byThePose(joint).invert());
      }
      body.place(moving.places);
    };
  }

  /** The same from how far they were out of the pose then. */
  private fromHowFarOutHeWas(moving: Moving): (share: number) => void {
    const { body, last } = this;
    const goes = this.pictured(moving.joints);
    return (share) => {
      if (moving === this.trunk) {
        body.shift.lerpVectors(last.shift, goes.shift, share);
        body.onHisToes = lerp(last.onHisToes, goes.onHisToes, share);
      }
      for (const { bone, turned, hinge } of moving.joints) {
        const [from, to] = [last.joints.get(bone)!, goes.joints.get(bone)!];
        turned.slerpQuaternions(from.turned, to.turned, share);
        if (hinge) hinge.more = lerp(from.more, to.more, share);
      }
      body.place(moving.places);
    };
  }

  private pictured(of = this.body.inOrder): Picture {
    const { hips, shift, onHisToes } = this.body;
    const joints = new Map(of.map((joint) => {
      const { bone, turned, hinge } = joint;
      const facing = facingOf(joint);
      return [bone, { end: this.body.endOf(bone), facing, bend: hinge ? angleAbout(facing, hinge.axis) : 0, turned: turned.clone(), more: hinge?.more ?? 0 }];
    }));
    return { joints, hips: hips.clone().add(shift), shift: shift.clone(), onHisToes };
  }

  /** Whether any of these has gone further since the last picture than it can. */
  private jumps(moving: Moving, seconds: number): boolean {
    const carried = moving === this.trunk ? 0 : this.goneBy(moving.joints[0]!.bone) + GETS_ALONG * seconds;
    return moving.takes.some(({ bone }) => this.goneBy(bone) > Math.max(carried, this.furthestFor(bone, seconds)));
  }

  private goneBy(bone: BodyBone): number {
    return this.body.endOf(bone).distanceTo(this.last.joints.get(bone)!.end);
  }

  private furthestFor(bone: BodyBone, seconds: number): number {
    const most = (Math.max(this.posed.get(bone)!.pace, IS_AN_ARM.test(bone) ? SWEPT_ALONG : 0) + HURRIES.by) * seconds;
    return bone === 'hips' ? Math.min(most, Math.max(HURRIES.hips * seconds, this.posedBy(bone))) : most;
  }

  /** How far the pose alone has taken that since the last picture, in metres. */
  private posedBy(bone: BodyBone): number {
    return this.meant.endOf(bone).distanceTo(this.posed.get(bone)!.end);
  }

  /** How a joint would be turned by the pose alone, as `facingOf` has it. */
  private byThePose({ bone, hangsFrom, posed }: Joint): Quaternion {
    if (!hangsFrom) return this.body.heading.clone().multiply(posed);
    // His trunk may turn under it.
    return BEGINS_A_LIMB.test(bone) ? hangsFrom.faces.clone().multiply(posed) : posed.clone();
  }
}

/** A way to come short, and by how far, in metres. */
interface Way {
  get: () => void;
  misses: number;
}

/** How much of the way he gets before he jumps. */
function furthest(comes: (share: number) => void, jumps: () => boolean): number {
  let [enough, tooFar] = [0, 1];
  for (let look = 0; look < HALVINGS; look++) {
    const share = (enough + tooFar) / 2;
    comes(share);
    if (jumps()) tooFar = share;
    else enough = share;
  }
  return enough;
}
