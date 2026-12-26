import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { bendPoints, toRigids } from '../../../character/rig/dual-quaternion';
import { BIND_JOINTS, BONE_INDEX, type BodyBone } from '../../../character/rig/skeleton';
import { asWritten, type Pose } from '../../../character/rig/pose';
import { CROUCHED, TUCKED } from '../motion/moves/stances';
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
  rig.apply(asWritten(pose));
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

  it('has shoulders that slope down from his neck', () => {
    const topAt = (out: number) => Math.max(...vertices.map((v) => pointOf(body.positions, v)).filter(({ x }) => Math.abs(Math.abs(x) - out) < 0.006).map(({ y }) => y));
    expect(topAt(0.085) - topAt(0.175)).toBeGreaterThan(0.035);
    expect(topAt(0.175) - topAt(0.22)).toBeGreaterThan(0.01);
  });

  it('has his free hand closed, with every fingertip near its palm', () => {
    const { index, middle, ring, little } = body.hands.fingers.L;
    for (const finger of [index, middle, ring, little]) {
      const [knuckle, , , tip] = finger.map((point) => new Vector3(...point)) as [Vector3, Vector3, Vector3, Vector3];
      expect(tip.distanceTo(knuckle)).toBeLessThan(0.05);
    }
  });

  it.each(['L', 'R'] as const)('keeps the shape of his %s elbow and knee when they bend deep', (side) => {
    for (const pose of [CROUCHED, TUCKED]) {
      expect(thicknessKept(pose, `forearm${side}`, `hand${side}`, 0.08)).toBeGreaterThan(0.85);
      expect(thicknessKept(pose, `shin${side}`, `foot${side}`, 0.1)).toBeGreaterThan(0.85);
    }
  });
});
