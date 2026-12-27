import { Matrix4, Quaternion, Vector3 } from 'three';
import type { Capsule } from '../../geometry/capsule';
import { clamp, smoothstep, type Vec3 } from '../../geometry/sdf';
import type { BodyPart } from '../body/body-part';
import type { Rig } from '../rig/rig';
import { BIND_JOINTS, PARENT_OF, SIDES, type BodyBone, type Side } from '../rig/skeleton';

/*
 * A man's joints on the stage, and how far each has been moved out of the pose he was put in. His bones keep their length, his elbows and
 * knees only bend the way they do, and a foot that stands stays where it stands: his hip and his knee make up for whatever the rest of him does.
 */

/** How readily each joint gives, next to the others, and how far it may be turned out of the pose at the most, in radians. */
const GIVES: Partial<Record<BodyBone, { by: number; most: number }>> = {
  hips: { by: 0.05, most: 0.45 }, spine: { by: 0.06, most: 0.25 }, belly: { by: 0.06, most: 0.25 }, chest: { by: 0.06, most: 0.25 }, neck: { by: 0.5, most: 0.55 }, head: { by: 0.25, most: 0.45 },
  clavicleL: { by: 0.05, most: 0.25 }, clavicleR: { by: 0.05, most: 0.25 }, upperArmL: { by: 1, most: 1.7 }, upperArmR: { by: 1, most: 1.7 }, handL: { by: 0.2, most: 0.5 }, handR: { by: 0.2, most: 0.5 },
  thighL: { by: 1, most: 1.4 }, thighR: { by: 1, most: 1.4 }, footL: { by: 0.2, most: 0.5 }, footR: { by: 0.2, most: 0.5 },
};
/** The same for all of him going somewhere, in metres: level with the floor and up, while he stands and off his feet. */
const GOES = { level: 0.14, up: 0.03, aloft: 0.5, most: 0.4 };

/** The joints that only bend: how readily, and between which angles, in radians. */
const BENDS: Partial<Record<BodyBone, { by: number; least: number; most: number }>> = {
  forearmL: { by: 1.5, least: 0.09, most: 2.5 }, forearmR: { by: 1.5, least: 0.09, most: 2.5 }, shinL: { by: 1.5, least: 0.05, most: 2.45 }, shinR: { by: 1.5, least: 0.05, most: 2.45 },
};
/** Which way the lower half of an arm and of a leg goes as it bends, in the bind pose. */
const FOLDS = { forearm: new Vector3(0, 0, 1), shin: new Vector3(0, 0, -1) };

const IN_HIS_TRUNK = /^(hips|spine|belly|chest|clavicle)/;

/** Up to one height off the floor the ball of a foot stands on it, and from the other on that foot goes with the rest of him, in metres. */
const STANDS = { full: 0.03, none: 0.22 };
/** No more than so much of that changes in a second, or he would jerk: radians for his trunk, his thighs, the rest of his limbs and what bends in them, and metres for all of him. */
const CHANGES = { trunk: 8, thighs: 30, limbs: 34, bends: 34, goes: 4 };
/** A foot that stands doesn't slide, but it can stand a little further towards the camera or away from it, where the other man's is: how readily, and how far at the most, in metres. */
const MAKES_ROOM = { by: 0.4, most: 0.09 };
/** How much of his leg he can stretch at the most. */
const STRETCHES = 0.997;

/** Every bone that carries something hard, each after what it hangs from. */
const BONES = (Object.keys(PARENT_OF) as BodyBone[]).filter((bone) => bone !== 'paunch' && bone !== 'breast');
/** What is soft goes with the bone it is on. */
const carrierOf = (bone: BodyBone): BodyBone => (bone === 'paunch' ? 'belly' : bone === 'breast' ? 'chest' : bone);

interface Joint {
  bone: BodyBone;
  hangsFrom: Joint | null;
  /** From there, in the bind pose, as big as he is. */
  offset: Vector3;
  /** How the pose has it turned against that, and how much further it is turned here. */
  posed: Quaternion;
  turned: Quaternion;
  /** The same in the last picture. */
  wasTurned: Quaternion;
  /** About what it bends, if it only does that, how far the pose has it bent, and how much further it is here, and was in the last picture. */
  hinge: { axis: Vector3; posed: number; more: number; was: number } | null;
  /** Where it is on the stage, and how it is turned there. */
  at: Vector3;
  faces: Quaternion;
}

