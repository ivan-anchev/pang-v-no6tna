import { Matrix4, Quaternion, Vector3 } from 'three';
import type { Capsule } from '../../geometry/capsule';
import { clamp, lerp, smoothstep, type Vec3 } from '../../geometry/sdf';
import type { BodyPart } from '../body/body-part';
import { handsOf } from '../body/targets';
import type { Rig } from '../rig/rig';
import { BIND_JOINTS, SIDES, type BodyBone, type Side } from '../rig/skeleton';
import { BENDS, GIVES, IDENTITY, IN_HIS_TRUNK, angleAbout, canBend, canTurn, carrierOf, jointsOf, turnTo, type Joint } from './joints';

/*
 * A man's joints on the stage, and how far each has been moved out of the pose he was put in. His bones keep their length, his elbows and
 * knees only bend the way they do, and a foot that stands stays where it stands: his hip and his knee make up for whatever the rest of him does.
 */

/** The same for all of him going somewhere, in metres: level with the floor and up, while he stands and off his feet. */
const GOES = { level: 0.14, up: 0.03, aloft: 0.5, most: 0.4 };

/** Up to one height off the floor the ball of a foot stands on it, and from the other on that foot goes with the rest of him, in metres. */
const STANDS = { full: 0.03, none: 0.22 };
/** A foot that makes room does it no faster than this, in metres a second. */
const STEPS_ASIDE = 0.45;
/** A foot that stands doesn't slide, but it can stand a little further towards the camera or away from it, where the other man's is: how readily, and how far at the most, in metres. */
const MAKES_ROOM = { by: 0.4, most: 0.09 };
/** A foot that has yet to get to where it stands is this much further off the floor for every metre it is off that place, up to so many metres, and turns to stand from this high up. */
const STEPS_DOWN = { slope: 0.5, most: 0.08, turns: 0.15 };
/** The sine of how far a knee is bent that is as good as straight. */
const HARDLY_BENT = 0.05;
/** How much of his leg he can stretch at the most. */
const STRETCHES = 0.997;

/** The far end of a bone that nothing hangs on, in the bind pose: that is what goes furthest when it turns. */
const TIPS: Partial<Record<BodyBone, Vec3>> = { head: [0, 1.76, 0.1], ...Object.fromEntries(handsOf().map(({ bone, to }) => [bone, to])) };

/** How a foot stands: how firmly, from 0 to 1, where its ankle has to stay for that, and how it has to stay turned. */
interface Standing {
  firmly: number;
  /** Whether it has yet to get there. */
  isOnItsWay: boolean;
  ankle: Vector3;
  turned: Quaternion;
  /** How far off the floor the pose has it still, in metres. */
  up: number;
  /** How far it makes room for the other man's, towards the camera, in metres. */
  aside: number;
  /** The same in the last picture. */
  was: number;
}

/** What a push at one place does to one joint: how far it turns it, or takes all of him, for every unit of it. */
interface Lever {
  joint: Joint | 'all of him' | Standing;
  by: Vector3;
  gives: number;
}

/** How many units of a push take something so far, in metres, when each takes it `gives` metres: none if nothing gives at all. */
export const unitsFor = (far: number, gives: number): number => (gives > 1e-9 ? far / gives : 0);

/** What the trunk of a man does for a push somewhere on him: how readily it gives, next to his arms and legs, and what share of as far as it can go it goes for that. */
export interface Trunk {
  gives: number;
  goes: number;
}

/** A place on him: fixed to a bone, in the bind pose. */
export interface Spot {
  bone: BodyBone;
  at: Vec3;
}

export class TouchedBody {
  readonly joints: ReadonlyMap<BodyBone, Joint>;
  readonly inOrder: readonly Joint[];
  private readonly standing: Record<Side, Standing> = { L: standingStill(), R: standingStill() };
  /** How far all of him has been moved, in metres on the stage. */
  readonly shift = new Vector3();
  /** How the space he moves about in is turned on the stage, and where the pose has his hips. */
  readonly heading = new Quaternion();
  readonly hips = new Vector3();
  private readonly stature: number;
  private levers: Lever[] = [];
  /** An arm he goes in behind: it is as firm as his trunk. */
  braces: Side | null = null;
  /** A leg he doesn't get to open, how far it stays bent for that, in radians, and whether the pose has opened it by now. */
  folded: { side: Side; by: number; wouldBeOpen: boolean } | null = null;
  /** How far a foot of his can have stepped aside since the last picture, in metres. */
  private steps = 0;
  /** Where parts of him have been found to be since he was placed last. */
  private readonly found = new Map<BodyPart, Capsule>();
  /** How far he is up on his toes, in radians that his heels are off the floor. */
  onHisToes = 0;

