import { Euler, Matrix4, Quaternion, Vector3, type Object3D } from 'three';
import { lerp, smoothstep, type Vec3 } from '../../geometry/sdf';
import { bladeFollowing, pointArm, type ArmDirections } from './arm';
import { outOfStance, type Hold, type Pose, type Posture } from './pose';
import { BENDS, softExcess, trunkBend, turnOf } from './trunk';
import {
  BIND_JOINTS, BONE_NAMES, FINGERS, PHALANGES, SIDES, bindHandFrame, createBones,
  type BodyBone, type BoneMap, type BoneName, type Finger, type FingerPoints, type HandFrame, type Side, type SoftBone,
} from './skeleton';

/** How much of a wrist's twist the forearm takes up, so a sleeve turns gradually. */
const FOREARM_TWIST_SHARE = 0.6;
/** A limb eases towards almost straight: close to full stretch it falls ever further short, so its joint never snaps open. */
const STRETCH = { from: 0.97, to: 0.997 };

/** How far short of that his legs are kept, by letting his hips down, while he is ready to go and as he stands about, and over how many metres that sets in. */
const LEG_REACH = { ready: 0.975, atEase: 0.994, softness: 0.03 };

/** How soon one of his legs decides that alone: the higher, the more abruptly it takes over from the other. */
const TAKES_OVER = 4;

/** Up to one height off the floor a foot holds his hips down that way, and from the other on it swings freely, in metres. */
const HOLDS_HIM_DOWN = { full: 0.05, none: 0.9 };

/** Up to one heel lift his toes stay flat on the floor, and from the other on they are in line with the foot, in radians. */
const TOES = { flatUpTo: 0.9, pointFrom: 1.7 };

/** How far a leg has left its stance before that foot is picked up clear of the floor, and over how many metres that sets in. */
const PICKED_UP = { from: 0.08, softness: 0.008 };

/** Where the ends of a sole are along the foot, in the bind pose. */
const SOLE = { heel: -0.075, tip: 0.165 };

/** Sole of the shoe below the ball-of-foot joint. */
const BALL_HEIGHT = 0.03;

/** How far his wrist is from the cloth he has in his fist, in metres: his knuckles just press into it. */
const FIST_ON_CLOTH = 0.115;
/** How far that fist turns from pointing straight into the other man towards where the forearm behind it comes from, from 0 to 1: a wrist only bends so far. */
const FIST_FOLLOWS_ARM = 0.75;
/** How much the weight of that arm says about which way its elbow goes, next to 1 for where the pose has it: always more, or there may be nothing left to say it. */
const ELBOW_HANGS = 1.6;

/** How much of the way his guarding hand goes along with a shoulder that is further back, or further forward, than his poses have it. */
const HAND_FOLLOWS = 0.4;

interface FootPlacement {
  /** Which way it points. */
  heading: Quaternion;
  /** How it is turned. */
  foot: Quaternion;
  /** Where that puts the ankle over it. */
  ankle: Vector3;
}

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

/** What his hands hold, if anything. */
export interface Holding {
  /** The hand that keeps guard, with whatever is in it. The other one is free to punch. */
  hand: Side;
  /** The points that stand out of that hand, as in the bind pose. */
  ends: readonly Vec3[];
  /** Without it he has nothing to bring to his lips. */
  sip?: Sip;
  /** How his fingers let go of it, and how far each has when he is so far on with what he plays with it. Without it he leaves it alone. */
  play?: { lettingGo: FingerTurns; opens: (on: number) => Partial<Record<Finger, number>> };
}

/** Something fixed to a bone, and where it is in the bind pose. */
interface Fixture {
  bone: BoneName;
  at: Vec3;
}

/** What his arms hang from. */
interface Shoulders {
  chest: Quaternion;
  /** Where his chest is. */
  place: Matrix4;
  guarding: Vector3;
  /** How far his trunk is below where the pose has it. */
  sunk: number;
}

