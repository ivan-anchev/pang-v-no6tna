import { Euler, Matrix4, Quaternion, Vector3, type Object3D } from 'three';
import { smoothstep, type Vec3 } from '../../geometry/sdf';
import { bladeFollowing, pointArm } from './arm';
import type { Pose } from './pose';
import {
  BIND_JOINTS, BONE_NAMES, FINGERS, PHALANGES, SIDES, bindHandFrame, createBones,
  type BodyBone, type BoneMap, type BoneName, type Finger, type FingerPoints, type HandFrame, type Side, type SoftBone,
} from './skeleton';

/** How much of a wrist's twist the forearm takes up, so a sleeve turns gradually. */
const FOREARM_TWIST_SHARE = 0.6;
/** A limb eases towards almost straight: close to full stretch it falls ever further short, so its joint never snaps open. */
const STRETCH = { from: 0.97, to: 0.997 };

/** How far short of that his legs are kept, by letting his hips down, and over how many metres that sets in. */
const LEG_REACH = { share: 0.975, softness: 0.03 };

/** Up to one height off the floor a foot holds his hips down that way, and from the other on it swings freely, in metres. */
const HOLDS_HIM_DOWN = { full: 0.05, none: 0.9 };

/** How far his belly lets him fold forwards, hips and trunk together, in radians, and over how much that sets in. */
const FOLD = { most: 0.78, softness: 0.06 };

/** Up to one heel lift his toes stay flat on the floor, and from the other on they are in line with the foot, in radians. */
const TOES = { flatUpTo: 0.9, pointFrom: 1.7 };

/** Sole of the shoe below the ball-of-foot joint. */
const BALL_HEIGHT = 0.03;

/** How he holds something to his lips, all as in the bind pose: where its end is in his left hand, his lips, and how the hand is turned then. */
export interface Sip {
  tip: Vec3;
  lips: Vec3;
  knuckles: Vec3;
  back: Vec3;
}

/** How far each phalanx turns against the one before it when a hand lets go, from the knuckle out. */
export type FingerTurns = Record<Finger, readonly [Quaternion, Quaternion, Quaternion]>;

interface Limb {
  /** What the limb hangs from. */
  parent: BodyBone;
  upper: BodyBone;
  lower: BodyBone;
  upperLength: number;
  lowerLength: number;
  /** Bind frames of the two segments, built from their direction and the hinge axis. */
  upperBind: Quaternion;
  lowerBind: Quaternion;
}

/**
 * Drives the skeleton from poses. The trunk and the punching arm are one chain turned joint by joint;
 * the legs and the guarding arm reach for targets with two-bone IK.
 */
export class Rig {
  readonly bones: BoneMap;
  private readonly arms: Record<Side, Limb>;
  private readonly legs: Record<Side, Limb>;
  private readonly handBind: Record<Side, Quaternion>;
  private readonly bindInverses: Record<BoneName, Matrix4>;

  /** Without `sip` he has nothing to bring to his lips. */
  constructor(fingers: Record<Side, FingerPoints>, private readonly lettingGo: FingerTurns, private readonly sip?: Sip) {
    this.bones = createBones(fingers);
    this.arms = {
      L: createLimb('clavicleL', 'upperArmL', 'forearmL', 'handL', new Vector3(0, 0, 1)),
      R: createLimb('clavicleR', 'upperArmR', 'forearmR', 'handR', new Vector3(0, 0, 1)),
    };
    this.legs = {
      L: createLimb('hips', 'thighL', 'shinL', 'footL', new Vector3(0, 0, -1)),
      R: createLimb('hips', 'thighR', 'shinR', 'footR', new Vector3(0, 0, -1)),
    };
    this.bindInverses = Object.fromEntries(
      BONE_NAMES.map((name) => [name, this.placement(name).invert()]),
    ) as Record<BoneName, Matrix4>;
    this.handBind = { L: handRotation(bindHandFrame('L')), R: handRotation(bindHandFrame('R')) };
  }

  get root() {
    return this.bones.hips;
  }

  apply(pose: Pose): void {
    this.poseTrunk(pose);
    const sunk = this.beyondHisLegs(pose);
    this.bones.hips.position.y -= sunk;
    this.poseGuardingArm(pose, sunk);
    this.posePunchingArm(pose);
    for (const side of SIDES) this.poseLeg(pose, side);
  }

