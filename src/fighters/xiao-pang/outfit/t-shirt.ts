import { ambientLight } from '../../../geometry/occlusion';
import { clamp, lerp, smax, smoothstep, type Sdf } from '../../../geometry/sdf';
import { meshSdf } from '../../../geometry/surface-nets';
import { bindNeck } from '../../../character/body/neck';
import type { SkinnedPart } from '../../../character/skinned-part';
import { NECK } from '../head-seat';
import { JACKET } from './patterns';

/** Only what can show inside the jacket's neckline is made: some of the chest, and little more than the band behind. */
const LOWEST = 1.462;
const BEHIND = 0.026;
const NECKBAND = 0.017;

/** Height above the top edge of the crew neck. */
function aboveEdge(y: number, z: number): number {
  return y - 1.549 - 0.21 * (0.066 - z);
}

const shirt: Sdf = (x, y, z) => {
  const height = aboveEdge(y, z);
  const down = clamp(-height / 0.05, 0, 1.8);
  const halfWidth = lerp(0.0935, 0.118, down);
  const front = lerp(0.0665, 0.0925, down);
  const back = lerp(-0.1, -0.106, down);
  const depth = (front - back) / 2;
  const reach = Math.hypot(x / halfWidth, (z - (front + back) / 2) / depth);
  // It lies on him near the neck, and follows the inside of the jacket lower down.
  const sheet = smax((reach - 1) * Math.min(halfWidth, depth) * 0.9, JACKET.shape(x, y, z) + 0.0085, 0.006);
  const band = 0.0011 * smoothstep(-NECKBAND - 0.0012, -NECKBAND + 0.0006, height);
  const cloth = smax(Math.abs(sheet) - 0.0014 - band, height, 0.0015);
  return Math.max(cloth, z > 0.035 && Math.abs(x) < 0.05 ? LOWEST - y : -BEHIND - height);
};

/** The neck of a plain crew-neck T-shirt. */
export function buildTShirt(): SkinnedPart {
  const { positions, normals, indices } = meshSdf(shirt, { min: [-0.12, LOWEST - 0.004, -0.115], max: [0.12, 1.6, 0.112] }, 0.002);
  const count = positions.length / 3;
  const ambient = ambientLight(shirt, positions, normals, 0.02);
  const colour = new Float32Array(count * 3);
  for (let v = 0; v < count; v++) {
    const [x, y, z] = [positions[v * 3]!, positions[v * 3 + 1]!, positions[v * 3 + 2]!];
    const height = aboveEdge(y, z);
    const ribbed = smoothstep(-NECKBAND, -NECKBAND + 0.001, height);
    const groove = 0.5 + 0.5 * Math.cos(Math.atan2(x, z) * 190);
    const stitch = 1 - 0.25 * smoothstep(0.0014, 0.0004, Math.abs(height + NECKBAND + 0.001));
    colour.fill((1 - 0.16 * ribbed * groove) * stitch * lerp(0.45, 1, ambient[v]!), v * 3, v * 3 + 3);
  }
  const skin = bindNeck(positions, NECK);
  return { positions, normals, indices, skinIndices: skin.indices, skinWeights: skin.weights, morphs: [], extras: { color: { array: colour, size: 3 } } };
}