  constructor(rig: Rig) {
    this.stature = rig.stature;
    this.joints = jointsOf(rig.stature);
    this.inOrder = [...this.joints.values()];
  }

  /** Whether anything of him is out of the pose. */
  get isMoved(): boolean {
    return this.onHisToes > 1e-3 || this.shift.length() > 1e-4 || this.inOrder.some(({ turned, hinge }) => 1 - Math.abs(turned.w) > 1e-7 || Math.abs(hinge?.more ?? 0) > 1e-3);
  }

  /** Takes in how his rig is posed, `share` of the way there from how it was, and `toStage` takes that to the stage, for one who hasn't been moved out of it. */
  pose({ bones }: Rig, toStage: Matrix4, share: number): void {
    this.heading.slerp(headingOf(toStage), share);
    this.hips.lerp(bones.hips.position.clone().applyMatrix4(toStage), share);
    for (const { bone, posed } of this.inOrder) posed.slerp(bones[bone].quaternion, share);
    for (const { hinge, posed } of this.inOrder) if (hinge) hinge.posed = angleAbout(posed, hinge.axis);
    this.stand();
  }

  /** Is posed as the other one is, who hasn't been moved. What this one has been moved by stays. */
  poseAs({ heading, hips, inOrder, standing }: TouchedBody): void {
    this.heading.copy(heading);
    this.hips.copy(hips);
    this.inOrder.forEach(({ posed, hinge }, i) => {
      posed.copy(inOrder[i]!.posed);
      if (hinge) hinge.posed = inOrder[i]!.hinge!.posed;
    });
    for (const side of SIDES) {
      const { firmly, ankle, turned, up } = standing[side];
      Object.assign(this.standing[side], { firmly, isOnItsWay: false, ankle, turned, up });
    }
    this.place();
  }

  /** How far the furthest of his joints is from where it would be with his rig posed like that, in metres: as good as, going by what each joint turns and what hangs on it. */
  furthestFrom({ bones }: Rig, toStage: Matrix4): number {
    const goes = bones.hips.position.clone().applyMatrix4(toStage).distanceTo(this.hips) + this.heading.angleTo(headingOf(toStage)) * REACHES.hips!;
    return this.inOrder.reduce((sum, { bone, posed }) => Math.max(sum, goes + posed.angleTo(bones[bone].quaternion) * (REACHES[bone] ?? 0)), 0);
  }

  /** Where each foot stands goes by the pose alone. */
  private stand(): void {
    for (const side of SIDES) this.standing[side].firmly = 0;
    this.place();
    for (const side of SIDES) {
      const [foot, toes] = [this.joints.get(`foot${side}`)!, this.joints.get(`toes${side}`)!];
      const height = toes.at.y - BIND_JOINTS.toesL[1] * this.stature;
      Object.assign(this.standing[side], { firmly: 1 - smoothstep(STANDS.full, STANDS.none, height), ankle: foot.at.clone(), turned: foot.faces.clone(), up: Math.max(0, height) });
    }
    this.place();
  }

  /** Puts him back in the pose. */
  reset(): void {
    this.shift.set(0, 0, 0);
    for (const side of SIDES) this.standing[side].aside = 0;
    for (const { turned, hinge } of this.inOrder) {
      turned.identity();
      if (hinge) hinge.more = 0;
    }
  }

  /** This is where his feet stand in a picture, and they step aside from there. */
  standsThere(): void {
    for (const side of SIDES) this.standing[side].was = this.standing[side].aside;
  }

  /** He has had so many seconds since then. */
  hasHad(seconds: number): void {
    this.steps = STEPS_ASIDE * seconds;
  }

  /** The foot of the leg that begins with that bone, if one does, isn't where it stands yet, until he is posed again: all the floor does is to stop it. */
  liftFoot(bone: BodyBone): void {
    for (const side of SIDES) if (bone === `thigh${side}`) this.standing[side].isOnItsWay = true;
  }