  /** Bind-to-pose matrices in character space, in bone index order. */
  skinMatrices(): Matrix4[] {
    return BONE_NAMES.map((name) => this.placement(name).multiply(this.bindInverses[name]));
  }

  /** Where a bone sits in character space, wherever the character itself has been put. */
  placement(name: BoneName): Matrix4 {
    const placement = new Matrix4();
    for (let bone = this.bones[name] as Object3D; ; bone = bone.parent!) {
      bone.updateMatrix();
      placement.premultiply(bone.matrix);
      if (bone === this.root) return placement;
    }
  }

  /** Where the middle of something soft would be if it never lagged behind him. */
  resting(bone: SoftBone): Vector3 {
    return offsetFrom(CARRIED_BY[bone], bone).applyMatrix4(this.placement(CARRIED_BY[bone]));
  }

  /** Moves it off that by `swing`, in character space. */
  swing(bone: SoftBone, swing: Vector3): void {
    const upright = new Quaternion().setFromRotationMatrix(this.placement(CARRIED_BY[bone])).invert();
    this.bones[bone].position.copy(offsetFrom(CARRIED_BY[bone], bone)).add(swing.clone().applyQuaternion(upright));
  }

  private poseTrunk(pose: Pose): void {
    const { hips, spine, belly, chest, neck, head } = this.bones;
    hips.position.set(...pose.hips);
    hips.quaternion.setFromEuler(euler(pose.hipsTurn));
    const [pitch, yaw, roll] = pose.torsoTurn;
    const bend: Vec3 = [pitch - softExcess(pose.hipsTurn[0] + pitch - FOLD.most, FOLD.softness), yaw, roll];
    spine.quaternion.setFromEuler(euler(bend, 0.3));
    belly.quaternion.setFromEuler(euler(bend, 0.35));
    chest.quaternion.setFromEuler(euler(bend, 0.35));
    neck.quaternion.setFromEuler(euler(pose.neckTurn));
    head.quaternion.setFromEuler(euler(pose.headTurn));
  }

  /** How much too high his hips are for the feet he stands on to be where they should. One in the air doesn't hold him down. */
  private beyondHisLegs(pose: Pose): number {
    const over = SIDES.map((side) => {
      const { upper, upperLength, lowerLength } = this.legs[side];
      const hip = new Vector3().setFromMatrixPosition(this.placement(upper));
      const ankle = this.footPlacement(pose, side).ankle;
      const reach = (upperLength + lowerLength) * LEG_REACH.share;
      const sideways = Math.min(Math.hypot(hip.x - ankle.x, hip.z - ankle.z), reach * 0.95);
      const holds = smoothstep(HOLDS_HIM_DOWN.none, HOLDS_HIM_DOWN.full, pose[`foot${side}`][1]);
      return holds * softExcess(hip.y - ankle.y - Math.sqrt(reach ** 2 - sideways ** 2), LEG_REACH.softness);
    });
    return Math.max(...over);
  }

  /** `sunk` is how far his trunk is below where the pose has it. */
  private poseGuardingArm(pose: Pose, sunk: number): void {
    this.poseShoulder('L', pose.shoulderL);
    const { wrist, knuckles, back } = this.guardingHand(pose, sunk);
    const lowerRotation = this.reachLimb(this.arms.L, wrist, new Vector3(...pose.elbowL));
    this.poseHand('L', lowerRotation, knuckles, back);
  }

  /** Where the pose has the left hand, drawn towards the place where what it holds meets his lips. */
  private guardingHand({ wristL: [x, y, z], knucklesL, backL, stickToLips: [share] }: Pose, sunk: number) {
    const wrist = new Vector3(x, y - sunk, z);
    const knuckles = new Vector3(...knucklesL).normalize();
    const back = new Vector3(...backL).normalize();
    if (this.sip && share > 0) {
      const head = this.placement('head').multiply(this.bindInverses.head);
      knuckles.lerp(new Vector3(...this.sip.knuckles).transformDirection(head), share).normalize();
      back.lerp(new Vector3(...this.sip.back).transformDirection(head), share).normalize();
      const tipFromWrist = new Vector3(...this.sip.tip).sub(new Vector3(...BIND_JOINTS.handL)).applyQuaternion(this.handTurn('L', knuckles, back));
      wrist.lerp(new Vector3(...this.sip.lips).applyMatrix4(head).sub(tipFromWrist), share);
    }
    return { wrist, knuckles, back };
  }

