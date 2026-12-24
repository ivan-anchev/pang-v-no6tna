import { Vector3 } from 'three';
import type { Vec3 } from '../../geometry/sdf';
import type { HeadSpace } from '../head/head-space';
import { BONE_INDEX } from '../rig/skeleton';
import type { VapourSource } from './vapour';

/** Metres a second at his lips. */
const BREATH_SPEED = 1.25;

/** What he breathes out: from between his `lips`, straight ahead of his face and a little down. */
export function breathOf(space: HeadSpace, lips: Vec3): VapourSource {
  return {
    strength: ({ pose }) => pose.mouth[2],
    puff: ({ matrices, pose: { mouth: [, , strength] } }, random) => {
      const head = matrices[BONE_INDEX.head]!;
      const scatter = () => (random() - 0.5) * 0.2;
      const direction = new Vector3(0, -0.12, 1).transformDirection(head).add(new Vector3(scatter(), scatter(), scatter())).normalize();
      const velocity = direction.multiplyScalar(BREATH_SPEED * (0.6 + 0.4 * strength) * (0.75 + 0.5 * random()));
      return { at: new Vector3(...space.toCharacter(lips)).applyMatrix4(head), velocity };
    },
    seed: (random) => random() * 100,
  };
}
