import type { DirectionalLight } from 'three';
import { MeshStandardNodeMaterial, type Node, type WebGPURenderer } from 'three/webgpu';
import { attribute, float, floor, fract, fwidth, length, lights, min, mix, normalWorldGeometry, positionWorld, sin, smoothstep, texture, uv, vec2, vec3, vec4, vertexColor } from 'three/tsl';
import { describe } from '../../../substance';
import { layeredNoise, paint, tileNoise } from '../../painted';

/** Metres one repeat of the stone's grain covers. */
const GRAIN = 0.95;
/** How often the runs that rain left repeat along a wall and down it, in metres. */
const RUNS = { along: 6.1, down: 17 };

export interface Stone {
  /** Everything built, in the colours and the wear it was given. */
  built: MeshStandardNodeMaterial;
  /** The granite slabs that `lamp` lights, laid in rows along x. */
  paved: (lamp: DirectionalLight) => MeshStandardNodeMaterial;
}

/** Materials for whatever is built. `sun` lights all of it but the slabs the men stand on. */
export function createStone(renderer: WebGPURenderer, sun: DirectionalLight): Stone {
  // Red: dark and pale grains of mica and feldspar. Green: blotches. Blue: the few runs where rain comes down.
  // Pushed about, or the squares that the noise is made on would show.
  const pushed = (at: Node<'vec2'>, cells: number, seed: number) => at.add(vec2(tileNoise(at, cells * 2, seed + 71), tileNoise(at, cells * 2, seed + 73)).sub(0.5).mul(1.1 / cells));
  const speckles = (at: Node<'vec2'>, cells: number, seed: number) => smoothstep(0.56, 0.88, tileNoise(pushed(at, cells, seed), cells, seed));
  const worn = paint(renderer, 1024, (at) => vec4(
    float(0.5).add(speckles(at, 170, 7).mul(0.3)).sub(speckles(at, 150, 11).mul(0.45)).sub(speckles(at, 67, 13).mul(0.35)).add(speckles(at, 43, 19).mul(0.25)).add(tileNoise(at, 331, 17).sub(0.5).mul(0.2)),
    layeredNoise(at, 5, 4, 23),
    smoothstep(0.42, 0.9, tileNoise(at, 19, 47, 2)).mul(tileNoise(at, 97, 53, 4).mul(0.6).add(0.4)), 1,
  ));
  const grained = (place: Node<'vec2'>) => {
    const speckled = texture(worn, place.div(GRAIN)).r.sub(0.47).mul(0.72);
    return speckled.add(texture(worn, place.div(GRAIN * 5.9)).g.sub(0.5).mul(0.3)).add(1);
  };

  const built = new MeshStandardNodeMaterial({ metalness: 0 });
  const surface = attribute<'vec3'>('aSurface', 'vec3');
  // Rain runs down whole walls, from stone to stone, and never over what lies flat. Each wall has its own.
  const faces = normalWorldGeometry.xz.div(length(normalWorldGeometry.xz).max(1e-3));
  const alongWall = positionWorld.x.mul(faces.y).sub(positionWorld.z.mul(faces.x)).add(positionWorld.xz.dot(faces).mul(2.3));
  const runs = texture(worn, vec2(alongWall, positionWorld.y).div(vec2(RUNS.along, RUNS.down))).b.mul(normalWorldGeometry.y.abs().oneMinus());
  const blackened = texture(worn, vec2(alongWall, positionWorld.y).div(3.1)).g.sub(0.35).mul(1.6).clamp(0, 1);
  const weather = surface.z.mul(runs.mul(0.75).add(blackened.mul(0.42)));
  // What lies flat is dusty and walked on, and paler than the sides.
  const trodden = normalWorldGeometry.y.max(0).mul(surface.x).mul(vec3(0.38, 0.33, 0.22)).add(1);
  const colour = vertexColor().rgb.mul(mix(float(1), grained(uv()), surface.x)).mul(weather.oneMinus().max(0.2)).mul(trodden);
  Object.assign(built, { colorNode: vec4(colour, 1), roughnessNode: surface.y, lightsNode: lights([sun]) });
  describe(built, { kind: 'scenery', colour });

  return {
    built,
    paved: (lamp) => {
      const slabs = slabsAt(positionWorld.xz);
      const stone = mix(vec3(0.222, 0.229, 0.2), vec3(0.27, 0.278, 0.243), slabs.tone).mul(grained(positionWorld.xz)).mul(slabs.joint.mul(-0.42).add(1)).mul(smoothstep(0.5, 0.72, texture(worn, positionWorld.xz.div(9.7)).g).mul(-0.16).add(1));
      const paving = new MeshStandardNodeMaterial({ metalness: 0, roughness: 0.94 });
      Object.assign(paving, { colorNode: vec4(stone, 1), lightsNode: lights([lamp]) });
      return describe(paving, { kind: 'scenery', colour: stone });
    },
  };
}

/** How long and deep a slab is, and how wide the gap between two, in metres. */
export const SLAB = { long: 1.5, deep: 0.92, gap: 0.013 };

/** Which slab of the paving a place is on: how light that one is, and 1 in the joints between them, which fade out where they are finer than a pixel. */
function slabsAt(place: Node<'vec2'>): { tone: Node<'float'>; joint: Node<'float'> } {
  const row = floor(place.y.div(SLAB.deep));
  const chance = (seed: Node<'float'>) => fract(sin(seed.mul(78.233)).mul(43758.5453));
  const across = place.x.div(SLAB.long).add(chance(row.add(3)).mul(0.5)).add(row.mod(2).mul(0.5));
  const tone = chance(floor(across).add(row.mul(37.1)));
  const beside = (at: Node<'float'>, size: number) => {
    const part = fract(at);
    return min(part, part.oneMinus()).mul(size);
  };
  const line = (away: Node<'float'>, along: Node<'float'>) => {
    const pixel = fwidth(along).max(1e-4);
    return smoothstep(pixel.add(SLAB.gap), 0, away).mul(min(1, float(SLAB.gap * 3).div(pixel)));
  };
  return { tone, joint: line(beside(across, SLAB.long), place.x).max(line(beside(place.y.div(SLAB.deep), SLAB.deep), place.y)) };
}
