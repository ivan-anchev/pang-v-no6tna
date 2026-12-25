import { DataTexture, LinearMipmapLinearFilter, RGBAFormat, SRGBColorSpace } from 'three';
import { noise3 } from '../../geometry/noise';
import { clamp, lerp, smoothstep, type Vec3 } from '../../geometry/sdf';

/** What makes an eye his. Colours are sRGB from 0 to 255. */
export interface EyeColours {
  /** The iris round the pupil. */
  inner: Vec3;
  /** The iris further out. Its rim is always darker. */
  outer: Vec3;
  white: Vec3;
}

/** The size of his pupil, in shares of his iris. */
const PUPIL = 0.3;

/** An iris seen straight on, from edge to edge: fibres that run out from the pupil, thinner spots between them, and a wavy ring where the two colours meet. */
export function paintIris({ inner, outer }: EyeColours): DataTexture {
  return painted(384, (x, y) => {
    const r = Math.hypot(x, y);
    const [across, up] = [x / r, y / r];
    const fibres = noise3(across * 21, up * 21, r * 1.1) + 0.6 * noise3(across * 46 + 9, up * 46, r * 2.1);
    const thin = smoothstep(0.25, 0.6, noise3(across * 5.5, up * 5.5, r * 4.4 + 20)) * smoothstep(0.42, 0.55, r) * smoothstep(0.92, 0.75, r);
    const ring = 0.52 + 0.05 * noise3(across * 4, up * 4, 7);
    const colour = mix(inner, outer, smoothstep(ring - 0.09, ring + 0.13, r + 0.05 * fibres));
    const light = (0.86 + 0.42 * fibres) * (1 - 0.42 * thin) * (1 + 0.28 * Math.exp(-(((r - ring) / 0.05) ** 2)));
    const rim = 1 - 0.72 * smoothstep(0.8, 1, r);
    const pupil = smoothstep(PUPIL * 0.94, PUPIL * 1.1, r + 0.006 * fibres);
    return scaled(colour, light * rim * lerp(0.012, 1, pupil));
  });
}

/** What blood shows through the white leaves of its red, green and blue. */
const VEINED: Vec3 = [1.0, 0.66, 0.6];

/** The front half of the white, seen straight on: veins that come in from both corners and thin out before they reach the iris. */
export function paintWhite({ white }: EyeColours): DataTexture {
  return painted(384, (x, y) => {
    const r = Math.hypot(x, y);
    const wander = 0.09 * noise3(x * 5, y * 5, 31) + 0.03 * noise3(x * 15, y * 15, 5);
    const vein = (often: number, seed: number) => smoothstep(0.93, 1, 1 - Math.abs(noise3(x * often * 0.35, (y + wander) * often, seed)) * 2.2);
    const veins = (vein(9, 3) + 0.6 * vein(19, 12)) * smoothstep(0.42, 0.95, r);
    const pinker = 0.2 * smoothstep(0.45, 1, r) + 0.08 * noise3(x * 4, y * 4, 2);
    return mix(white, [white[0] * VEINED[0], white[1] * VEINED[1], white[2] * VEINED[2]], clamp(0.55 * veins + pinker, 0, 1));
  });
}

/** `colourAt` goes by how far from the middle a point is, from -1 to 1 each way. */
function painted(size: number, colourAt: (x: number, y: number) => Vec3): DataTexture {
  const data = new Uint8Array(size * size * 4).fill(255);
  for (let row = 0; row < size; row++)
    for (let column = 0; column < size; column++) {
      const colour = colourAt(((column + 0.5) / size) * 2 - 1, ((row + 0.5) / size) * 2 - 1);
      for (let channel = 0; channel < 3; channel++) data[(row * size + column) * 4 + channel] = clamp(colour[channel]!, 0, 255);
    }
  const texture = new DataTexture(data, size, size, RGBAFormat);
  texture.colorSpace = SRGBColorSpace;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

const mix = (a: Vec3, b: Vec3, t: number): Vec3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const scaled = ([r, g, b]: Vec3, by: number): Vec3 => [r * by, g * by, b * by];
