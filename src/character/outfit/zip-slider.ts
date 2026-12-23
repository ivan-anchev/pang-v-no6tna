import { roundedBox, smax, smin, type Sdf } from '../../geometry/sdf';
import { meshSdf } from '../../geometry/surface-nets';
import type { SkinnedPart } from '../skinned-part';
import { ZIP_TOP, bindOuterwear } from './neckline';
import { JACKET } from './patterns';

/** In millimetres from where the zip parts, z out of the cloth. The puller hangs from the slider's bridge. */
const slider: Sdf = (x, y, z) => {
  const body = smax(roundedBox(x, y, z - 2.6, 4.1 + 0.12 * y, 5.2, 2.1, 1), 1.1 - Math.hypot(x, z - 2.4), 0.3);
  const bridge = roundedBox(x, y + 0.5, z - 5, 0.9, 3.4, 0.9, 0.7);
  const ring = Math.abs(Math.hypot(x, (y + 5.2) * 0.9) - 2.3) - 0.75;
  const tab = Math.max(roundedBox(x, y + 16.5, 0, 2.9, 9.3, 9, 1.6), 1.2 - Math.hypot(x, y + 22.6));
  const puller = smax(Math.min(ring, tab), Math.abs(z - 5.2 - 0.05 * (y + 5)) - 0.75, 0.4);
  return Math.min(smin(body, bridge, 0.6), puller);
};

/** The metal slider and its puller, which ride on the cloth where the zip is closed up to. */
export function buildZipSlider(): SkinnedPart {
  const { positions, normals, indices } = meshSdf(slider, { min: [-6, -27, -0.5], max: [6, 7, 8] }, 0.42);
  const surface = surfaceDepth(ZIP_TOP);
  const count = positions.length / 3;
  const anchors = new Float32Array(positions.length);
  for (let v = 0; v < count; v++) {
    anchors.set([0, ZIP_TOP, surface], v * 3);
    positions.set([positions[v * 3]! / 1000, ZIP_TOP + positions[v * 3 + 1]! / 1000, surface + positions[v * 3 + 2]! / 1000], v * 3);
  }
  const skin = bindOuterwear(anchors);
  return { positions, normals, indices, skinIndices: skin.indices, skinWeights: skin.weights, morphs: [], extras: {} };
}

/** How far forward the front of the jacket is at a height. */
function surfaceDepth(y: number): number {
  let [inside, outside] = [0, 0.3];
  for (let i = 0; i < 24; i++) {
    const middle = (inside + outside) / 2;
    if (JACKET.shape(0, y, middle) < 0) inside = middle;
    else outside = middle;
  }
  return outside;
}
