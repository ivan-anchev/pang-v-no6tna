import { Euler, Vector3 } from 'three';
import { lerp, type Vec3 } from '../../geometry/sdf';
import { bladeFollowing, pointArm } from './arm';
import type { Side } from './skeleton';
import type { Channel, Pose } from './pose';
import { chestPlace } from './trunk';
import { BIND_JOINTS } from './skeleton';

/*
 * His free arm is turned joint by joint and the one he guards with reaches for a place, so neither can take over what is written
 * for the other as it is. A man who falls with his other foot in front needs that: the arm that ends up under him is the other one.
 */

const offset = (from: Vec3, to: Vec3) => new Vector3(...to).sub(new Vector3(...from));
/** The right arm in the bind pose, from his chest out. The left one is its mirror image. */
const CLAVICLE = offset(BIND_JOINTS.chest, BIND_JOINTS.clavicleR);
const SHOULDER = offset(BIND_JOINTS.clavicleR, BIND_JOINTS.upperArmR);
const UPPER = offset(BIND_JOINTS.upperArmR, BIND_JOINTS.forearmR).length();
const LOWER = offset(BIND_JOINTS.forearmR, BIND_JOINTS.handR).length();

/** The channels of both his arms. */
const ARMS = ['shoulderL', 'shoulderR', 'wristL', 'elbowL', 'knucklesL', 'backL', 'upperArmR', 'forearmR', 'handR'] as const satisfies readonly Channel[];

/** `pose`, whose guarding hand is where his chest sees it, with either arm `share` of the way, from 0 to 1, to where the other would be in a mirror. */
export function armsAcross(pose: Pose, share: number): Pose {
  const across = { ...guardingAsFree(pose), ...freeAsGuarding(pose) };
  const between = (channel: (typeof ARMS)[number]): Vec3 => {
    const [from, to] = [pose[channel], across[channel]];
    return [lerp(from[0], to[0], share), lerp(from[1], to[1], share), lerp(from[2], to[2], share)];
  };
  return { ...pose, ...Object.fromEntries(ARMS.map((channel) => [channel, between(channel)])) };
}

const mirrored = ({ x, y, z }: Vector3): Vec3 => [-x, y, z];

/** Where his right shoulder is as his chest sees it, with its girdle raised and brought forward so far. */
const shoulderAt = (raise: number, forward: number) => SHOULDER.clone().applyEuler(new Euler(0, forward, -raise, 'YZX')).add(CLAVICLE);

/** What his free arm does, for the one he guards with. */
function freeAsGuarding(pose: Pose): Pick<Pose, 'shoulderL' | 'wristL' | 'elbowL' | 'knucklesL' | 'backL'> {
  const { upper, lower, knuckles, back } = pointArm(pose);
  const [raise, forward] = bladeFollowing(pose);
  const shoulderL: Vec3 = [pose.shoulderR[0] + raise, pose.shoulderR[1] + forward, 0];
  const wrist = shoulderAt(shoulderL[0], shoulderL[1]).addScaledVector(upper, UPPER).addScaledVector(lower, LOWER);
  return { shoulderL, wristL: mirrored(wrist), elbowL: mirrored(upper.clone().sub(lower)), knucklesL: mirrored(knuckles), backL: mirrored(back) };
}

/** How his right shoulder is raised and brought forward, where that wrist is in character space, and which way its elbow and the back of its hand point. */
export interface FreeArm {
  shoulder: Vec3;
  wrist: Vec3;
  elbow: Vec3;
  back: Vec3;
}

/** The joint angles that have his free arm reach for a place, with his chest as `pose` has it. */
export function freeArmAt(pose: Pose, { shoulder, wrist, elbow, back }: FreeArm): Pick<Pose, 'shoulderR' | 'upperArmR' | 'forearmR' | 'handR'> {
  const toChest = chestPlace(pose).invert();
  const seen = (way: Vec3) => mirrored(new Vector3(...way).transformDirection(toChest));
  return guardingAsFree({ ...pose, shoulderL: shoulder, wristL: mirrored(new Vector3(...wrist).applyMatrix4(toChest)), elbowL: seen(elbow), backL: seen(back) });
}

/** What the arm he guards with does, for his free one. */
function guardingAsFree(pose: Pose): Pick<Pose, 'shoulderR' | 'upperArmR' | 'forearmR' | 'handR'> {
  const { upper, lower } = guardingReaches(pose);
  const back = acrossFrom(pose.backL);
  return onHisFreeSide(pose.shoulderL, { ...foldedLike(upper, lower, back.normalize()), handR: [0, 0, 0] });
}