  /** Has a foot make so much more room, as far as it has got the time to. */
  private stepAside(foot: Standing, by: number): void {
    const { most } = MAKES_ROOM;
    foot.aside = clamp(clamp(foot.aside + by, -most, most), foot.was - this.steps, foot.was + this.steps);
  }

  /** Whether it can make any more that way. */
  private canStepAside({ aside, was }: Standing, way: number): boolean {
    return way > 0 ? aside < Math.min(was + this.steps, MAKES_ROOM.most) - 1e-5 : aside > Math.max(was - this.steps, -MAKES_ROOM.most) + 1e-5;
  }

  /** Where a bone ends if nothing hangs on it, or else begins. */
  endOf(bone: BodyBone): Vector3 {
    return this.onStage(this.joints.get(bone)!, TIPS[bone] ?? BIND_JOINTS[bone]);
  }

  /** Has him as far out of his pose as he is there, `share` of the way. */
  goTowards(there: TouchedBody, share: number): void {
    this.shift.lerp(there.shift, share);
    for (const side of SIDES) this.stepAside(this.standing[side], (there.standing[side].aside - this.standing[side].aside) * share);
    for (const { bone, turned, hinge } of this.inOrder) {
      const other = there.joints.get(bone)!;
      turned.slerp(other.turned, share);
      if (hinge) hinge.more = lerp(hinge.more, other.hinge!.more, share);
    }
    this.stayFolded();
  }

  takeAfter(other: TouchedBody): void {
    this.folded = other.folded;
    this.goTowards(other, 1);
    for (const side of SIDES) [this.standing[side].was, this.standing[side].aside] = [other.standing[side].was, other.standing[side].aside];
  }

  /** Lets him go back towards the pose, `share` of the way. */
  relax(share: number): void {
    this.shift.multiplyScalar(1 - share);
    for (const side of SIDES) this.stepAside(this.standing[side], -this.standing[side].aside * share);
    for (const { turned, hinge } of this.inOrder) {
      turned.slerp(IDENTITY, share);
      if (hinge) hinge.more *= 1 - share;
    }
    this.stayFolded();
  }

  /** However far the pose opens that leg, it stays as it is. */
  stayFolded(): void {
    if (!this.folded) return;
    const { side, by } = this.folded;
    const hinge = this.joints.get(`shin${side}`)!.hinge!;
    if (hinge.posed < by) hinge.more = by - hinge.posed;
  }

  /** How far a leg is bent, in radians, and how far the pose has it. */
  legBend(side: Side): { now: number; posed: number } {
    const { posed, more } = this.joints.get(`shin${side}`)!.hinge!;
    return { now: posed + more, posed };
  }

  /** Works out where his joints are now, or only these, if what they hang from is where it was. */
  place(joints = this.inOrder): void {
    this.found.clear();
    for (const joint of joints) {
      const { hangsFrom, offset, posed, turned, hinge, at, faces } = joint;
      if (!hangsFrom) {
        at.copy(this.hips).add(this.shift).setY(at.y + this.heelsUp());
        faces.copy(this.heading).multiply(posed).multiply(turned);
        continue;
      }
      at.copy(offset).applyQuaternion(hangsFrom.faces).add(hangsFrom.at);
      faces.copy(hangsFrom.faces);
      if (hinge) faces.multiply(TURN.setFromAxisAngle(hinge.axis, hinge.more));
      faces.multiply(posed).multiply(turned);
      if (joint.bone === 'footL') this.keepFootDown('L');
      if (joint.bone === 'footR') this.keepFootDown('R');
    }
  }

  /** As firmly as that foot stands, its leg is bent so that it does. */
  private keepFootDown(side: Side): void {
    const { firmly, isOnItsWay, up } = this.standing[side];
    if (firmly === 0) return;
    const { ankle, turned } = this.onTiptoe(side);
    if (!isOnItsWay) return this.putFoot(side, ankle, turned, firmly);
    // He steps there: it comes down on the place, and flat, and isn't dragged to it. High up nothing about it changes yet.
    const { at } = this.joints.get(`foot${side}`)!;
    const down = ankle.y - up;
    const lowest = Math.min(STEPS_DOWN.most, STEPS_DOWN.slope * Math.hypot(at.x - ankle.x, at.z - ankle.z));
    const high = at.y - down;
    if (high < Math.max(lowest, STEPS_DOWN.turns)) this.putFoot(side, at.clone().setY(down + Math.max(high, lowest)), turned, 1 - smoothstep(0, STEPS_DOWN.turns, high));
  }

