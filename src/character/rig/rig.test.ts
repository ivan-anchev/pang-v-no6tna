import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { bindToBody } from '../body/build';
import { characterFingerJoints } from '../hands/build-hand';
import { GUARD } from '../motion/guard';
import type { Pose } from './pose';
import { Rig } from './rig';
import { BIND_JOINTS, type BodyBone } from './skeleton';
import { skinPositions, unskin } from './skinning';

const MILLIMETRE = 0.001;

function posed(changes: Partial<Pose> = {}): Rig {
  const rig = new Rig(characterFingerJoints());
  rig.apply({ ...GUARD, ...changes });
  return rig;
}

const at = (rig: Rig, bone: BodyBone) => new Vector3().setFromMatrixPosition(rig.placement(bone));
const boneLength = (rig: Rig, from: BodyBone, to: BodyBone) => at(rig, from).distanceTo(at(rig, to));

describe('Rig', () => {
  it('puts both wrists where the pose asks', () => {
    const rig = posed({ wristL: [0.2, 1.2, 0.35], wristR: [-0.25, 1.5, 0.2] });
    expect(at(rig, 'handL').distanceTo(new Vector3(0.2, 1.2, 0.35))).toBeLessThan(MILLIMETRE);
    expect(at(rig, 'handR').distanceTo(new Vector3(-0.25, 1.5, 0.2))).toBeLessThan(MILLIMETRE);
  });

  it('points a straight arm at a target it cannot reach instead of stretching', () => {
    const rig = posed({ wristR: [-0.2, 1.4, 5] });
    const bindLength = new Vector3(...BIND_JOINTS.upperArmR).distanceTo(new Vector3(...BIND_JOINTS.forearmR));
    expect(boneLength(rig, 'upperArmR', 'forearmR')).toBeCloseTo(bindLength, 6);
    expect(at(rig, 'handR').z).toBeGreaterThan(at(rig, 'upperArmR').z + 0.5);
  });

  it('gives the same pose however many times it is applied', () => {
    const rig = posed();
    const first = at(rig, 'handL');
    for (let i = 0; i < 20_000; i++) rig.apply(GUARD);
    expect(at(rig, 'handL').distanceTo(first)).toBeLessThan(1e-9);
  });
});

describe('unskin', () => {
  it('finds the bind shape that skins back onto a posed one', () => {
    const matrices = posed().skinMatrices();
    const points = Float32Array.from([-0.2, 1.5, 0.05, -0.38, 1.27, 0.03, -0.45, 1.2, 0, -0.05, 1.3, 0.12]);
    const skin = bindToBody(points);
    const inPose = new Float32Array(points.length);
    skinPositions(points, skin, matrices, inPose);
    const back = unskin({ positions: inPose, normals: new Float32Array(points.length).fill(0.577) }, skin, matrices);
    back.positions.forEach((value, i) => expect(value).toBeCloseTo(points[i]!, 4));
  });
});
