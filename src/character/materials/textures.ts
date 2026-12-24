import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, RGBAFormat } from 'three';
import { createRandom } from '../../geometry/noise';
import { clamp, smoothstep } from '../../geometry/sdf';

/** A tileable height field; coordinates run from 0 to 1 and wrap. */
type HeightField = (u: number, v: number) => number;

/** Packs a height field as a texture: rg = slope towards u and v, b = height. */
function reliefTexture(size: number, strength: number, height: HeightField): DataTexture {
  const heights = new Float32Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) heights[y * size + x] = height(x / size, y / size);
  const data = new Uint8Array(size * size * 4);
  const at = (x: number, y: number) => heights[((y + size) % size) * size + ((x + size) % size)]!;
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const slopeU = ((at(x + 1, y) - at(x - 1, y)) * size * strength) / 2;
      const slopeV = ((at(x, y + 1) - at(x, y - 1)) * size * strength) / 2;
      data.set([encode(slopeU), encode(slopeV), clamp(at(x, y), 0, 1) * 255, 255], (y * size + x) * 4);
    }
  const texture = new DataTexture(data, size, size, RGBAFormat);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  return texture;
}

function encode(slope: number): number {
  return clamp(slope * 0.5 + 0.5, 0, 1) * 255;
}

/** How skin is grained: cells across a tile, how deep the pores are, and how deep the lines that cross between them. */
interface Grain {
  cells: number;
  pit: number;
  lines: number;
}

const GRAIN = {
  face: { cells: 34, pit: 0.5, lines: 0.26 },
  /** The back of a hand is lined all over, and its pores hardly show. */
  hands: { cells: 31, pit: 0.3, lines: 0.32 },
} satisfies Record<string, Grain>;

/** Each kind once it has been worked out. It is the same on everyone. */
const skinReliefs = new Map<keyof typeof GRAIN, DataTexture>();

/** Pores and the fine crossed lines between them. */
export function skinRelief(of: keyof typeof GRAIN): DataTexture {
  const relief = skinReliefs.get(of) ?? createSkinRelief(of);
  skinReliefs.set(of, relief);
  return relief;
}

/** A wrapped cellular pattern. */
function createSkinRelief(of: keyof typeof GRAIN): DataTexture {
  const { cells, pit: pitDepth, lines: lineDepth } = GRAIN[of];
  const random = createRandom(71);
  const pores = Array.from({ length: cells * cells }, () => ({ x: random(), y: random(), size: 0.5 + 0.8 * random() }));
  return reliefTexture(512, 0.055, (u, v) => {
    const x = u * cells, y = v * cells;
    let nearest = 9, second = 9, size = 1;
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        const cx = Math.floor(x) + dx, cy = Math.floor(y) + dy;
        const pore = pores[((cy + cells) % cells) * cells + ((cx + cells) % cells)]!;
        const distance = Math.hypot(cx + pore.x - x, cy + pore.y - y);
        if (distance < nearest) [second, nearest, size] = [nearest, distance, pore.size];
        else second = Math.min(second, distance);
      }
    const pit = smoothstep(0.3 * size, 0, nearest);
    const lines = smoothstep(0.16, 0, second - nearest);
    return 0.75 - pitDepth * pit - lineDepth * lines;
  });
}

/** Stitches across and down the knit tile, and the tile's real size, set the gauge of the cashmere. */
export const KNIT = { wales: 9, courses: 13, tile: 0.0315 };

/** Plain cashmere: columns of interlocking V stitches of two-ply yarn, with loose fibre over them. */
export function knitRelief(): DataTexture {
  const random = createRandom(97);
  const fibres = Array.from({ length: 900 }, () => ({
    x: random(), y: random(), angle: random() * Math.PI, length: 0.03 + 0.07 * random(), bend: (random() - 0.5) * 8,
  }));
  const size = 512;
  const fuzz = new Float32Array(size * size);
  for (const { x, y, angle, length, bend } of fibres)
    for (let s = 0; s < 1; s += 0.01) {
      const a = angle + bend * (s - 0.5) * 0.3;
      const px = Math.floor((x + Math.cos(a) * length * (s - 0.5) + 2) * size) % size;
      const py = Math.floor((y + Math.sin(a) * length * (s - 0.5) + 2) * size) % size;
      fuzz[py * size + px] = 1;
    }
  return reliefTexture(size, 0.05, (u, v) => {
    const wale = u * KNIT.wales;
    const column = Math.floor(wale);
    const across = wale - column - 0.5;
    // Each half of a stitch leans in towards the middle of its column, making the V.
    const course = v * KNIT.courses + Math.abs(across) * 1.7;
    const along = course - Math.floor(course) - 0.5;
    const leg = (Math.abs(across) - 0.25) / 0.25;
    const loop = Math.sqrt(Math.max(0, 1 - leg * leg)) * (1 - 0.6 * (2 * along) ** 4);
    // Two plies, twisted round each other along each leg.
    const twist = 0.5 + 0.5 * Math.sin(2 * Math.PI * (course * 2 + leg * 0.9));
    const fibre = fuzz[Math.floor(v * size) * size + Math.floor(u * size)]!;
    return clamp(0.1 + loop * (0.5 + 0.1 * twist) + 0.14 * fibre, 0, 1);
  });
}
