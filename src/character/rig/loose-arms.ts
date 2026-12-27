import { Euler, Vector3 } from 'three';
import { lerp, type Vec3 } from '../../geometry/sdf';
import { bladeFollowing, pointArm } from './arm';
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
function guardingAsFree({ shoulderL, wristL, elbowL, backL }: Pose): Pick<Pose, 'shoulderR' | 'upperArmR' | 'forearmR' | 'handR'> {
  const [wrist, pole, back] = [wristL, elbowL, backL].map((at) => new Vector3(...mirrored(new Vector3(...at)))) as [Vector3, Vector3, Vector3];
  const toWrist = wrist.sub(shoulderAt(shoulderL[0], shoulderL[1]));
  const reach = Math.min(toWrist.length(), (UPPER + LOWER) * 0.99);
  const direction = toWrist.normalize();
  const aside = pole.addScaledVector(direction, -pole.dot(direction)).normalize();
  const cos = (UPPER ** 2 + reach ** 2 - LOWER ** 2) / (2 * UPPER * reach);
  const upper = direction.clone().multiplyScalar(cos).addScaledVector(aside, Math.sqrt(1 - cos ** 2));
  const lower = direction.multiplyScalar(reach).addScaledVector(upper, -UPPER).normalize();
  const joints = { ...foldedLike(upper, lower, back.normalize()), handR: [0, 0, 0] satisfies Vec3 };
  const [raise, forward] = bladeFollowing(joints);
  return { ...joints, shoulderR: [shoulderL[0] - raise, shoulderL[1] - forward, 0] };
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
