import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RGBAFormat, RepeatWrapping } from 'three';
import type { Node } from 'three/webgpu';
import { cos, sin, texture, varying, vec2 } from 'three/tsl';
import { noise3 } from '../geometry/noise';
import { clamp, smoothstep as eased } from '../geometry/sdf';

/**
 * The part of a cloud at a `corner` of a quad that faces the camera: which way it faces there, how thick it is in `cloud.b`, and how fine in `cloud.a`.
 * It is one of four, turned its own way by its `seed`, and by `turned` radians on top.
 */
export function cloudAt(corner: Node<'vec2'>, seed: Node<'float'>, turned: Node<'float'>): { cloud: Node<'vec4'>; facing: Node<'vec2'> } {
  const turn = varying(seed.mul(2.4).add(turned));
  const [across, up] = [vec2(cos(turn), sin(turn)), vec2(sin(turn).negate(), cos(turn))];
  const at = varying(corner);
  const tile = varying(vec2(seed.mul(3.7).floor().mod(2), seed.mul(5.3).floor().mod(2)));
  const cloud = texture(clouds(), vec2(at.dot(across), at.dot(up)).mul(0.5).add(0.5).add(tile).mul(0.5));
  // Where it bulges towards the light it is bright, and its far side lies in its own shade.
  const bulge = cloud.xy.mul(2).sub(1);
  return { cloud, facing: across.mul(bulge.x).add(up.mul(bulge.y)).mul(0.9) };
}

/** Pixels across one cloud, with four of them in the picture. */
const CLOUD = 128;
let drawn: DataTexture | null = null;

/** Four clouds side by side: which way each part of them bulges, how thick it is, and how fine it is there. */
function clouds(): DataTexture {
  if (drawn) return drawn;
  const pixels = new Uint8Array(CLOUD * CLOUD * 16);
  for (let y = 0; y < CLOUD * 2; y++) for (let x = 0; x < CLOUD * 2; x++) {
    const which = Math.floor(x / CLOUD) + 2 * Math.floor(y / CLOUD);
    const [u, v] = [((x % CLOUD) + 0.5) / CLOUD * 2 - 1, ((y % CLOUD) + 0.5) / CLOUD * 2 - 1];
    const thick = thickness(u, v, which);
    const step = 4 / CLOUD;
    const slope = [thickness(u + step, v, which) - thickness(u - step, v, which), thickness(u, v + step, which) - thickness(u, v - step, which)].map((rise) => clamp(-rise * 1.5, -1, 1));
    const fine = noise3(u * 9 + which * 7, v * 9, 3) * 0.5 + 0.5;
    pixels.set([slope[0]! * 127 + 128, slope[1]! * 127 + 128, thick * 255, fine * 255], (y * CLOUD * 2 + x) * 4);
  }
  drawn = new DataTexture(pixels, CLOUD * 2, CLOUD * 2, RGBAFormat);
  [drawn.minFilter, drawn.magFilter] = [LinearMipmapLinearFilter, LinearFilter];
  drawn.wrapS = drawn.wrapT = RepeatWrapping;
  drawn.generateMipmaps = true;
  drawn.needsUpdate = true;
  return drawn;
}

/** How much smoke there is behind one point of a cloud, from 0 to 1: billows in billows, pulled about by each other. */
function thickness(u: number, v: number, which: number): number {
  const own = which * 11.3;
  const [pullX, pullY] = [noise3(u * 1.6 + own, v * 1.6, 1), noise3(u * 1.6, v * 1.6 + own, 5)];
  const [x, y] = [u + pullX * 0.35, v + pullY * 0.35];
  const billow = (size: number, layer: number) => noise3(x * size + own, y * size, layer) * 0.5 + 0.5;
  const billows = billow(1.7, 11) * 0.62 + billow(3.6, 17) * 0.27 + billow(7.5, 23) * 0.11;
  const round = 1 - eased(0.15, 1, Math.hypot(u, v));
  return clamp(round * (billows * 1.9 - 0.25), 0, 1);
}
