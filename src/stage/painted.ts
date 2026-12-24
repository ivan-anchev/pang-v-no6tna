import { HalfFloatType, LinearMipmapLinearFilter, RenderTarget, RepeatWrapping, UnsignedByteType, type Texture } from 'three';
import { NodeMaterial, QuadMesh, type Node, type WebGPURenderer } from 'three/webgpu';
import { dot, floor, fract, mix, sin, uv, vec2, vec3 } from 'three/tsl';

/** Paints a texture once, on the graphics card. `colour` gets a point from 0 to 1 each way; what it returns repeats without a seam if it wraps its noise. */
export function paint(renderer: WebGPURenderer, size: number, colour: (at: Node<'vec2'>) => Node<'vec4'>, { fine = false } = {}): Texture {
  const target = new RenderTarget(size, size, { depthBuffer: false, generateMipmaps: true, minFilter: LinearMipmapLinearFilter, type: fine ? HalfFloatType : UnsignedByteType });
  const { texture } = target;
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.anisotropy = 8;
  const material = new NodeMaterial();
  material.fragmentNode = colour(uv());
  const before = renderer.getRenderTarget();
  renderer.setRenderTarget(target);
  new QuadMesh(material).render(renderer);
  renderer.setRenderTarget(before);
  material.dispose();
  return texture;
}

/** Smooth noise from 0 to 1 on a grid of `cells` across the texture, and `rows` down it, the same at either edge. */
export function tileNoise(at: Node<'vec2'>, cells: number, seed: number, rows = cells): Node<'float'> {
  const place = at.mul(vec2(cells, rows));
  const cell = floor(place);
  const raw = fract(place);
  const f = raw.mul(raw).mul(raw.mul(-2).add(3));
  const corner = (x: number, y: number) => {
    const wrapped = cell.add(vec2(x, y)).mod(vec2(cells, rows));
    return fract(sin(dot(vec3(wrapped, seed), vec3(127.1, 311.7, 74.7))).mul(43758.5453));
  };
  return mix(mix(corner(0, 0), corner(1, 0), f.x), mix(corner(0, 1), corner(1, 1), f.x), f.y);
}

/** Noise with ever finer noise on top, each octave half as strong. */
export function layeredNoise(at: Node<'vec2'>, cells: number, octaves: number, seed: number): Node<'float'> {
  const layers = Array.from({ length: octaves }, (_, i) => tileNoise(at, cells * 2 ** i, seed + i * 17).mul(0.5 ** (i + 1)));
  return layers.reduce((sum, layer) => sum.add(layer)).div(1 - 0.5 ** octaves);
}