  private posePunchingArm(pose: Pose): void {
    const [raise, forward] = bladeFollowing(pose);
    this.poseShoulder('R', [pose.shoulderR[0] + raise, pose.shoulderR[1] + forward, 0]);
    const chest = new Quaternion().setFromRotationMatrix(this.placement('chest'));
    const { upper, lower, hinge, knuckles, back } = pointArm(pose);
    for (const direction of [upper, lower, hinge, knuckles, back]) direction.applyQuaternion(chest);
    this.poseHand('R', this.pointLimb(this.arms.R, upper, lower, hinge), knuckles, back);
    this.openFist(pose.openR[0]);
  }

  private openFist(share: number): void {
    for (const finger of FINGERS)
      for (const phalanx of PHALANGES) this.bones[`${finger}${phalanx}R`].quaternion.identity().slerp(this.lettingGo[finger][phalanx - 1]!, share);
  }

  private poseShoulder(side: Side, [raise, forward]: Vec3): void {
    const mirror = side === 'L' ? 1 : -1;
    this.bones[`clavicle${side}`].quaternion.setFromEuler(new Euler(0, -forward * mirror, raise * mirror, 'YZX'));
  }

  private poseHand(side: Side, forearm: Quaternion, out: Vector3, towardsBack: Vector3): void {
    const hand = this.handTurn(side, out, towardsBack);
    const relative = forearm.clone().invert().multiply(hand);
    const twist = twistAbout(relative, bindHandFrame(side).out);
    const forearmShare = new Quaternion().slerp(twist, FOREARM_TWIST_SHARE);
    this.bones[`wristTwist${side}`].quaternion.copy(forearmShare);
    this.bones[`hand${side}`].quaternion.copy(forearmShare.clone().invert().multiply(relative));
  }

  /** How far a hand has turned from its bind pose when it points these ways. */
  private handTurn(side: Side, out: Vector3, towardsBack: Vector3): Quaternion {
    const back = towardsBack.clone().addScaledVector(out, -towardsBack.dot(out)).normalize();
    return handRotation({ out, back }).multiply(this.handBind[side].clone().invert());
  }

  /** Which way a foot points, how it is turned, and where that puts the ankle over it. */
  private footPlacement(pose: Pose, side: Side) {
    const [lift, turn] = pose[`footTurn${side}`];
    const heading = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), turn);
    const foot = heading.clone().multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), lift));
    const ankleFromBall = new Vector3(...BIND_JOINTS[`foot${side}`]).sub(new Vector3(...BIND_JOINTS[`toes${side}`]));
    const ankle = ankleFromBall.applyQuaternion(foot).add(new Vector3(...pose[`foot${side}`]));
    ankle.y += BALL_HEIGHT;
    return { heading, foot, ankle };
  }

  private poseLeg(pose: Pose, side: Side): void {
    const [lift, , kneeDrift] = pose[`footTurn${side}`];
    const { heading, foot, ankle } = this.footPlacement(pose, side);
    const hip = new Vector3().setFromMatrixPosition(this.placement(this.legs[side].upper));
    // His knee points ahead of him under a leg he stands on, and swings up or back with the leg.
    const swing = new Quaternion().setFromUnitVectors(new Vector3(0, -1, 0), ankle.clone().sub(hip).normalize());
    const knee = new Vector3(0, 0, 1).applyQuaternion(heading).add(new Vector3(kneeDrift, 0, 0)).applyQuaternion(swing);
    const lowerRotation = this.reachLimb(this.legs[side], ankle, knee);
    this.bones[`foot${side}`].quaternion.copy(lowerRotation.invert().multiply(foot));
    this.bones[`toes${side}`].quaternion.setFromAxisAngle(new Vector3(1, 0, 0), -toeBend(lift));
  }

  /** Points the limb at the target with its middle joint towards `pole`; returns the lower segment's rotation. */
  private reachLimb(limb: Limb, target: Vector3, pole: Vector3): Quaternion {
    const start = new Vector3().setFromMatrixPosition(this.placement(limb.upper));
    const { upperLength: a, lowerLength: b } = limb;
    const toTarget = target.clone().sub(start);
    const reach = easedReach(toTarget.length() / (a + b)) * (a + b);
    const direction = toTarget.normalize();
    const side = pole.clone().addScaledVector(direction, -pole.dot(direction)).normalize();
    const cos = (a * a + reach * reach - b * b) / (2 * a * reach);
    const sin = Math.sqrt(Math.max(0, 1 - cos * cos));
    const upperDirection = direction.clone().multiplyScalar(cos).addScaledVector(side, sin);
    const middle = start.clone().addScaledVector(upperDirection, a);
    const lowerDirection = start.clone().addScaledVector(direction, reach).sub(middle).normalize();
    // The hinge axis is where the bind pose has it: across the limb, square to both segments.
    const hinge = new Vector3().crossVectors(direction, side).multiplyScalar(-1).normalize();
    return this.pointLimb(limb, upperDirection, lowerDirection, hinge);
  }

  /** Turns both segments of a limb the given ways, folding about `hinge`; returns the lower segment's rotation. */
  private pointLimb(limb: Limb, upperDirection: Vector3, lowerDirection: Vector3, hinge: Vector3): Quaternion {
    const parentRotation = new Quaternion().setFromRotationMatrix(this.placement(limb.parent));
    const upperRotation = segmentRotation(upperDirection, hinge).multiply(limb.upperBind.clone().invert());
    const lowerRotation = segmentRotation(lowerDirection, hinge).multiply(limb.lowerBind.clone().invert());
    this.bones[limb.upper].quaternion.copy(parentRotation.invert().multiply(upperRotation));
    this.bones[limb.lower].quaternion.copy(upperRotation.invert().multiply(lowerRotation));
    return lowerRotation;
  }
}

