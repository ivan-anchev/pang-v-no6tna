import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { createCharacterRig } from './rig';
import { GUARD } from './motion/guard';
import { DRAWING } from './motion/moves/smoke';
import { asWritten, type Pose } from '../../character/rig/pose';
import { FINGERS, type BoneName } from '../../character/rig/skeleton';

const FINGERTIP_JOINTS = FINGERS.filter((finger) => finger !== 'thumb').map((finger): BoneName => `${finger}3R`);

/** How far the last joint of each long finger is from his right wrist, in metres. */
function reachOfFingers(pose: Pose): number[] {
  const rig = createCharacterRig();
  rig.apply(asWritten(pose));
  const at = (bone: BoneName) => new Vector3().setFromMatrixPosition(rig.placement(bone));
  return FINGERTIP_JOINTS.map((joint) => at(joint).distanceTo(at('handR')));
}

const FIST = reachOfFingers(GUARD);

describe('his right hand', () => {
  it('lets every finger out of the fist when it opens', () => {
    const open = reachOfFingers({ ...GUARD, openR: [1, 0, 0] });
    open.forEach((reach, i) => expect(reach).toBeGreaterThan(FIST[i]! + 0.02));
  });

  it('slackens while he draws on the IQOS', () => {
    reachOfFingers(DRAWING).forEach((reach, i) => expect(reach).toBeGreaterThan(FIST[i]! + 0.005));
  });
});
