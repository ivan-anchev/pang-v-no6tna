import { roundedBox, smax, smin, type Sdf, type Vec3 } from '../../geometry/sdf';
import { meshSdf } from '../../geometry/surface-nets';
import type { SkinWeights } from '../rig/skinning';
import type { PartGeometry } from '../skinned-part';
import { ZIP_TOP, bindOuterwear } from './neckline';
import { JACKET } from './patterns';

/** What the puller hangs from, in metres from where the zip parts. */
const BRIDGE: Vec3 = [0, -0.0032, 0.0052];

/** In millimetres from where the zip parts, z out of the cloth. */
const slider: Sdf = (x, y, z) => {
  const body = smax(roundedBox(x, y, z - 2.6, 4.1 + 0.12 * y, 5.2, 2.1, 1), 1.1 - Math.hypot(x, z - 2.4), 0.3);
  const bridge = roundedBox(x, y + 0.5, z - 5, 0.9, 3.4, 0.9, 0.7);
  return smin(body, bridge, 0.6);
};

/** In the same space, hanging straight down: a ring through the bridge, and a tab with a hole in its end. */
const puller: Sdf = (x, y, z) => {
  const ring = Math.abs(Math.hypot(x, (y + 5.2) * 0.9) - 2.3) - 0.75;
  const tab = Math.max(roundedBox(x, y + 16.5, 0, 2.9, 9.3, 9, 1.6), 1.2 - Math.hypot(x, y + 22.6));
  return smax(Math.min(ring, tab), Math.abs(z - 5.2 - 0.05 * (y + 5)) - 0.75, 0.4);
};

/** A metal slider and its puller, all in metres. */
export interface ZipSlider {
  /** Around where the zip parts, which is `at` in the bind pose. */
  slider: PartGeometry;
  at: Vec3;
  /** How the bones carry it, as cloth in that place. */
  skin: SkinWeights;
  /** Around the slider's bridge, which is `bridge` from where the zip parts. */
  puller: PartGeometry;
  bridge: Vec3;
}

export function buildZipSlider(): ZipSlider {
  const at: Vec3 = [0, ZIP_TOP, surfaceDepth(ZIP_TOP)];
  return {
    slider: inMetres(meshSdf(slider, { min: [-6, -8, -0.5], max: [6, 7, 8] }, 0.42), [0, 0, 0]),
    puller: inMetres(meshSdf(puller, { min: [-6, -27, 2], max: [6, 0, 8] }, 0.42), BRIDGE),
    at,
    skin: bindOuterwear(Float32Array.from(at)),
    bridge: BRIDGE,
  };
}

function inMetres({ positions, normals, indices }: ReturnType<typeof meshSdf>, origin: Vec3): PartGeometry {
  return { positions: positions.map((value, i) => value / 1000 - origin[i % 3]!), normals, indices, extras: {} };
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
