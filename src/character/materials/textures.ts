import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, RGBAFormat } from 'three';
import { createRandom } from '../../geometry/noise';
import { clamp, lerp, smoothstep } from '../../geometry/sdf';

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

/** Edge to edge of the relief of creases, in metres, and the steepest slope it holds: over the whole of it slopes come to about 1. */
export const CREASES = { tile: 0.26, steepest: 3 };

let creases: DataTexture | undefined;

/** Creases in cloth pushed together from left and right: rounded folds with sharp valleys between them, which wander, run together and end. */
export function creaseRelief(): DataTexture {
  creases ??= createCreaseRelief();
  return creases;
}

function createCreaseRelief(): DataTexture {
  const random = createRandom(53);
  const [bend, broad, narrow, uneven] = [wrappedNoise(4, 5, random), wrappedNoise(10, 3, random), wrappedNoise(21, 6, random), wrappedNoise(5, 4, random)];
  // From one valley to the next cloth is round: only there does it turn sharply.
  const folds = (n: number) => Math.sqrt(n * n + 0.004);
  return reliefTexture(512, 0.05, (u, v) => {
    const across = u + 0.045 * bend(u, v);
    return clamp(0.12 + 0.95 * folds(broad(across, v)) + 0.3 * (0.6 + 0.7 * uneven(u, v)) * folds(narrow(across, v)), 0, 1);
  });
}

/** Smooth noise from -1 to 1 with `across` by `down` cells to a tile, which it repeats without a seam. */
function wrappedNoise(across: number, down: number, random: () => number): HeightField {
  const corners = Float32Array.from({ length: across * down }, () => random() * 2 - 1);
  const corner = (x: number, y: number) => corners[(((y % down) + down) % down) * across + (((x % across) + across) % across)]!;
  return (u, v) => {
    const [x, y] = [u * across, v * down];
    const [left, top] = [Math.floor(x), Math.floor(y)];
    const [fx, fy] = [smoothstep(0, 1, x - left), smoothstep(0, 1, y - top)];
    return lerp(lerp(corner(left, top), corner(left + 1, top), fx), lerp(corner(left, top + 1), corner(left + 1, top + 1), fx), fy);
  };
}
