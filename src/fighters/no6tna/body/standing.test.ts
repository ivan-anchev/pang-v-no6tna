import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { bendPoints, toRigids } from '../../../character/rig/dual-quaternion';
import { BIND_JOINTS, BONE_INDEX, SIDES, type BodyBone } from '../../../character/rig/skeleton';
import type { Pose } from '../../../character/rig/pose';
import { TROUSER_DRAPES } from '../../xiao-pang/motion/drape-poses';
import { carry } from '../motion/carriage';
import { createCharacterRig } from '../rig';
import { standingBody } from './standing';

const body = standingBody();
const rig = createCharacterRig(body.hands);

const pointOf = (points: Float32Array, v: number) => new Vector3().fromArray(points, v * 3);
const vertices = Array.from({ length: body.positions.length / 3 }, (_, v) => v);

/** Vertices of his skin round a joint, within 15 mm of it along the limb. */
function ringRound(joint: BodyBone, next: BodyBone, reach: number): number[] {
  const at = new Vector3(...BIND_JOINTS[joint]);
  const along = new Vector3(...BIND_JOINTS[next]).sub(at).normalize();
  return vertices.filter((v) => {
    const offset = pointOf(body.positions, v).sub(at);
    return offset.length() < reach && Math.abs(offset.dot(along)) < 0.015;
  });
}

const meanDistance = (points: Float32Array, ring: readonly number[], from: Vector3) => (
  ring.reduce((total, v) => total + pointOf(points, v).distanceTo(from), 0) / ring.length
);

/** How thick he stays round a joint in a pose, against how thick he is standing straight. */
function thicknessKept(pose: Pose, joint: BodyBone, next: BodyBone, reach: number): number {
  rig.apply(pose);
  const matrices = rig.skinMatrices();
  const ring = ringRound(joint, next, reach);
  const start = new Vector3(...BIND_JOINTS[joint]);
  const posed = bendPoints(body.positions, body.skin, toRigids(matrices));
  return meanDistance(posed, ring, start.clone().applyMatrix4(matrices[BONE_INDEX[joint]]!)) / meanDistance(body.positions, ring, start);
}

describe('his bare body', () => {
  it('stands on the ground', () => {
    const lowest = Math.min(...vertices.map((v) => body.positions[v * 3 + 1]!));
    expect(Math.abs(lowest)).toBeLessThan(0.02);
  });

  it('has both hands closed, with every fingertip near its palm', () => {
    for (const side of SIDES) {
      const { index, middle, ring, little } = body.hands.fingers[side];
      for (const finger of [index, middle, ring, little]) {
        const [knuckle, , , tip] = finger.map((point) => new Vector3(...point)) as [Vector3, Vector3, Vector3, Vector3];
        expect(tip.distanceTo(knuckle)).toBeLessThan(0.05);
      }
    }
  });

  it.each(['L', 'R'] as const)('keeps the shape of his %s elbow and knee when they bend deep', (side) => {
    for (const pose of TROUSER_DRAPES.low.map(carry)) {
      expect(thicknessKept(pose, `forearm${side}`, `hand${side}`, 0.08)).toBeGreaterThan(0.85);
      expect(thicknessKept(pose, `shin${side}`, `foot${side}`, 0.1)).toBeGreaterThan(0.85);
    }
  });
});
