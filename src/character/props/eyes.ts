import { BufferAttribute, DataTexture, LinearMipmapLinearFilter, Mesh, MeshPhysicalMaterial, RGBAFormat, SphereGeometry, SRGBColorSpace } from 'three';
import { clamp, lerp, smoothstep, type Vec3 } from '../../geometry/sdf';
import { noise3 } from '../../geometry/noise';

const IRIS_RADIUS = 0.6;
const PUPIL_RADIUS = 0.19;
/** How many times steeper the cornea is than the eyeball under it. */
const CORNEA_TILT = 1.8;
/** Refractive index; a little stronger than a real eye's, so that the glint of a lamp still shows. */
const MIRRORING = 1.7;

/** An eyeball looking along +z, in centimetres. */
export function createEyeball(radius: number, colours: EyeColours): Mesh {
  const geometry = new SphereGeometry(radius, 64, 48).rotateX(Math.PI / 2);
  // Map the texture straight onto the front, so the iris gets most of its pixels.
  const { position, uv } = geometry.attributes;
  for (let i = 0; i < position!.count; i++) uv!.setXY(i, 0.5 + position!.getX(i) / (2 * radius), 0.5 + position!.getY(i) / (2 * radius));
  geometry.setAttribute('color', lidShade(geometry));
  domeCornea(geometry);
  return new Mesh(geometry, new MeshPhysicalMaterial({
    vertexColors: true,
    map: eyeTexture(IRIS_RADIUS / radius, PUPIL_RADIUS / radius, colours), roughness: 0.22, ior: MIRRORING, envMapIntensity: 0.12,
  }));
}

/** The cornea curves more tightly than the ball it sits on, so it finds a light to mirror wherever he looks. */
function domeCornea({ attributes: { position, normal } }: SphereGeometry): void {
  for (let i = 0; i < position!.count; i++) {
    const [x, y, z] = [position!.getX(i), position!.getY(i), position!.getZ(i)];
    if (z < 0) continue;
    const tilt = lerp(CORNEA_TILT, 1, smoothstep(IRIS_RADIUS * 0.8, IRIS_RADIUS * 1.25, Math.hypot(x, y)));
    const length = Math.hypot(x * tilt, y * tilt, z);
    normal!.setXYZ(i, (x * tilt) / length, (y * tilt) / length, z / length);
  }
}

/** The lids and lashes keep light off the top of the eyeball and out of its corners. */
function lidShade({ attributes: { position } }: SphereGeometry): BufferAttribute {
  const shade = new Float32Array(position!.count * 3);
  for (let i = 0; i < position!.count; i++) {
    const [x, y] = [Math.abs(position!.getX(i)), position!.getY(i)];
    shade.fill(0.72 * (1 - 0.8 * smoothstep(-0.2, 0.34, y)) * (1 - 0.6 * smoothstep(0.5, 1.2, x)) * (1 - 0.2 * smoothstep(-0.2, -0.45, y)), i * 3, i * 3 + 3);
  }
  return new BufferAttribute(shade, 3);
}

/** What blood shows through the white leaves of its red, green and blue. */
const VEINED: Vec3 = [1.087, 0.845, 0.827];

/** The colours of an eye, as sRGB from 0 to 255. */
export interface EyeColours {
  /** The iris round the pupil. */
  inner: Vec3;
  /** The iris further out. Its rim is always darker. */
  outer: Vec3;
  white: Vec3;
}

function eyeTexture(irisRadius: number, pupilRadius: number, { inner, outer, white }: EyeColours): DataTexture {
  const size = 768;
  const veined: Vec3 = [white[0] * VEINED[0], white[1] * VEINED[1], white[2] * VEINED[2]];
  const data = new Uint8Array(size * size * 4);
  for (let row = 0; row < size; row++)
    for (let column = 0; column < size; column++) {
      const x = (column + 0.5) / size * 2 - 1, y = (row + 0.5) / size * 2 - 1;
      const r = Math.hypot(x, y);
      const across = r / irisRadius;
      const fibres = 0.72 + 0.5 * noise3((x / r) * 16, (y / r) * 16, across * 1.6);
      const iris = mix(inner, outer, smoothstep(0.35, 0.75, across + 0.25 * noise3(x * 30, y * 30, 4)));
      const rim = 1 - 0.65 * smoothstep(0.78, 1, across);
      const ball = mix(white, veined, 0.5 * smoothstep(0.45, 1, r) + 0.25 * smoothstep(0.35, 0.6, noise3(x * 9, y * 22, 9)));
      const shaded = mix(mix([0, 0, 0], iris, fibres * rim), ball, smoothstep(0.96, 1.05, across));
      const pupil = 1 - 0.97 * smoothstep(pupilRadius * 1.08, pupilRadius * 0.94, r);
      data.set([...shaded.map((c) => clamp(c * pupil, 0, 255)), 255], (row * size + column) * 4);
    }
  const texture = new DataTexture(data, size, size, RGBAFormat);
  texture.colorSpace = SRGBColorSpace;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

function mix(a: Vec3, b: Vec3, t: number): Vec3 {
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
}
