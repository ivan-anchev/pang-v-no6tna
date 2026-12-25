import { BufferAttribute, Color, DataTexture, LinearMipmapLinearFilter, Mesh, RGBAFormat, SphereGeometry, SRGBColorSpace } from 'three';
import { dot, length, max, normalize, normalView, positionGeometry, positionViewDirection, pow, smoothstep as fade, vec3 } from 'three/tsl';
import { MeshPhysicalNodeMaterial, type Node } from 'three/webgpu';
import { describe } from '../../substance';
import { clamp, lerp, smoothstep, type Vec3 } from '../../geometry/sdf';
import { noise3 } from '../../geometry/noise';

const IRIS_RADIUS = 0.6;
const PUPIL_RADIUS = 0.19;
/** How many times steeper the cornea is than the eyeball under it. */
const CORNEA_TILT = 1.8;
/** Refractive index; a little stronger than a real eye's, so that the glint of a lamp still shows. */
const MIRRORING = 1.7;
/** Where the lamp that puts a spark in the eye stands, seen from the camera: a little to the right of it, and low enough to show under a heavy lid. */
const EYE_LIGHT = vec3(0.36, -0.28, 0);

/** An eyeball looking along +z, in centimetres. */
export function createEyeball(radius: number, look: EyeLook): Mesh {
  const geometry = new SphereGeometry(radius, 64, 48).rotateX(Math.PI / 2);
  // Map the texture straight onto the front, so the iris gets most of its pixels.
  const { position, uv } = geometry.attributes;
  for (let i = 0; i < position!.count; i++) uv!.setXY(i, 0.5 + position!.getX(i) / (2 * radius), 0.5 + position!.getY(i) / (2 * radius));
  geometry.setAttribute('color', lidShade(geometry, look.lidLowered));
  domeCornea(geometry);
  const material = new MeshPhysicalNodeMaterial({
    vertexColors: true,
    map: eyeTexture(IRIS_RADIUS / radius, PUPIL_RADIUS / radius, look), roughness: 0.22, ior: MIRRORING, envMapIntensity: 0.12, specularIntensity: look.mirrors,
  });
  material.emissiveNode = spark().mul(look.spark);
  const iris = vec3(...new Color().setRGB(...asShares(look.inner), SRGBColorSpace).toArray());
  return new Mesh(geometry, describe(material, { kind: 'eye', iris, irisRadius: IRIS_RADIUS, pupilRadius: PUPIL_RADIUS }));
}

const asShares = ([r, g, b]: Vec3): Vec3 => [r / 255, g / 255, b / 255];

/** A small lamp beside the camera, mirrored in the wet cornea. */
function spark(): Node<'vec3'> {
  const towardsLamp = normalize(positionViewDirection.add(EYE_LIGHT));
  const onCornea = fade(IRIS_RADIUS * 0.72, IRIS_RADIUS * 0.95, length(positionGeometry.xy)).oneMinus();
  return vec3(1, 0.96, 0.9).mul(pow(max(0, dot(normalView, towardsLamp)), 900)).mul(onCornea);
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

/** The lids and lashes keep light off the top of the eyeball, down to `lowered` centimetres further, and out of its corners. */
function lidShade({ attributes: { position } }: SphereGeometry, lowered: number): BufferAttribute {
  const shade = new Float32Array(position!.count * 3);
  for (let i = 0; i < position!.count; i++) {
    const [x, y] = [Math.abs(position!.getX(i)), position!.getY(i)];
    shade.fill(0.72 * (1 - 0.8 * smoothstep(-0.2, 0.34, y + lowered)) * (1 - 0.6 * smoothstep(0.5, 1.2, x)) * (1 - 0.2 * smoothstep(-0.2, -0.45, y)), i * 3, i * 3 + 3);
  }
  return new BufferAttribute(shade, 3);
}

/** What blood shows through the white leaves of its red, green and blue. */
const VEINED: Vec3 = [1.087, 0.845, 0.827];

/** What makes an eye his. Colours are sRGB from 0 to 255. */
export interface EyeLook {
  /** The iris round the pupil. */
  inner: Vec3;
  /** The iris further out. Its rim is always darker. */
  outer: Vec3;
  white: Vec3;
  /** How much lower than usual the shade of the upper lid falls, in centimetres. */
  lidLowered: number;
  /** How bright the spark of light in it is. */
  spark: number;
  /** How much of the room it mirrors, from 0 to 1. Deep in its socket an eye mirrors little but the shade it lies in. */
  mirrors: number;
}

/** Where his iris passes into the white, in shares of its radius. */
const LIMBUS = { from: 0.96, to: 1.05 };

function eyeTexture(irisRadius: number, pupilRadius: number, { inner, outer, white }: EyeLook): DataTexture {
  const size = 768;
  const veined: Vec3 = [white[0] * VEINED[0], white[1] * VEINED[1], white[2] * VEINED[2]];
  const irisAt = (x: number, y: number, r: number): Vec3 => {
    const across = r / irisRadius;
    const fibres = 0.72 + 0.5 * noise3((x / r) * 16, (y / r) * 16, across * 1.6);
    const iris = mix(inner, outer, smoothstep(0.35, 0.75, across + 0.25 * noise3(x * 30, y * 30, 4)));
    const rim = 1 - 0.65 * smoothstep(0.78, 1, across);
    return mix([0, 0, 0], iris, fibres * rim);
  };
  const whiteAt = (x: number, y: number, r: number): Vec3 => mix(white, veined, 0.5 * smoothstep(0.45, 1, r) + 0.25 * smoothstep(0.35, 0.6, noise3(x * 9, y * 22, 9)));
  /** Only what shows there is worked out: the noise in both takes most of the time. */
  const colourAt = (x: number, y: number, r: number): Vec3 => {
    const ball = smoothstep(LIMBUS.from, LIMBUS.to, r / irisRadius);
    if (ball === 0) return irisAt(x, y, r);
    if (ball === 1) return whiteAt(x, y, r);
    return mix(irisAt(x, y, r), whiteAt(x, y, r), ball);
  };
  const data = new Uint8Array(size * size * 4).fill(255);
  for (let row = 0; row < size; row++)
    for (let column = 0; column < size; column++) {
      const x = (column + 0.5) / size * 2 - 1, y = (row + 0.5) / size * 2 - 1;
      const r = Math.hypot(x, y);
      const pupil = 1 - 0.97 * smoothstep(pupilRadius * 1.08, pupilRadius * 0.94, r);
      const colour = colourAt(x, y, r);
      for (let channel = 0; channel < 3; channel++) data[(row * size + column) * 4 + channel] = clamp(colour[channel]! * pupil, 0, 255);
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
