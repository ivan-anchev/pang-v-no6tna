import type { Texture } from 'three';
import type { Node } from 'three/webgpu';
import {
  cross, dFdx, dFdy, dot, float, floor, fract, length, max, min, mix, normalize, positionView, sign, sin, texture, vec3,
} from 'three/tsl';

/** A point or a slope on the surface as it was modelled, before any pose moved it. */
type OnModel = Node<'vec3'>;

/** How far a slope may tip the light on a surface seen edge-on, where a pixel spans more of it than it can tell. */
const STEEPEST = 1.6;

/**
 * Tilts the view-space `normal` by a relief whose `slope` is known where the surface was modelled, so detail
 * sticks to a body or a cloth however it moves: how `at` runs across the screen says which way is which.
 */
export function tiltBySlope(normal: Node<'vec3'>, at: OnModel, slope: OnModel): Node<'vec3'> {
  const [acrossX, acrossY] = [dFdx(positionView), dFdy(positionView)];
  const [alongX, alongY] = [cross(acrossY, normal), cross(normal, acrossX)];
  const area = dot(acrossX, alongX);
  const rise = alongX.mul(dot(slope, dFdx(at))).add(alongY.mul(dot(slope, dFdy(at)))).mul(sign(area)).div(max(area.abs(), 1e-12));
  const steepest = length(slope).mul(STEEPEST);
  return normalize(normal.sub(rise.mul(min(1, steepest.div(max(length(rise), 1e-6))))));
}

/** A texture that runs through the model along all three axes, mixed by which way the surface faces. */
export interface Triplanar {
  x: Node<'vec4'>;
  y: Node<'vec4'>;
  z: Node<'vec4'>;
  weights: Node<'vec3'>;
}

export function triplanar(map: Texture, at: OnModel, facing: OnModel, sharpness: number): Triplanar {
  const raw = facing.abs().pow(vec3(sharpness));
  return {
    x: texture(map, at.zy),
    y: texture(map, at.xz),
    z: texture(map, at.xy),
    weights: raw.div(raw.x.add(raw.y).add(raw.z)),
  };
}

/** The height in the blue channel of a relief texture. */
export function reliefHeight({ x, y, z, weights }: Triplanar): Node<'float'> {
  return x.b.mul(weights.x).add(y.b.mul(weights.y)).add(z.b.mul(weights.z));
}

/** The slope in the red and green channels of a relief texture, along the axes it was sampled on. */
export function reliefSlope({ x, y, z, weights }: Triplanar): OnModel {
  return vec3(0, x.g.sub(0.5), x.r.sub(0.5)).mul(weights.x)
    .add(vec3(y.r.sub(0.5), 0, y.g.sub(0.5)).mul(weights.y))
    .add(vec3(z.r.sub(0.5), z.g.sub(0.5), 0).mul(weights.z));
}

/** Smooth noise from 0 to 1. */
export function valueNoise(at: Node<'vec3'>): Node<'float'> {
  const cell = floor(at);
  const raw = fract(at);
  const f = raw.mul(raw).mul(raw.mul(-2).add(3));
  const corner = (x: number, y: number, z: number) => fract(sin(dot(cell.add(vec3(x, y, z)), vec3(127.1, 311.7, 74.7))).mul(43758.5453));
  const row = (y: number, z: number) => mix(corner(0, y, z), corner(1, y, z), f.x);
  return mix(mix(row(0, 0), row(1, 0), f.y), mix(row(0, 1), row(1, 1), f.y), f.z);
}

/** `n` with a decimal point, as a node. */
export const grey = (n: number): Node<'vec3'> => vec3(float(n));