/**
 * Drives the skeleton from poses. The trunk and the punching arm are one chain turned joint by joint;
 * the legs and the guarding arm reach for targets with two-bone IK. Poses are written for a man who guards with his left:
 * one who guards with his right does everything the other way round.
 */
export class Rig {
  readonly bones: BoneMap;
  private readonly arms: Record<Side, Limb>;
  private readonly legs: Record<Side, Limb>;
  private readonly handBind: Record<Side, Quaternion>;
  private readonly bindInverses: Record<BoneName, Matrix4>;

  /** The joints and tips of his fingers, and the ends of what he holds. */
  private readonly handled: readonly Fixture[];

  /** For a right hand, like his poses. */
  private readonly lettingGo: FingerTurns;
  /** For a left one. */
  private readonly playing: FingerTurns | undefined;

  /** `lettingGo` is for the hand that is free. All of him is posed as if he were as tall as the skeleton: whoever puts him on the stage scales him by `stature`, and only his head is kept from growing with it. */
  constructor(fingers: Record<Side, FingerPoints>, lettingGo: FingerTurns, private readonly holding: Holding, readonly stature: number) {
    this.lettingGo = holding.hand === 'L' ? lettingGo : inMirror(lettingGo);
    this.playing = holding.play && (holding.hand === 'L' ? holding.play.lettingGo : inMirror(holding.play.lettingGo));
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
    this.handled = [
      ...SIDES.flatMap((side) => FINGERS.flatMap((finger) => fingers[side][finger].map((at, i): Fixture => ({ bone: `${finger}${PHALANGES[i] ?? 3}${side}`, at })))),
      ...holding.ends.map((at): Fixture => ({ bone: `hand${holding.hand}`, at })),
    ];
    this.handBind = { L: handRotation(bindHandFrame('L')), R: handRotation(bindHandFrame('R')) };
  }

  get root() {
    return this.bones.hips;
  }

  /** The hand that keeps guard, and the foot his poses put in front. */
  get guards(): Side {
    return this.holding.hand;
  }

  /** His arms go where the posture's `arms` have them, however he stands. In a kick or a fall they stay with his chest instead. */
  apply({ pose, arms, holds, swings }: Posture): void {
    const meant = this.poseShoulders(arms);
    const shoulders = arms === pose ? meant : this.poseShoulders(pose);
    const withChest = outOfStance(arms);
    this.poseGuardingArm(arms, meant, shoulders, withChest);
    this.poseFreeArm(arms, meant.chest.clone().slerp(shoulders.chest, withChest), { holds, swings });
    for (const side of SIDES) this.poseLeg(pose, side);
    if (this.holding.hand === 'R') this.turnRound();
  }

