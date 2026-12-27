import { Matrix4, Vector3 } from 'three';
import { expect, it } from 'vitest';
import type { Stance } from '../../../character/following';
import { handToCharacter } from '../../../character/hands/placement';
import { asWritten, type Pose } from '../../../character/rig/pose';
import { BIND_JOINTS, BONE_INDEX } from '../../../character/rig/skeleton';
import { standingBody } from '../body/standing';
import { BETWEEN_HIS_LIPS, HEAD_SPACE } from '../head-seat';
import { GUARD } from '../motion/guard';
import { createCharacterRig } from '../rig';
import { Joint, LIP_END, alongJoint } from './joint';

it('is pinched between the tips of his thumb and his index finger, and by nothing else', () => {
  const { hands } = standingBody();
  const middle = new Vector3(...handToCharacter('R', alongJoint(0)));
  const from = (finger: 'thumb' | 'index' | 'middle' | 'ring' | 'little') => new Vector3(...hands.fingers.R[finger][3]).distanceTo(middle);
  for (const finger of ['thumb', 'index'] as const) expect(from(finger)).toBeLessThan(0.018);
  for (const finger of ['middle', 'ring', 'little'] as const) expect(from(finger)).toBeGreaterThan(0.035);
});

it('hangs from between his lips while they hold it by themselves, wherever his hand is, and is back in that after it', () => {
  const rig = createCharacterRig(standingBody().hands);
  const joint = new Joint();
  const inItsOwnSpace = joint.object.position.clone();
  const lipEnd = new Vector3(...handToCharacter('R', LIP_END));
  joint.object.updateMatrix();
  lipEnd.sub(new Vector3(...BIND_JOINTS.handR)).applyMatrix4(joint.object.matrix.clone().invert());
  /** How far its end is from between his lips, in metres. */
  const offHisLips = (pose: Pose) => {
    rig.apply(asWritten(pose));
    const matrices = rig.skinMatrices();
    const stance: Partial<Stance> = { pose, matrices };
    joint.settle(stance as Stance);
    joint.object.updateMatrix();
    const toHim = matrices[BONE_INDEX.handR]!.clone().multiply(new Matrix4().makeTranslation(...BIND_JOINTS.handR)).multiply(joint.object.matrix);
    return lipEnd.clone().applyMatrix4(toHim).distanceTo(new Vector3(...HEAD_SPACE.toCharacter(BETWEEN_HIS_LIPS)).applyMatrix4(matrices[BONE_INDEX.head]!));
  };
  for (const wristL of [GUARD.wristL, [0.5, 0.9, 0.3]] as const) expect(offHisLips({ ...GUARD, wristL: [...wristL], headTurn: [0.3, 0.4, 0], stickToLips: [0, 0, 1] })).toBeLessThan(0.002);
  expect(offHisLips(GUARD)).toBeGreaterThan(0.05);
  expect(joint.object.position.distanceTo(inItsOwnSpace)).toBeLessThan(1e-6);
});
