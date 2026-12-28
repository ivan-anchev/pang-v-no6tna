import { RepeatWrapping, type Texture } from 'three';
import type { Node } from 'three/webgpu';
import { cross, dFdx, dFdy, dot, normalize, vec3 } from 'three/tsl';
import type { Cut } from './cut';
import { loadTexture } from './load-texture';
import { triplanar } from './surface';
import { creaseRelief } from './textures';

/** Cloth scanned from real pieces. `fabrics/LICENSE.md` says whose. */
const SCANS = {
  cashmere: new URL('./fabrics/cashmere.avif', import.meta.url).href,
  jersey: new URL('./fabrics/jersey.avif', import.meta.url).href,
  twill: new URL('./fabrics/twill.avif', import.meta.url).href,
};

/** How much cloth a scan covers from edge to edge, in metres. */
const ACROSS = 0.267;

/** What cloth looks like from close by. */
export interface Fabric {
  /** Red and green: how the cloth rises along the picture's right and up. Blue: how light it is, 0.5 on the whole. */
  scan: Texture;
  /** How it creases when it is pushed together. The same for every cloth. */
  creases: Texture;
}

export async function loadFabric(name: keyof typeof SCANS): Promise<Fabric> {
  const [scan, creases] = await Promise.all([loadScan(name), creaseRelief()]);
  return { scan, creases };
}

async function loadScan(name: keyof typeof SCANS): Promise<Texture> {
  const scan = await loadTexture(SCANS[name]);
  scan.wrapS = scan.wrapT = RepeatWrapping;
  return scan;
}

/** What a garment sewn from `scan` shows of its threads, which run down each of its panels. */
export function threadsOf(scan: Texture, { flat, across, down }: Cut) {
  // Which way the cloth faced before it was draped: a fold turns the cloth, but not the threads in it.
  const facing = normalize(cross(dFdx(flat), dFdy(flat)));
  const onPanel = (v: Node<'vec3'>) => vec3(dot(v, across), dot(v, down), v.z);
  const { x: side, y: top, z: front, weights } = triplanar(scan, onPanel(flat).div(ACROSS), onPanel(facing), 6);
  const slope = (channel: Node<'float'>) => channel.sub(0.5).mul(2);
  return {
    /** How light it is against the colour it was dyed, 1 on the whole. */
    shade: side.b.mul(weights.x).add(top.b.mul(weights.y)).add(front.b.mul(weights.z)).mul(2),
    slope: across.mul(slope(top.r).mul(weights.y).add(slope(front.r).mul(weights.z)))
      .add(down.mul(slope(side.g).mul(weights.x).add(slope(front.g).mul(weights.z))))
      .add(vec3(0, 0, 1).mul(slope(side.r).mul(weights.x).add(slope(top.g).mul(weights.y)))),
  };
}