  /** Bends his leg to have his foot there, and turned like that, by so much of the way. */
  private putFoot(side: Side, ankle: Vector3, turned: Quaternion, share: number): void {
    const [thigh, shin, foot] = [this.joints.get(`thigh${side}`)!, this.joints.get(`shin${side}`)!, this.joints.get(`foot${side}`)!];
    const wanted = foot.at.clone().lerp(ankle, share);
    const [upper, lower] = [shin.offset.length(), foot.offset.length()];
    const [toKnee, toFoot] = [shin.at.clone().sub(thigh.at), foot.at.clone().sub(shin.at)];
    // The knee stays on the side it is on, and on a straight leg on the one it bends to. So a foot that is there already leaves the leg as it is.
    const bentAbout = toKnee.clone().cross(foot.at.clone().sub(thigh.at)).addScaledVector(shin.hinge!.axis.clone().applyQuaternion(thigh.faces), upper * lower * HARDLY_BENT);
    const about = (ahead: Vector3): Vector3 => bentAbout.clone().addScaledVector(ahead, -bentAbout.dot(ahead)).normalize();
    const was = about(foot.at.clone().sub(thigh.at).normalize());
    const reach = wanted.clone().sub(thigh.at);
    const far = Math.min(reach.length(), (upper + lower) * STRETCHES);
    const ahead = reach.normalize();
    const across = about(ahead);
    const cos = Math.min(1, (upper * upper + far * far - lower * lower) / (2 * upper * far));
    const knee = ahead.clone().applyAxisAngle(across, -Math.acos(cos)).multiplyScalar(upper).add(thigh.at);
    const end = ahead.multiplyScalar(far).add(thigh.at);
    turnTo(thigh.faces, toKnee, was, knee.clone().sub(thigh.at), across);
    turnTo(shin.faces, toFoot, was, end.clone().sub(knee), across);
    shin.at.copy(knee);
    foot.at.copy(end);
    foot.faces.slerp(turned, share);
  }

  /** How that foot stands with its heel up: it turns about its ball. */
  private onTiptoe(side: Side): Pick<Standing, 'ankle' | 'turned'> {
    const { ankle: put, turned, aside } = this.standing[side];
    const ankle = put.clone().setZ(put.z + aside);
    if (this.onHisToes === 0) return { ankle, turned };
    const toToes = this.joints.get(`toes${side}`)!.offset.clone().applyQuaternion(turned);
    const lifts = new Quaternion().setFromAxisAngle(new Vector3(toToes.z, 0, -toToes.x).normalize(), this.onHisToes);
    return { ankle: ankle.add(toToes).sub(toToes.clone().applyQuaternion(lifts)), turned: lifts.multiply(turned) };
  }

  /** How far that takes the rest of him up, in metres. */
  private heelsUp(): number {
    if (this.onHisToes === 0) return 0;
    const { x, z } = this.joints.get('toesL')!.offset;
    return Math.hypot(x, z) * Math.sin(this.onHisToes) * Math.max(this.standing.L.firmly, this.standing.R.firmly);
  }

  /** Where a round part of him is on the stage. */
  placed(part: BodyPart): Capsule {
    let there = this.found.get(part);
    if (!there) this.found.set(part, (there = this.find(part)));
    return there;
  }

  private find({ bone, from, to, fromRadius, toRadius }: BodyPart): Capsule {
    const joint = this.joints.get(carrierOf(bone))!;
    const scale = this.scaleOf(joint);
    return { from: listed(this.onStage(joint, from)), to: listed(this.onStage(joint, to)), fromRadius: fromRadius * scale, toRadius: toRadius * scale };
  }

  whereIs({ bone, at }: Spot): Vector3 {
    return this.onStage(this.joints.get(carrierOf(bone))!, at);
  }

  /** The place on a bone that is there on the stage now. */
  spotAt(bone: BodyBone, at: Vector3): Spot {
    const joint = this.joints.get(carrierOf(bone))!;
    const local = at.clone().sub(joint.at).applyQuaternion(joint.faces.clone().invert()).divideScalar(this.scaleOf(joint)).add(BIND[joint.bone]);
    return { bone, at: local.toArray() };
  }

