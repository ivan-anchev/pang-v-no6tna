import { Vector3 } from 'three';
import { expect, it } from 'vitest';
import { BONE_INDEX } from '../../../character/rig/skeleton';
import type { Pose } from '../../../character/rig/pose';
import { standingBody } from '../body/standing';
import { createCharacterRig } from '../rig';
import { BASE_DRAPE as GUARD } from '../../xiao-pang/motion/drape-poses';
import { carry } from './carriage';

const rig = createCharacterRig(standingBody().hands);

/** Where he faces in a pose. His opponent is straight ahead, along z. */
function facing(pose: Pose): Vector3 {
  rig.apply(pose);
  return new Vector3(0, 0, 1).transformDirection(rig.skinMatrices()[BONE_INDEX.head]!);
}

it('turns his face to his opponent in guard', () => {
  const sideways = (pose: Pose) => Math.abs(Math.atan2(facing(pose).x, facing(pose).z));
  expect(sideways(carry(GUARD))).toBeLessThan(sideways(GUARD));
  expect(sideways(carry(GUARD))).toBeLessThan(0.3);
});

it('keeps the strain of a blow on his face, but never lifts his brows', () => {
  expect(carry({ ...GUARD, face: [0.8, 0, 0] }).face[0]).toBe(0.8);
  expect(carry({ ...GUARD, face: [-0.4, 0, 0] }).face[0]).toBe(0);
});