  /** Bind-to-pose matrices in character space, in bone index order. */
  skinMatrices(): Matrix4[] {
    return BONE_NAMES.map((name) => this.carriedBy(name));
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

  /** From the bind pose to where a bone has taken what is fixed to it, in character space. */
  carriedBy(bone: BoneName): Matrix4 {
    return this.placement(bone).multiply(this.bindInverses[bone]);
  }

  /** Where the joints and tips of his fingers and the ends of what he holds are, as he is posed. */
  handsAt(): Vector3[] {
    return this.handled.map(({ bone, at }) => new Vector3(...at).applyMatrix4(this.carriedBy(bone)));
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

  /** Swaps his left for his right. The bind pose is the same on both sides. */
  private turnRound(): void {
    this.bones.hips.position.x *= -1;
    for (const name of BONE_NAMES) {
      const opposite = acrossFrom(name);
      if (opposite < name) continue;
      const [here, there] = [this.bones[name].quaternion, this.bones[opposite].quaternion];
      const turn = here.clone();
      here.copy(mirrored(there));
      there.copy(mirrored(turn));
    }
  }

  private poseShoulders(pose: Pose): Shoulders {
    this.poseTrunk(pose);
    const sunk = this.beyondHisLegs(pose);
    this.bones.hips.position.y -= sunk;
    this.poseShoulder('L', pose.shoulderL);
    const guarding = new Vector3().setFromMatrixPosition(this.placement('upperArmL'));
    const place = this.placement('chest');
    return { chest: new Quaternion().setFromRotationMatrix(place), place, guarding, sunk };
  }

  private poseTrunk(pose: Pose): void {
    const { hips, neck, head } = this.bones;
    hips.position.set(...pose.hips);
    hips.quaternion.setFromEuler(turnOf(pose.hipsTurn));
    const bend = trunkBend(pose);
    for (const [bone, share] of BENDS) this.bones[bone].quaternion.setFromEuler(turnOf(bend, share));
    neck.quaternion.setFromEuler(turnOf(pose.neckTurn));
    head.quaternion.setFromEuler(turnOf(pose.headTurn));
    head.scale.setScalar(1 / this.stature);
  }

  /** How much too high his hips are for the feet he stands on to be where they should. One in the air doesn't hold him down. */
  private beyondHisLegs(pose: Pose): number {
    const over = SIDES.map((side) => {
      const { upper, upperLength, lowerLength } = this.legs[side];
      const hip = new Vector3().setFromMatrixPosition(this.placement(upper));
      const ankle = this.footPlacement(pose, side).ankle;
      const reach = (upperLength + lowerLength) * lerp(LEG_REACH.ready, LEG_REACH.atEase, pose.knees[0]);
      const sideways = Math.min(Math.hypot(hip.x - ankle.x, hip.z - ankle.z), reach * 0.95);
      const holds = smoothstep(HOLDS_HIM_DOWN.none, HOLDS_HIM_DOWN.full, pose[`foot${side}`][1]);
      return (1 - kicking(pose, side)) * holds * softExcess(hip.y - ankle.y - Math.sqrt(reach ** 2 - sideways ** 2), LEG_REACH.softness);
    });
    // Whichever leg needs it more decides, and gives over to the other without a jerk.
    return over.reduce((sum, each) => sum + each ** TAKES_OVER, 0) ** (1 / TAKES_OVER);
  }

  /** `meant` is where the pose has his shoulders, and `now` where they are. `withChest` says how far the arm goes along with all his chest does. */
  private poseGuardingArm(pose: Pose, meant: Shoulders, now: Shoulders, withChest: number): void {
    const carried = now.guarding.clone().sub(meant.guarding).multiplyScalar(HAND_FOLLOWS).setY(-meant.sunk);
    const onChest = new Vector3(...pose.wristL).applyMatrix4(now.place.clone().multiply(meant.place.clone().invert()));
    const wrist = new Vector3(...pose.wristL).add(carried).lerp(onChest, withChest);
    const turn = new Quaternion().slerp(now.chest.clone().multiply(meant.chest.clone().invert()), withChest);
    const hand = this.guardingHand(pose, wrist, turn);
    const lowerRotation = this.reachLimb(this.arms.L, hand.wrist, new Vector3(...pose.elbowL).applyQuaternion(turn));
    this.poseHand('L', lowerRotation, hand.knuckles, hand.back);
  }

  /** The left hand at `held`, turned by `turn` from the way the pose has it, and drawn towards the place where what it holds meets his lips. */
  private guardingHand({ knucklesL, backL, stickToLips: [share] }: Pose, held: Vector3, turn: Quaternion) {
    const { sip } = this.holding;
    const wrist = held.clone();
    const knuckles = new Vector3(...knucklesL).normalize().applyQuaternion(turn);
    const back = new Vector3(...backL).normalize().applyQuaternion(turn);
    if (sip && share > 0) {
      const head = this.carriedBy('head');
      knuckles.lerp(new Vector3(...sip.knuckles).transformDirection(head), share).normalize();
      back.lerp(new Vector3(...sip.back).transformDirection(head), share).normalize();
      const tipFromWrist = new Vector3(...sip.tip).sub(new Vector3(...BIND_JOINTS.handL)).applyQuaternion(this.handTurn('L', knuckles, back));
      wrist.lerp(new Vector3(...sip.lips).applyMatrix4(head).sub(tipFromWrist), share);
    }
    return { wrist, knuckles, back };
  }

  /** Where what he holds in his free hand is, as he is posed. */
  get fist(): Vector3 {
    const side = this.holding.hand === 'L' ? 'R' : 'L';
    return new Vector3(...BIND_JOINTS[`hand${side}`]).addScaledVector(bindHandFrame(side).out, FIST_ON_CLOTH).applyMatrix4(this.carriedBy(`hand${side}`));
  }

  /** `chest` is how the pose has his chest turned. */
  private poseFreeArm(pose: Pose, chest: Quaternion, { holds, swings }: Pick<Posture, 'holds' | 'swings'>): void {
    const [raise, forward] = bladeFollowing(pose);
    this.poseShoulder('R', [pose.shoulderR[0] + raise, pose.shoulderR[1] + forward, 0]);
    const points = pointArm(pose, swings);
    for (const direction of Object.values(points)) direction.applyQuaternion(chest);
    if (holds) this.reachForHold(points, holds);
    else this.poseHand('R', this.pointLimb(this.arms.R, points.upper, points.lower, points.hinge), points.knuckles, points.back);
    this.poseFingers(pose);
  }

  /** His free arm on its way from where it `points` to what he has got hold of, its elbow on the side where the pose has it. */
  private reachForHold({ upper, lower, hinge, knuckles, back }: ArmDirections, { at, out, up, share }: Hold): void {
    const { upperLength, lowerLength } = this.arms.R;
    const shoulder = new Vector3().setFromMatrixPosition(this.placement('upperArmR'));
    const elbow = shoulder.clone().addScaledVector(upper, upperLength);
    const cloth = new Vector3(...at);
    const free = elbow.clone().addScaledVector(lower, lowerLength);
    // An arm that is all but straight says little of where its elbow is by where it points, so its hinge does.
    const pole = free.clone().sub(shoulder).normalize().cross(hinge).lerp(new Vector3(0, -ELBOW_HANGS, 0).add(upper).normalize(), share);
    /** Which way the fist is off the cloth, and his forearm once it is there, if that comes from `from`. */
    const reachFrom = (from: Vector3) => {
      const behind = new Vector3(...out).lerp(from.sub(cloth).normalize(), FIST_FOLLOWS_ARM).normalize();
      const wrist = free.clone().lerp(cloth.clone().addScaledVector(behind, FIST_ON_CLOTH), share);
      return { behind, forearm: this.reachLimb(this.arms.R, wrist, pole) };
    };
    // Where his elbow ends up depends on his fist, and the other way round: twice is near enough.
    reachFrom(shoulder.clone());
    const { behind, forearm } = reachFrom(new Vector3().setFromMatrixPosition(this.placement('forearmR')));
    this.poseHand('R', forearm, knuckles.lerp(behind.negate(), share).normalize(), back.lerp(new Vector3(...up), share).normalize());
  }

  private poseFingers({ openR: [open], stickToLips: [, on] }: Pose): void {
    const opens = on === 0 ? undefined : this.holding.play?.opens(on);
    for (const finger of FINGERS)
      for (const phalanx of PHALANGES) {
        this.bones[`${finger}${phalanx}R`].quaternion.identity().slerp(this.lettingGo[finger][phalanx - 1]!, open);
        const turn = this.bones[`${finger}${phalanx}L`].quaternion.identity();
        if (this.playing) turn.slerp(this.playing[finger][phalanx - 1]!, opens?.[finger] ?? 0);
      }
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

  private footPlacement(pose: Pose, side: Side): FootPlacement {
    const [lift, turn] = pose[`footTurn${side}`];
    const heading = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), turn);
    const foot = heading.clone().multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), lift));
    const ankleFromBall = new Vector3(...BIND_JOINTS[`foot${side}`]).sub(new Vector3(...BIND_JOINTS[`toes${side}`]));
    const at = new Vector3(...pose[`foot${side}`]);
    const ankle = ankleFromBall.applyQuaternion(foot).add(at);
    ankle.y += BALL_HEIGHT;
    return { heading, foot, ankle: ankle.lerp(at, kicking(pose, side)) };
  }

  private poseLeg(pose: Pose, side: Side): void {
    const placed = this.footPlacement(pose, side);
    this.reachWithLeg(pose, side, placed);
    const swings = smoothstep(0, PICKED_UP.from, kicking(pose, side));
    if (swings === 0) return;
    const up = new Vector3(0, swings * softExcess(-this.lowestSole(side), PICKED_UP.softness), 0);
    this.reachWithLeg(pose, side, { ...placed, ankle: placed.ankle.clone().add(up) });
  }

  /** How high over the floor the lower end of his sole is: the heel or the tip. */
  private lowestSole(side: Side): number {
    const heightOf = (bone: BodyBone, z: number) => (
      new Vector3(BIND_JOINTS[bone][0], 0, z).applyMatrix4(this.carriedBy(bone)).y
    );
    return Math.min(heightOf(`foot${side}`, SOLE.heel), heightOf(`toes${side}`, SOLE.tip));
  }

  private reachWithLeg(pose: Pose, side: Side, { heading, foot, ankle }: FootPlacement): void {
    const [lift, , kneeDrift] = pose[`footTurn${side}`];
    const hip = new Vector3().setFromMatrixPosition(this.placement(this.legs[side].upper));
    // His knee points ahead of him under a leg he stands on, and swings up or back with the leg.
    const swing = new Quaternion().setFromUnitVectors(new Vector3(0, -1, 0), ankle.clone().sub(hip).normalize());
    const knee = new Vector3(0, 0, 1).applyQuaternion(heading).add(new Vector3(kneeDrift, 0, 0)).applyQuaternion(swing);
    const lowerRotation = this.reachLimb(this.legs[side], ankle, knee);
    const kicks = kicking(pose, side);
    const pointed = new Quaternion().setFromAxisAngle(ACROSS, lift);
    this.bones[`foot${side}`].quaternion.copy(lowerRotation.invert().multiply(foot)).slerp(pointed, kicks);
    this.bones[`toes${side}`].quaternion.setFromAxisAngle(ACROSS, -toeBend(lift) * (1 - kicks));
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

/** The axis his ankles and toes bend about, in the bind pose. */
const ACROSS = new Vector3(1, 0, 0);

/** How far that leg has left its stance for a kick. */
const kicking = ({ kick: [left, right] }: Pose, side: Side) => (side === 'L' ? left : right);

/** The same bone on his other side. One in the middle is its own. */
const acrossFrom = (name: BoneName) => name.replace(/[LR]$/, (side) => (side === 'L' ? 'R' : 'L')) as BoneName;

/** The same turn seen in a mirror that stands between his left and his right. */
const mirrored = ({ x, y, z, w }: Quaternion) => new Quaternion(x, -y, -z, w);

const inMirror = (turns: FingerTurns) => (
  Object.fromEntries(FINGERS.map((finger) => [finger, turns[finger].map(mirrored)])) as unknown as FingerTurns
);

const CARRIED_BY = { paunch: 'belly', breast: 'chest' } as const satisfies Record<SoftBone, BodyBone>;

function offsetFrom(parent: BodyBone, bone: BodyBone): Vector3 {
  return new Vector3(...BIND_JOINTS[bone]).sub(new Vector3(...BIND_JOINTS[parent]));
}

/** How far his toes stay flat on the floor as the heel comes up. A foot turned further than that is off the floor, and points. */
function toeBend(lift: number): number {
  return lift * smoothstep(TOES.pointFrom, TOES.flatUpTo, lift);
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