  /** Which way on the stage something is that is fixed to a bone, and in the bind pose the other way round. */
  wayOf(bone: BodyBone, inBind: Vec3): Vector3 {
    return new Vector3(...inBind).applyQuaternion(this.joints.get(carrierOf(bone))!.faces);
  }

  inBind(bone: BodyBone, way: Vector3): Vec3 {
    return way.clone().applyQuaternion(this.joints.get(carrierOf(bone))!.faces.clone().invert()).toArray();
  }

  /** Only his head is as big on every man. */
  private scaleOf({ bone }: Joint): number {
    return bone === 'head' ? 1 : this.stature;
  }

  private onStage(joint: Joint, at: Vec3): Vector3 {
    return new Vector3(...at).sub(BIND[joint.bone]).multiplyScalar(this.scaleOf(joint)).applyQuaternion(joint.faces).add(joint.at);
  }

  /** How far a push of one unit, at `at` on that bone and going `way`, takes that place. `push` does it. His head, arms and legs give as they do, and the rest of him as his `trunk` is to. */
  yieldsTo(bone: BodyBone, at: Vector3, way: Vector3, trunk: Trunk): number {
    this.levers = [];
    let gives = 0;
    const lever = (joint: Lever['joint'], by: Vector3, how: number): void => {
      if (how <= 0) return;
      this.levers.push({ joint, by, gives: how });
      gives += how * by.lengthSq();
    };
    // Down a leg he stands on, less and less of what the rest of him does gets through.
    let through = 1;
    for (let joint: Joint | null = this.joints.get(carrierOf(bone))!; joint; joint = joint.hangsFrom) {
      const side = /^(thigh|shin|foot|toes)/.test(joint.bone) ? (joint.bone.at(-1) as Side) : null;
      const firmly = side ? this.standing[side].firmly : 0;
      if (side && joint.bone.startsWith('thigh') && firmly > 0) through = 1 - firmly * this.downTheLeg(side, at);
      const arm = at.clone().sub(joint.at);
      const by = arm.cross(way);
      const bends = BENDS[joint.bone];
      const isTrunk = IN_HIS_TRUNK.test(joint.bone) || this.isBraced(joint.bone);
      const free = (isTrunk ? trunk.gives : 1) * (joint.bone.startsWith('thigh') ? 1 : 1 - firmly);
      if (bends) {
        const axis = joint.hinge!.axis.clone().applyQuaternion(joint.hangsFrom!.faces);
        const more = by.dot(axis);
        lever(joint, axis.multiplyScalar(more), canBend(joint, more, this.leastBent(joint)) ? bends.by * free : 0);
      } else {
        // All a leg he stands on can still do is swing its knee out or in.
        if (firmly > 0 && joint.bone.startsWith('thigh')) {
          const down = this.joints.get(`foot${side!}`)!.at.clone().sub(joint.at).normalize();
          by.lerp(down.multiplyScalar(by.dot(down)), firmly);
        }
        if (!side) by.multiplyScalar(through);
        lever(joint, by, canTurn(joint, by, isTrunk ? trunk.goes : 1) ? (GIVES[joint.bone]?.by ?? 0) * free : 0);
      }
    }
    const stands = /^(shin|foot|toes)/.test(bone) ? this.standing[bone.at(-1) as Side] : null;
    if (stands) lever(stands, new Vector3(0, 0, way.z), !this.canStepAside(stands, way.z) ? 0 : MAKES_ROOM.by * stands.firmly * this.downTheLeg(bone.at(-1) as Side, at));
    const { firmly } = this.standing.L.firmly > this.standing.R.firmly ? this.standing.L : this.standing.R;
    const [level, up] = [GOES.aloft + (GOES.level - GOES.aloft) * firmly, GOES.aloft + (GOES.up - GOES.aloft) * firmly];
    if (this.shift.length() >= GOES.most * trunk.goes && this.shift.dot(way) > 0) return gives;
    lever('all of him', new Vector3(way.x, 0, way.z).multiplyScalar(through), level * trunk.gives);
    lever('all of him', new Vector3(0, way.y, 0).multiplyScalar(through), up * trunk.gives);
    return gives;
  }

  /** How far a joint that only bends is bent at the least. */
  private leastBent({ bone }: Joint): number {
    return this.folded && bone === `shin${this.folded.side}` ? this.folded.by : BENDS[bone]!.least;
  }