const CARRIED_BY = { paunch: 'belly', breast: 'chest' } as const satisfies Record<SoftBone, BodyBone>;

function offsetFrom(parent: BodyBone, bone: BodyBone): Vector3 {
  return new Vector3(...BIND_JOINTS[bone]).sub(new Vector3(...BIND_JOINTS[parent]));
}

/** How far his toes stay flat on the floor as the heel comes up. A foot turned further than that is off the floor, and points. */
function toeBend(lift: number): number {
  return lift * smoothstep(TOES.pointFrom, TOES.flatUpTo, lift);
}

/** What is above 0 of `over`, setting in smoothly around it. */
function softExcess(over: number, softness: number): number {
  return softness * Math.log1p(Math.exp(over / softness));
}

/** How far a limb goes for a target `wanted` away, both as shares of its length. */
function easedReach(wanted: number): number {
  const { from, to } = STRETCH;
  return wanted <= from ? wanted : from + (to - from) * (1 - Math.exp((from - wanted) / (to - from)));
}

function createLimb(parent: BodyBone, upper: BodyBone, lower: BodyBone, end: BodyBone, lowerBendsTowards: Vector3): Limb {
  const [a, b, c] = [upper, lower, end].map((name) => new Vector3(...BIND_JOINTS[name])) as [Vector3, Vector3, Vector3];
  const upperDirection = b.clone().sub(a);
  const lowerDirection = c.clone().sub(b);
  const upperLength = upperDirection.length();
  const lowerLength = lowerDirection.length();
  const hinge = new Vector3().crossVectors(upperDirection, lowerBendsTowards).normalize();
  return {
    parent, upper, lower, upperLength, lowerLength,
    upperBind: segmentRotation(upperDirection.normalize(), hinge),
    lowerBind: segmentRotation(lowerDirection.normalize(), hinge),
  };
}

function segmentRotation(direction: Vector3, hinge: Vector3): Quaternion {
  const across = hinge.clone().addScaledVector(direction, -hinge.dot(direction)).normalize();
  const third = new Vector3().crossVectors(direction, across);
  return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(direction, across, third));
}

/** Built from two axes only, so left and right hands both give proper rotations. */
function handRotation({ out, back }: Pick<HandFrame, 'out' | 'back'>): Quaternion {
  return segmentRotation(out, back);
}

function twistAbout(rotation: Quaternion, axis: Vector3): Quaternion {
  const along = rotation.x * axis.x + rotation.y * axis.y + rotation.z * axis.z;
  const twist = new Quaternion(axis.x * along, axis.y * along, axis.z * along, rotation.w).normalize();
  return twist.w < 0 ? new Quaternion(-twist.x, -twist.y, -twist.z, -twist.w) : twist;
}

function euler([pitch, yaw, roll]: Vec3, share = 1): Euler {
  return new Euler(pitch * share, yaw * share, roll * share, 'YXZ');
}
