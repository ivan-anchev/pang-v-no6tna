import { Vector3 } from 'three';
import { asWritten } from '../../../character/rig/pose';
import { describe, expect, it } from 'vitest';
import { taperedCapsule } from '../../../geometry/sdf';
import { BODY } from '../body/build';
import { createCharacterRig } from '../rig';
import { HEAVY_OVER, HEAVY_REACH, HEAVY_WINDUP } from '../motion/moves/heavy';
import { LIGHT_REACH } from '../motion/moves/light';
import { GUARD } from '../motion/guard';
import { BONE_INDEX } from '../../../character/rig/skeleton';
import { skinPositions } from '../../../character/rig/skinning';
import { buildCollar } from './collar';
import { ZIP_TOP, aboveSeam } from './neckline';

const collar = buildCollar();
const points = Array.from({ length: collar.positions.length / 3 }, (_, v) => new Vector3().fromArray(collar.positions, v * 3));

describe('the track jacket collar', () => {
  it('stands 4 to 6 cm high', () => {
    const top = Math.max(...points.map(({ x, y, z }) => aboveSeam(x, y, z)));
    expect(top).toBeGreaterThan(0.04);
    expect(top).toBeLessThan(0.06);
  });

  it('runs all the way round his neck but for the open zip at the throat', () => {
    const covered = new Set(points.map(({ x, z }) => Math.floor((Math.atan2(x, z) * 180) / Math.PI / 10)));
    expect(covered.size).toBe(36);
    const throat = points.filter(({ x, y, z }) => z > 0 && y > ZIP_TOP + 0.03 && Math.abs(x) < 0.004);
    expect(throat).toHaveLength(0);
  });

  it.each([
    ['the guard', GUARD],
    ['the light punch', LIGHT_REACH],
    ['the heavy wind-up', HEAVY_WINDUP],
    ['the heavy over the top', HEAVY_OVER],
    ['the heavy at full reach', HEAVY_REACH],
  ])('never cuts into his neck in %s', (_, pose) => {
    const neck = BODY.find(({ bone }) => bone === 'neck')!;
    const rig = createCharacterRig();
    rig.apply(asWritten(pose));
    const matrices = rig.skinMatrices();
    const posed = new Float32Array(collar.positions.length);
    skinPositions(collar.positions, { indices: collar.skinIndices, weights: collar.skinWeights }, matrices, posed);
    const [from, to] = [neck.from, neck.to].map((end) => new Vector3(...end).applyMatrix4(matrices[BONE_INDEX.neck]!));
    let nearest = Infinity;
    for (let i = 0; i < posed.length; i += 3)
      nearest = Math.min(nearest, taperedCapsule(posed[i]!, posed[i + 1]!, posed[i + 2]!, ...from!.toArray(), ...to!.toArray(), neck.fromRadius, neck.toRadius));
    expect(nearest).toBeGreaterThan(0);
  });
});
