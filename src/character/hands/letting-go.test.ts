import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { createCharacterRig } from '../character-rig';
import { GUARD } from '../motion/guard';
import { SMOKE } from '../motion/moves/smoke';
import type { Pose } from '../rig/pose';
import { FINGERS, type BoneName } from '../rig/skeleton';

const FINGERTIP_JOINTS = FINGERS.filter((finger) => finger !== 'thumb').map((finger): BoneName => `${finger}3R`);

/** How far the last joint of each long finger is from his right wrist, in metres. */
function reachOfFingers(pose: Pose): number[] {
  const rig = createCharacterRig();
  rig.apply(pose);
  const at = (bone: BoneName) => new Vector3().setFromMatrixPosition(rig.placement(bone));
  return FINGERTIP_JOINTS.map((joint) => at(joint).distanceTo(at('handR')));
}

const FIST = reachOfFingers(GUARD);

describe('his right hand', () => {
  it('lets every finger out of the fist when it opens', () => {
    const open = reachOfFingers({ ...GUARD, openR: [1, 0, 0] });
    open.forEach((reach, i) => expect(reach).toBeGreaterThan(FIST[i]! + 0.02));
  });

  it('hangs open while he smokes and is a fist again when he is back on guard', () => {
    const smoking = reachOfFingers(SMOKE.sample(2));
    smoking.forEach((reach, i) => expect(reach).toBeGreaterThan(FIST[i]! + 0.02));
    reachOfFingers(SMOKE.sample(SMOKE.duration)).forEach((reach, i) => expect(reach).toBeCloseTo(FIST[i]!, 6));
  });
});
