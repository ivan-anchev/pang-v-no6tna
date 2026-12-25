import { Matrix4, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { bindToBody } from '../../character/body/body-part';
import { BODY } from './body/build';
import { handToCharacter } from '../../character/hands/placement';
import type { Vec3 } from '../../geometry/sdf';
import { BETWEEN_HIS_LIPS, HEAD_SPACE } from './head-seat';
import { STICK_END } from './props/iqos';
import { createCharacterRig } from './rig';
import { GUARD } from './motion/guard';
import { asWritten, type Pose } from '../../character/rig/pose';
import type { Rig } from '../../character/rig/rig';
import { BIND_JOINTS, BONE_NAMES, type BodyBone } from '../../character/rig/skeleton';
import { skinPositions, unskin } from '../../character/rig/skinning';

const MILLIMETRE = 0.001;
const HIPS_WELL_WITHIN_REACH: Pose['hips'] = [0, 0.75, 0];

function posed(changes: Partial<Pose> = {}): Rig {
  const rig = createCharacterRig();
  rig.apply(asWritten({ ...GUARD, ...changes }));
  return rig;
}

const at = (rig: Rig, bone: BodyBone) => new Vector3().setFromMatrixPosition(rig.placement(bone));
const boneLength = (rig: Rig, from: BodyBone, to: BodyBone) => at(rig, from).distanceTo(at(rig, to));

describe('Rig', () => {
  it('puts the guarding wrist where the pose asks', () => {
    const rig = posed({ hips: HIPS_WELL_WITHIN_REACH, wristL: [0.2, 1.2, 0.35] });
    expect(at(rig, 'handL').distanceTo(new Vector3(0.2, 1.2, 0.35))).toBeLessThan(MILLIMETRE);
  });

  it('lets his hips down, and his guard with them, rather than stretch a leg', () => {
    const tall = [0, 1.1, 0] as const;
    const rig = posed({ hips: [...tall], wristL: [0.2, 1.2, 0.35] });
    const sunk = tall[1] - at(rig, 'hips').y;
    expect(sunk).toBeGreaterThan(0.05);
    expect(at(rig, 'handL').y).toBeCloseTo(1.2 - sunk, 3);
    expect(at(rig, 'footL').distanceTo(at(posed(), 'footL'))).toBeLessThan(MILLIMETRE);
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
    for (let i = 0; i < 20_000; i++) rig.apply(asWritten(GUARD));
    expect(at(rig, 'handL').distanceTo(first)).toBeLessThan(1e-9);
  });
});

describe('Rig with a bigger head and hands', () => {
  const BIGGER = { tall: 1, head: 1.13, hands: 1.12 };

  it('stands and guards exactly as before', () => {
    const [before, after] = [posed(), createCharacterRig()];
    after.resize(BIGGER);
    after.apply(asWritten(GUARD));
    for (const bone of ['footL', 'footR', 'hips', 'handL', 'handR', 'head'] as const) expect(at(after, bone).distanceTo(at(before, bone))).toBeLessThan(MILLIMETRE);
  });

  it('keeps the shape of his face in a look that has him shorter', () => {
    const rig = createCharacterRig();
    rig.resize({ ...BIGGER, tall: 0.9 });
    const shortened = new Matrix4().makeScale(1, 0.9, 1).multiply(rig.placement('head'));
    const [wide, high, deep] = new Vector3().setFromMatrixScale(shortened).toArray();
    expect(high).toBeCloseTo(wide, 6);
    expect(deep).toBeCloseTo(wide, 6);
  });

  it('still brings the IQOS to his lips', () => {
    const rig = createCharacterRig();
    rig.resize(BIGGER);
    rig.apply(asWritten({ ...GUARD, stickToLips: [1, 0, 0] }));
    const carried = (point: Vec3, bone: BodyBone) => new Vector3(...point).applyMatrix4(rig.skinMatrices()[BONE_NAMES.indexOf(bone)]!);
    expect(carried(handToCharacter('L', STICK_END), 'handL').distanceTo(carried(HEAD_SPACE.toCharacter(BETWEEN_HIS_LIPS), 'head'))).toBeLessThan(MILLIMETRE);
  });
});

describe('unskin', () => {
  it('finds the bind shape that skins back onto a posed one', () => {
    const matrices = posed().skinMatrices();
    const points = Float32Array.from([-0.2, 1.5, 0.05, -0.38, 1.27, 0.03, -0.45, 1.2, 0, -0.05, 1.3, 0.12]);
    const skin = bindToBody(points, BODY);
    const inPose = new Float32Array(points.length);
    skinPositions(points, skin, matrices, inPose);
    const back = unskin({ positions: inPose, normals: new Float32Array(points.length).fill(0.577) }, skin, matrices);
    back.positions.forEach((value, i) => expect(value).toBeCloseTo(points[i]!, 4));
  });
});