/** Which way the arm he guards with points, as a right one. */
function guardingReaches({ shoulderL, wristL, elbowL }: Pose): { upper: Vector3; lower: Vector3 } {
  const [wrist, pole] = [acrossFrom(wristL), acrossFrom(elbowL)];
  const toWrist = wrist.sub(shoulderAt(shoulderL[0], shoulderL[1]));
  const reach = Math.min(toWrist.length(), (UPPER + LOWER) * 0.99);
  const direction = toWrist.normalize();
  const aside = pole.addScaledVector(direction, -pole.dot(direction)).normalize();
  const cos = (UPPER ** 2 + reach ** 2 - LOWER ** 2) / (2 * UPPER * reach);
  const upper = direction.clone().multiplyScalar(cos).addScaledVector(aside, Math.sqrt(1 - cos ** 2));
  return { upper, lower: direction.multiplyScalar(reach).addScaledVector(upper, -UPPER).normalize() };
}

const acrossFrom = (at: Vec3) => new Vector3(...mirrored(new Vector3(...at)));

/** The joints of his free arm with that shoulder raised and brought forward so far in all, however much of it the arm does itself. */
function onHisFreeSide<Joints extends Pick<Pose, 'upperArmR' | 'forearmR' | 'handR'>>([raised, broughtForward]: Vec3, joints: Joints): Joints & Pick<Pose, 'shoulderR'> {
  const [raise, forward] = bladeFollowing(joints);
  return { ...joints, shoulderR: [raised - raise, broughtForward - forward, 0] };
}

/** One of his arms by which way each part of it points, as his chest sees it and the same for either: x out to that side of him, y up and z ahead. */
export interface Arm {
  /** [raise, bring forward, unused] of its shoulder. */
  shoulder: Vec3;
  upper: Vec3;
  lower: Vec3;
  /** From the wrist to the knuckles, and from the palm to the back of the hand. */
  knuckles: Vec3;
  back: Vec3;
}
export type Arms = Record<Side, Arm>;

/** Both arms of `pose`, whose guarding hand is where his chest sees it. */
export function armsOf(pose: Pose): Arms {
  const free = pointArm(pose);
  const [raise, forward] = bladeFollowing(pose);
  const guarding = guardingReaches(pose);
  return {
    L: { shoulder: pose.shoulderL, upper: mirrored(guarding.upper), lower: mirrored(guarding.lower), knuckles: pose.knucklesL, back: pose.backL },
    R: { shoulder: [pose.shoulderR[0] + raise, pose.shoulderR[1] + forward, 0], upper: mirrored(free.upper), lower: mirrored(free.lower), knuckles: mirrored(free.knuckles), back: mirrored(free.back) },
  };
}

/** `pose` with those arms on it, its guarding hand where his chest sees it. */
export function withArms(pose: Pose, { L, R }: Arms): Pose {
  const [upperL, lowerL] = [L.upper, L.lower].map((way) => new Vector3(...way).normalize()) as [Vector3, Vector3];
  const wrist = new Vector3(...mirrored(shoulderAt(L.shoulder[0], L.shoulder[1]))).addScaledVector(upperL, UPPER).addScaledVector(lowerL, LOWER);
  return {
    ...pose, shoulderL: L.shoulder, wristL: wrist.toArray(), elbowL: upperL.sub(lowerL).toArray(), knucklesL: L.knuckles, backL: L.back,
    ...onHisFreeSide(R.shoulder, jointsPointing(R)),
  };
}

/** The joint angles of his free arm for its parts to point those ways. */
function jointsPointing(arm: Arm): Pick<Pose, 'upperArmR' | 'forearmR' | 'handR'> {
  const [upper, lower, knuckles, back] = [arm.upper, arm.lower, arm.knuckles, arm.back].map((way) => acrossFrom(way).normalize()) as [Vector3, Vector3, Vector3, Vector3];
  // His thumb is square to the forearm, whichever way the hand bends from there.
  const across = new Vector3().crossVectors(back, knuckles);
  const thumb = across.addScaledVector(lower, -lower.dot(across)).normalize();
  const backOfWrist = new Vector3().crossVectors(lower, thumb);
  const ahead = knuckles.dot(lower);
  return { ...foldedLike(upper, lower, backOfWrist), handR: [Math.atan2(knuckles.dot(backOfWrist), ahead), Math.atan2(knuckles.dot(thumb), ahead), 0] };
}

/** The joint angles of a right arm whose parts point these ways: `pointArm` the other way round. */
function foldedLike(upper: Vector3, lower: Vector3, back: Vector3): Pick<Pose, 'upperArmR' | 'forearmR'> {
  const lift = Math.asin(upper.y);
  const sweep = Math.atan2(upper.z, -upper.x);
  const forward = new Vector3(Math.sin(sweep), 0, Math.cos(sweep));
  const above = new Vector3().crossVectors(upper, forward);
  const roll = Math.atan2(lower.dot(above), lower.dot(forward));
  const hinge = new Vector3().crossVectors(upper, lower).normalize();
  const inside = new Vector3().crossVectors(hinge, lower);
  const thumb = new Vector3().crossVectors(back, lower);
  return { upperArmR: [sweep, lift, roll], forearmR: [upper.angleTo(lower), Math.atan2(thumb.dot(hinge), thumb.dot(inside)), 0] };
}
