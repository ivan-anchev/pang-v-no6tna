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
  it('puts the guarding wrist where the pose asks', () => {
    const rig = posed({ wristL: [0.2, 1.2, 0.35] });
    expect(at(rig, 'handL').distanceTo(new Vector3(0.2, 1.2, 0.35))).toBeLessThan(MILLIMETRE);
  });

  it('points a straight arm at a target it cannot reach instead of stretching', () => {
    const rig = posed({ wristL: [0.2, 1.4, 5] });
    const bindLength = new Vector3(...BIND_JOINTS.upperArmL).distanceTo(new Vector3(...BIND_JOINTS.forearmL));
    expect(boneLength(rig, 'upperArmL', 'forearmL')).toBeCloseTo(bindLength, 6);
    expect(at(rig, 'handL').z).toBeGreaterThan(at(rig, 'upperArmL').z + 0.5);
  });

  it('carries the whole punching arm along when the chest turns', () => {
    const still = posed();
    const turned = posed({ hipsTurn: [0, GUARD.hipsTurn[1] + 0.5, 0] });
    expect(boneLength(turned, 'chest', 'handR')).toBeCloseTo(boneLength(still, 'chest', 'handR'), 6);
    expect(at(turned, 'handR').distanceTo(at(still, 'handR'))).toBeGreaterThan(0.1);
  });

  it('lifts the shoulder with the upper arm', () => {
    const [low, high] = [-1, 0.4].map((lift) => at(posed({ upperArmR: [0.5, lift, 0] }), 'upperArmR').y);
    expect(high! - low!).toBeGreaterThan(0.04);
  });

  it('never folds the elbow backwards or through itself', () => {
    const elbowAngle = (bend: number) => {
      const rig = posed({ forearmR: [bend, 0, 0] });
      const upper = at(rig, 'forearmR').sub(at(rig, 'upperArmR'));
      return upper.angleTo(at(rig, 'handR').sub(at(rig, 'forearmR')));
    };
    expect(elbowAngle(-1)).toBeLessThan(0.15);
    expect(elbowAngle(3.1)).toBeLessThan(2.6);
    expect(elbowAngle(1)).toBeCloseTo(1, 3);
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
