import { Euler, Matrix4, Quaternion, Vector3, type Object3D } from 'three';
import type { Vec3 } from '../../geometry/sdf';
import { bladeFollowing, pointArm } from './arm';
import type { Pose } from './pose';
import {
  BIND_JOINTS, BONE_NAMES, FINGERS, PHALANGES, SIDES, bindHandFrame, createBones,
  type BodyBone, type BoneMap, type BoneName, type Finger, type FingerPoints, type HandFrame, type Side,
} from './skeleton';

/** How much of a wrist's twist the forearm takes up, so a sleeve turns gradually. */
const FOREARM_TWIST_SHARE = 0.6;
/** A limb eases towards almost straight: close to full stretch it falls ever further short, so its joint never snaps open. */
const STRETCH = { from: 0.97, to: 0.997 };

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

  constructor(fingers: Record<Side, FingerPoints>, private readonly sip: Sip, private readonly lettingGo: FingerTurns) {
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
    this.poseGuardingArm(pose);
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

  /** Where the middle of his belly would be if it never lagged behind him. */
  restingPaunch(): Vector3 {
    return new Vector3(...BIND_JOINTS.paunch).sub(new Vector3(...BIND_JOINTS.belly)).applyMatrix4(this.placement('belly'));
  }

  /** Moves it off that by `swing`, in character space. */
  swingPaunch(swing: Vector3): void {
    const { paunch } = this.bones;
    const upright = new Quaternion().setFromRotationMatrix(this.placement('belly')).invert();
    paunch.position.set(...BIND_JOINTS.paunch).sub(new Vector3(...BIND_JOINTS.belly)).add(swing.clone().applyQuaternion(upright));
  }

  private poseTrunk(pose: Pose): void {
    const { hips, spine, belly, chest, neck, head } = this.bones;
    hips.position.set(...pose.hips);
    hips.quaternion.setFromEuler(euler(pose.hipsTurn));
    spine.quaternion.setFromEuler(euler(pose.torsoTurn, 0.3));
    belly.quaternion.setFromEuler(euler(pose.torsoTurn, 0.35));
    chest.quaternion.setFromEuler(euler(pose.torsoTurn, 0.35));
    neck.quaternion.setFromEuler(euler(pose.neckTurn));
    head.quaternion.setFromEuler(euler(pose.headTurn));
  }

  private poseGuardingArm(pose: Pose): void {
    this.poseShoulder('L', pose.shoulderL);
    const { wrist, knuckles, back } = this.guardingHand(pose);
    const lowerRotation = this.reachLimb(this.arms.L, wrist, new Vector3(...pose.elbowL));
    this.poseHand('L', lowerRotation, knuckles, back);
  }

  /** Where the pose has the left hand, drawn towards the place where what it holds meets his lips. */
  private guardingHand({ wristL, knucklesL, backL, stickToLips: [share] }: Pose) {
    const wrist = new Vector3(...wristL);
    const knuckles = new Vector3(...knucklesL).normalize();
    const back = new Vector3(...backL).normalize();
    if (share > 0) {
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

  private poseLeg(pose: Pose, side: Side): void {
    const [lift, turn, kneeDrift] = pose[`footTurn${side}`];
    const heading = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), turn);
    const foot = heading.clone().multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), lift));
    const ankleFromBall = new Vector3(...BIND_JOINTS[`foot${side}`]).sub(new Vector3(...BIND_JOINTS[`toes${side}`]));
    const ankle = ankleFromBall.applyQuaternion(foot).add(new Vector3(...pose[`foot${side}`]));
    ankle.y += BALL_HEIGHT;
    const knee = new Vector3(0, 0, 1).applyQuaternion(heading).add(new Vector3(kneeDrift, 0, 0));
    const lowerRotation = this.reachLimb(this.legs[side], ankle, knee);
    this.bones[`foot${side}`].quaternion.copy(lowerRotation.invert().multiply(foot));
    this.bones[`toes${side}`].quaternion.setFromAxisAngle(new Vector3(1, 0, 0), -lift);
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
