import { ambientLight } from '../../../geometry/occlusion';
import { lerp, smax, smoothstep, type Sdf } from '../../../geometry/sdf';
import { meshSdf } from '../../../geometry/surface-nets';
import type { SkinnedPart } from '../../../character/skinned-part';
import { COLLAR_HEIGHT, ZIP_TOP, aboveSeam, bindOuterwear, insideOpening, neckColumn } from './neckline';
import { JACKET } from './patterns';

const COLLAR_CELL = 0.0022;
/** How far the collar laps over the body of the jacket below its seam. */
const LAP = 0.012;
const EDGE_ROUNDING = 0.003;

/** The collar's outer face above the seam. Its front corners lean away from the throat where the zip is open. */
function fromJacket(x: number, y: number, z: number): number {
  const parted = z > 0 ? smoothstep(0.07, 0.02, Math.abs(x)) : 0;
  return JACKET.shape(x, y, z) - 0.007 * parted * smoothstep(0, COLLAR_HEIGHT, aboveSeam(x, y, z));
}

/** A doubled band of ribbed knit that stands round the neck and tapers into the jacket below. */
const band: Sdf = (x, y, z) => {
  const height = aboveSeam(x, y, z);
  const outer = lerp(-0.0016, 0.0042, smoothstep(-LAP, 0, height));
  const sheet = fromJacket(x, y, z);
  const thickness = smax(sheet - outer, -0.0028 - sheet, EDGE_ROUNDING);
  const ends = Math.max(height - COLLAR_HEIGHT, -LAP - height, neckColumn(x, y, z) - 0.03);
  return smax(smax(thickness, ends, EDGE_ROUNDING), insideOpening(x, y, z), EDGE_ROUNDING);
};

/** One half of the open zip, bordering the V from the slider to the top of the collar. */
const zipHalves: Sdf = (x, y, z) => {
  const sheet = fromJacket(x, y, z) - 0.0012;
  const across = Math.abs(insideOpening(x, y, z) + 0.0025) - 0.0045;
  const ends = Math.max(ZIP_TOP - 0.002 - y, aboveSeam(x, y, z) - COLLAR_HEIGHT + 0.002);
  return smax(smax(Math.abs(sheet) - 0.0026, across, 0.0015), ends, 0.0015);
};

const collar: Sdf = (x, y, z) => Math.min(band(x, y, z), zipHalves(x, y, z));

/** The stand-up collar, with the open halves of the zip along its front edges. */
export function buildCollar(): SkinnedPart {
  const { positions, normals, indices } = meshSdf(collar, { min: [-0.125, 1.47, -0.125], max: [0.125, 1.64, 0.115] }, COLLAR_CELL);
  const count = positions.length / 3;
  const ambient = ambientLight(collar, positions, normals, 0.02);
  const extras = {
    aCloth: { array: new Float32Array(count * 4), size: 4 },
    aFinish: { array: new Float32Array(count * 3), size: 3 },
    color: { array: new Float32Array(count * 4), size: 4 },
    aRib: { array: new Float32Array(count * 2), size: 2 },
    aZip: { array: new Float32Array(count * 2), size: 2 },
  };
  for (let v = 0; v < count; v++) {
    const [x, y, z] = [positions[v * 3]!, positions[v * 3 + 1]!, positions[v * 3 + 2]!];
    const height = aboveSeam(x, y, z);
    const fromEdge = -insideOpening(x, y, z);
    const inside = 0.3 * smoothstep(0.001, -0.002, fromJacket(x, y, z));
    // Twice round for once round the neck: a collar's ribs are finer than a hem's.
    const angle = 2 * Math.atan2(x, z);
    extras.aCloth.array.set([x, y, z, 0], v * 4);
    extras.aFinish.array.set([height, smoothstep(0.001, 0.004, height) * smoothstep(0.007, 0.01, fromEdge), inside], v * 3);
    extras.color.array.set([1, 1, 1, (1 - ambient[v]!) * 0.008], v * 4);
    extras.aRib.array.set([Math.cos(angle), Math.sin(angle)], v * 2);
    extras.aZip.array.set([fromEdge, -1], v * 2);
  }
  const skin = bindOuterwear(positions);
  return { positions, normals, indices, skinIndices: skin.indices, skinWeights: skin.weights, morphs: [], extras };
}