/** How a foot stands: how firmly, from 0 to 1, where its ankle has to stay for that, and how it has to stay turned. */
interface Standing {
  firmly: number;
  ankle: Vector3;
  turned: Quaternion;
  /** How far it makes room for the other man's, towards the camera, in metres. */
  aside: number;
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
  private readonly joints = new Map<BodyBone, Joint>();
  private readonly inOrder: readonly Joint[];
  private readonly standing: Record<Side, Standing> = { L: standingStill(), R: standingStill() };
  /** How far all of him has been moved, in metres on the stage. */
  private readonly shift = new Vector3();
  private readonly wasShifted = new Vector3();
  /** How the space he moves about in is turned on the stage, and where the pose has his hips. */
  private readonly heading = new Quaternion();
  private readonly hips = new Vector3();
  private readonly stature: number;
  private levers: Lever[] = [];
  /** An arm he goes in behind: it is as firm as his trunk. */
  braces: Side | null = null;
  /** A leg he doesn't get to open, how far it stays bent for that, in radians, and whether the pose has opened it by now. */
  folded: { side: Side; by: number; wouldBeOpen: boolean } | null = null;
  /** How far he is up on his toes, in radians that his heels are off the floor. */
  onHisToes = 0;

  constructor(rig: Rig) {
    this.stature = rig.stature;
    for (const bone of BONES) {
      const parent = PARENT_OF[bone];
      const hangsFrom = parent ? this.joints.get(parent)! : null;
      const offset = new Vector3(...BIND_JOINTS[bone]);
      if (parent) offset.sub(new Vector3(...BIND_JOINTS[parent])).multiplyScalar(this.stature);
      this.joints.set(bone, { bone, hangsFrom, offset, posed: new Quaternion(), turned: new Quaternion(), wasTurned: new Quaternion(), hinge: BENDS[bone] ? { axis: hingeOf(bone), posed: 0, more: 0, was: 0 } : null, at: new Vector3(), faces: new Quaternion() });
    }
    this.inOrder = [...this.joints.values()];
  }

  /** Whether anything of him is out of the pose. */
  get isMoved(): boolean {
    return this.onHisToes > 1e-3 || this.shift.length() > 1e-4 || this.inOrder.some(({ turned, hinge }) => 1 - Math.abs(turned.w) > 1e-7 || Math.abs(hinge?.more ?? 0) > 1e-3);
  }

  /** Takes in how his rig is posed, `share` of the way there from how it was, and `toStage` takes that to the stage. What he has been moved by stays. */
  pose({ bones }: Rig, toStage: Matrix4, share: number): void {
    this.heading.slerp(headingOf(toStage), share);
    this.hips.lerp(bones.hips.position.clone().applyMatrix4(toStage), share);
    for (const { bone, posed } of this.inOrder) posed.slerp(bones[bone].quaternion, share);
    for (const { hinge, posed } of this.inOrder) if (hinge) hinge.posed = 2 * Math.atan2(new Vector3(posed.x, posed.y, posed.z).dot(hinge.axis), posed.w);
    this.stand();
  }

  /** How far the furthest of his joints is from where it would be with his rig posed like that, in metres: as good as, going by what each joint turns and what hangs on it. */
  furthestFrom({ bones }: Rig, toStage: Matrix4): number {
    const goes = bones.hips.position.clone().applyMatrix4(toStage).distanceTo(this.hips) + this.heading.angleTo(headingOf(toStage)) * REACHES.hips!;
    return this.inOrder.reduce((sum, { bone, posed }) => Math.max(sum, goes + posed.angleTo(bones[bone].quaternion) * (REACHES[bone] ?? 0)), 0);
  }

