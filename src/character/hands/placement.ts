import { Vector3 } from 'three';
import type { Vec3 } from '../../geometry/sdf';
import { BIND_JOINTS, bindHandFrame, type FingerPoints, type Side } from '../rig/skeleton';
import { fingerPoints, type HandShape } from './sculpt';

const CENTIMETRE = 0.01;

/** Moves a point from hand space (centimetres) onto the bind pose's wrist. */
export function handToCharacter(side: Side, point: Vec3): Vec3 {
  const [x, y, z] = directionToCharacter(side, point);
  const wrist = BIND_JOINTS[`hand${side}`];
  return [wrist[0] + x * CENTIMETRE, wrist[1] + y * CENTIMETRE, wrist[2] + z * CENTIMETRE];
}

export function directionToCharacter(side: Side, [a, b, c]: Vec3): Vec3 {
  const { out, back, thumb } = bindHandFrame(side);
  return out.multiplyScalar(a).addScaledVector(back, b).addScaledVector(thumb, c).toArray();
}

/** The other way: from the bind pose into hand space. */
export function handFromCharacter(side: Side, [x, y, z]: Vec3): Vec3 {
  const { out, back, thumb } = bindHandFrame(side);
  const wrist = BIND_JOINTS[`hand${side}`];
  const from = new Vector3(x - wrist[0], y - wrist[1], z - wrist[2]).divideScalar(CENTIMETRE);
  return [from.dot(out), from.dot(back), from.dot(thumb)];
}

export function fingersInCharacter(side: Side, shape: HandShape): FingerPoints {
  return Object.fromEntries(
    Object.entries(fingerPoints(shape)).map(([finger, points]) => [finger, points.map((point) => handToCharacter(side, point))]),
  ) as unknown as FingerPoints;
}
