import { createRandom } from '../../geometry/noise';
import { lerp, smoothstep, type Vec3 } from '../../geometry/sdf';
import type { SurfaceMesh } from '../../geometry/surface-nets';
import { add, normalize, scale, subtract } from '../../geometry/vec';
import { beard, eyebrow } from '../head/regions';
import { sculptHead } from '../head/sculpt';
import type { PartGeometry } from '../skinned-part';
import { scatterRoots, type Root } from './roots';
import { ribbons, type Strand } from './strands';

const BEARD_COUNT = 38000;
const BROW_COUNT = 1300;

/** Thickest on the upper lip, thinning towards the cheeks. */
function beardGrowth(x: number, y: number, z: number): number {
  const upperLip = z > 7.6 && y > -6.9 ? 2.4 : 1;
  return upperLip * beard(x, y, z) ** 1.3;
}

/** Full, short beard: dense curved hairs that lie down the cheeks and stand forward off the chin. */
export function beardHair(head: SurfaceMesh): PartGeometry {
  const random = createRandom(37);
  return ribbons(
    scatterRoots(head, beardGrowth, BEARD_COUNT, random).map((root): Strand => {
      const [x, y, z] = root.point;
      const moustache = z > 7.6 && y > -6.9 ? 1 : 0;
      const chin = smoothstep(-8.5, -10.5, y);
      const flow: Vec3 = moustache
        ? [Math.sign(x) * (0.2 + 0.25 * Math.abs(x)), -0.85, 0.12]
        : [x * 0.03, -1, 0.05 + 0.55 * chin];
      const full = lerp(0.3, 1, smoothstep(0.1, 0.9, root.density));
      const reach = (moustache ? 0.66 : lerp(0.42, 0.8, chin)) * full * (0.6 + 0.6 * random());
      return shortHair(root, normalize(flow), reach, moustache ? 0.4 : 0.48, random);
    }),
  );
}

export function eyebrowHair(head: SurfaceMesh): PartGeometry {
  const random = createRandom(53);
  return ribbons(
    scatterRoots(head, eyebrow, BROW_COUNT, random).map((root): Strand => {
      const [x, y] = root.point;
      const flow: Vec3 = [Math.sign(x), (y > 1.75 ? -0.35 : 0.35) + 0.5 * smoothstep(2.2, 1.2, Math.abs(x)), -0.2];
      return shortHair(root, normalize(flow), 0.42 + 0.3 * random(), 0.16, random);
    }),
  );
}

function shortHair(root: Root, flow: Vec3, reach: number, lift: number, random: () => number): Strand {
  const jitter = (amount: number): Vec3 => [(random() - 0.5) * amount, (random() - 0.5) * amount, (random() - 0.5) * amount];
  const start = normalize(add(add(scale(flow, 1 - lift), scale(root.normal, lift)), jitter(0.55)));
  const curl = add(scale(flow, 0.5), jitter(1.1));
  const steps = 5;
  const points: Vec3[] = [];
  let point = subtract(root.point, scale(root.normal, 0.04));
  let heading = start;
  for (let i = 0; i <= steps; i++) {
    points.push(point);
    point = add(point, scale(heading, reach / steps));
    heading = normalize(add(heading, scale(curl, 1.4 / steps)));
    const buried = 0.04 - sculptHead(...point);
    if (buried > 0) point = add(point, scale(root.normal, buried));
  }
  return { points, normal: root.normal, width: 0.008 + 0.005 * random(), shade: random(), exposure: 0.45 + 0.55 * random() };
}