  /** Where each foot stands goes by the pose alone. */
  private stand(): void {
    const moved = this.inOrder.map(({ turned, hinge }) => ({ turned: turned.clone(), more: hinge?.more ?? 0 }));
    const shift = this.shift.clone();
    const asides = SIDES.map((side) => this.standing[side].aside);
    this.reset();
    for (const side of SIDES) this.standing[side].firmly = 0;
    this.place();
    for (const side of SIDES) {
      const [foot, toes] = [this.joints.get(`foot${side}`)!, this.joints.get(`toes${side}`)!];
      const height = toes.at.y - BIND_JOINTS.toesL[1] * this.stature;
      Object.assign(this.standing[side], { firmly: 1 - smoothstep(STANDS.full, STANDS.none, height), ankle: foot.at.clone(), turned: foot.faces.clone() });
    }
    this.shift.copy(shift);
    SIDES.forEach((side, i) => (this.standing[side].aside = asides[i]!));
    this.inOrder.forEach((joint, i) => {
      joint.turned.copy(moved[i]!.turned);
      if (joint.hinge) joint.hinge.more = moved[i]!.more;
    });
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

  /** How far he is out of the pose now is how far he was in the last picture. */
  remember(): void {
    this.wasShifted.copy(this.shift);
    for (const { turned, wasTurned, hinge } of this.inOrder) {
      wasTurned.copy(turned);
      if (hinge) hinge.was = hinge.more;
    }
  }

  /** Has none of how far he is out of the pose change faster than a body does in so many seconds. */
  ease(seconds: number): void {
    this.shift.sub(this.wasShifted).clampLength(0, CHANGES.goes * seconds).add(this.wasShifted);
    for (const { bone, turned, wasTurned, hinge } of this.inOrder) {
      const most = CHANGES[IN_HIS_TRUNK.test(bone) ? 'trunk' : bone.startsWith('thigh') ? 'thighs' : 'limbs'] * seconds;
      turned.copy(wasTurned.rotateTowards(turned, most));
      if (hinge) hinge.more = hinge.was + clamp(hinge.more - hinge.was, -CHANGES.bends * seconds, CHANGES.bends * seconds);
    }
    // However fast the pose opens that leg, it is seen to stay as it is.
    this.stayFolded();
    this.place();
  }

  /** Lets him go back towards the pose, `share` of the way. */
  relax(share: number): void {
    this.shift.multiplyScalar(1 - share);
    for (const side of SIDES) this.standing[side].aside *= 1 - share;
    for (const { turned, hinge } of this.inOrder) {
      turned.slerp(IDENTITY, share);
      if (hinge) hinge.more *= 1 - share;
    }
    this.stayFolded();
  }

  private stayFolded(): void {
    if (!this.folded) return;
    const { side, by } = this.folded;
    const hinge = this.joints.get(`shin${side}`)!.hinge!;
    if (hinge.posed < by) hinge.more = by - hinge.posed;
  }

  /** How far a leg is bent, in radians, and how far the pose has it. */
  bendOf(side: Side): { now: number; posed: number } {
    const { posed, more } = this.joints.get(`shin${side}`)!.hinge!;
    return { now: posed + more, posed };
  }

  /** Works out where every joint is now. */
  place(): void {
    for (const joint of this.inOrder) {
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
    const { firmly } = this.standing[side];
    if (firmly === 0) return;
    const { ankle, turned } = this.onTiptoe(side);
    const [thigh, shin, foot] = [this.joints.get(`thigh${side}`)!, this.joints.get(`shin${side}`)!, this.joints.get(`foot${side}`)!];
    const wanted = foot.at.clone().lerp(ankle, firmly);
    const [upper, lower] = [shin.offset.length(), foot.offset.length()];
    const reach = wanted.clone().sub(thigh.at);
    const far = Math.min(reach.length(), (upper + lower) * STRETCHES);
    const ahead = reach.normalize();
    const hinge = shin.hinge!.axis.clone().applyQuaternion(thigh.faces);
    const across = hinge.clone().addScaledVector(ahead, -hinge.dot(ahead)).normalize();
    const cos = Math.min(1, (upper * upper + far * far - lower * lower) / (2 * upper * far));
    // It bends about the same line as before: that is the way his knee already points.
    const knee = ahead.clone().applyAxisAngle(across, -Math.acos(cos)).multiplyScalar(upper).add(thigh.at);
    const end = ahead.multiplyScalar(far).add(thigh.at);
    turnTo(thigh.faces, shin.at.clone().sub(thigh.at), hinge, knee.clone().sub(thigh.at), across);
    turnTo(shin.faces, foot.at.clone().sub(shin.at), hinge, end.clone().sub(knee), across);
    shin.at.copy(knee);
    foot.at.copy(end);
    foot.faces.slerp(turned, firmly);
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
  placed({ bone, from, to, fromRadius, toRadius }: BodyPart): Capsule {
    const joint = this.joints.get(carrierOf(bone))!;
    const scale = this.scaleOf(joint);
    return { from: this.onStage(joint, from).toArray(), to: this.onStage(joint, to).toArray(), fromRadius: fromRadius * scale, toRadius: toRadius * scale };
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
    if (stands) lever(stands, new Vector3(0, 0, way.z), MAKES_ROOM.by * stands.firmly * this.downTheLeg(bone.at(-1) as Side, at));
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
      else if ('firmly' in joint) joint.aside = clamp(joint.aside + move.z, -MAKES_ROOM.most, MAKES_ROOM.most);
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

/** Whether a joint isn't bent as far as it goes already. */
function canBend({ bone, hinge }: Joint, more: number, least: number): boolean {
  const { most } = BENDS[bone]!;
  const bent = hinge!.posed + hinge!.more;
  return more > 0 ? bent < most - 1e-3 : bent > least + 1e-3;
}

/** Whether a joint isn't turned that way already by `share` of as far as it goes. */
function canTurn({ bone, turned, faces }: Joint, by: Vector3, share: number): boolean {
  const most = (GIVES[bone]?.most ?? 0) * share;
  if (turned.angleTo(IDENTITY) < most - 1e-3) return true;
  const out = new Vector3(turned.x, turned.y, turned.z).multiplyScalar(Math.sign(turned.w)).applyQuaternion(faces);
  return out.dot(by) < 0;
}

/** How far from a joint the far end of what hangs on it can be, in metres. */
const REACHES: Partial<Record<BodyBone, number>> = { hips: 0.9, spine: 0.7, belly: 0.6, chest: 0.6, upperArmL: 0.65, upperArmR: 0.65, forearmL: 0.35, forearmR: 0.35, thighL: 0.95, thighR: 0.95, shinL: 0.5, shinR: 0.5 };

const headingOf = (toStage: Matrix4): Quaternion => {
  const heading = new Quaternion();
  toStage.decompose(new Vector3(), heading, new Vector3());
  return heading;
};

const standingStill = (): Standing => ({ firmly: 0, ankle: new Vector3(), turned: new Quaternion(), aside: 0 });

const IDENTITY = new Quaternion();
const TURN = new Quaternion();
const BIND = Object.fromEntries((Object.keys(BIND_JOINTS) as BodyBone[]).map((bone) => [bone, new Vector3(...BIND_JOINTS[bone])])) as Record<BodyBone, Vector3>;

/** The line a lower arm or a shin turns about: the rig folds them about the same one. */
function hingeOf(bone: BodyBone): Vector3 {
  const upper = PARENT_OF[bone]!;
  const down = new Vector3(...BIND_JOINTS[bone]).sub(new Vector3(...BIND_JOINTS[upper])).normalize();
  return down.cross(bone.startsWith('shin') ? FOLDS.shin : FOLDS.forearm).normalize();
}

/** Turns something that points one way, with its hinge along one line, to point another, with its hinge along another. */
function turnTo(faces: Quaternion, pointed: Vector3, hinge: Vector3, points: Vector3, across: Vector3): void {
  faces.premultiply(frameOf(points, across).multiply(frameOf(pointed, hinge).invert()));
}

function frameOf(points: Vector3, hinge: Vector3): Quaternion {
  const ahead = points.clone().normalize();
  const across = hinge.clone().addScaledVector(ahead, -hinge.dot(ahead)).normalize();
  return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(ahead, across, new Vector3().crossVectors(ahead, across)));
}