  private isBraced(bone: BodyBone): boolean {
    return this.braces !== null && (bone === `upperArm${this.braces}` || bone === `forearm${this.braces}`);
  }

  /** How far down his leg something is, from 0 at his hip to 1 at his ankle. */
  private downTheLeg(side: Side, at: Vector3): number {
    const [hip, ankle] = [this.joints.get(`thigh${side}`)!.at, this.joints.get(`foot${side}`)!.at];
    const leg = ankle.clone().sub(hip);
    return Math.min(1, Math.max(0, at.clone().sub(hip).dot(leg) / leg.lengthSq()));
  }

  /** Pushes him by so many units there and that way, as `yieldsTo` was last asked. */
  push(units: number): void {
    for (const { joint, by, gives } of this.levers) {
      const move = by.clone().multiplyScalar(units * gives);
      if (joint === 'all of him') this.shift.add(move).clampLength(0, GOES.most);
      else if ('firmly' in joint) this.stepAside(joint, move.z);
      else if (joint.hinge) {
        const { most } = BENDS[joint.bone]!;
        const least = this.leastBent(joint);
        const { hinge } = joint;
        const more = move.dot(hinge.axis.clone().applyQuaternion(joint.hangsFrom!.faces));
        // A pose that has it further than that already keeps it there.
        hinge.more = Math.min(Math.max(most, hinge.posed), Math.max(Math.min(least, hinge.posed), hinge.posed + hinge.more + more)) - hinge.posed;
      } else this.turn(joint, move);
    }
    this.place();
  }

  /** Turns a joint about a line on the stage, as far as it goes. */
  private turn(joint: Joint, by: Vector3): void {
    const angle = by.length();
    if (angle < 1e-9) return;
    const own = by.clone().divideScalar(angle).applyQuaternion(joint.faces.clone().invert());
    joint.turned.multiply(TURN.setFromAxisAngle(own, angle)).normalize();
    const { most } = GIVES[joint.bone]!;
    const far = joint.turned.angleTo(IDENTITY);
    if (far > most) joint.turned.slerp(IDENTITY, 1 - most / far);
  }

  /** Turns a joint `share` of the way to where it is turned `by` out of the pose, about a line on the stage. */
  lean(bone: BodyBone, by: Vector3, share: number): void {
    const joint = this.joints.get(bone)!;
    const own = by.clone().applyQuaternion(joint.faces.clone().invert());
    const angle = own.length();
    const wanted = new Quaternion().setFromAxisAngle(own.divideScalar(angle || 1), angle);
    joint.turned.slerp(wanted, share);
  }

  /** Puts his rig the way he is now. */
  show({ bones }: Rig, toStage: Matrix4): void {
    const back = this.heading.clone().invert();
    for (const { bone, hangsFrom, faces } of this.inOrder) {
      if (bone === 'hips') bones.hips.quaternion.copy(back).multiply(faces);
      else bones[bone].quaternion.copy(hangsFrom!.faces).invert().multiply(faces);
    }
    bones.hips.position.copy(this.joints.get('hips')!.at).applyMatrix4(toStage.clone().invert());
  }
}

/** How far from a joint the far end of what hangs on it can be, in metres. */
const REACHES: Partial<Record<BodyBone, number>> = { hips: 0.9, spine: 0.7, belly: 0.6, chest: 0.6, upperArmL: 0.65, upperArmR: 0.65, forearmL: 0.35, forearmR: 0.35, thighL: 0.95, thighR: 0.95, shinL: 0.5, shinR: 0.5 };

/** `toArray` is several times slower. */
const listed = ({ x, y, z }: Vector3): Vec3 => [x, y, z];

const headingOf = (toStage: Matrix4): Quaternion => {
  const heading = new Quaternion();
  toStage.decompose(new Vector3(), heading, new Vector3());
  return heading;
};

const standingStill = (): Standing => ({ firmly: 0, isOnItsWay: false, ankle: new Vector3(), turned: new Quaternion(), up: 0, aside: 0, was: 0 });

const TURN = new Quaternion();
const BIND = Object.fromEntries((Object.keys(BIND_JOINTS) as BodyBone[]).map((bone) => [bone, new Vector3(...BIND_JOINTS[bone])])) as Record<BodyBone, Vector3>;
