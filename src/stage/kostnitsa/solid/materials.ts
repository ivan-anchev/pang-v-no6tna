import type { DirectionalLight } from 'three';
import { MeshStandardNodeMaterial, type Node, type WebGPURenderer } from 'three/webgpu';
import { attribute, float, floor, fract, fwidth, lights, min, mix, positionWorld, sin, smoothstep, texture, uv, vec2, vec3, vec4, vertexColor } from 'three/tsl';
import { describe } from '../../../substance';
import { layeredNoise, paint, tileNoise } from '../../painted';

/** Metres one repeat of the stone's grain covers. */
const GRAIN = 1.1;
/** How often the streaks that rain left repeat across a wall and down it, in metres. */
const STREAKS = { across: 3.7, down: 13 };

export interface Stone {
  /** Everything built, in the colours and the wear it was given. */
  built: MeshStandardNodeMaterial;
  /** The granite slabs that `lamp` lights, laid in rows along x. */
  paved: (lamp: DirectionalLight) => MeshStandardNodeMaterial;
}

/** Materials for whatever is built. `sun` lights all of it but the slabs the men stand on. */
export function createStone(renderer: WebGPURenderer, sun: DirectionalLight): Stone {
  // Red: grains. Green: blotches. Blue: streaks that run down.
  const worn = paint(renderer, 1024, (at) => vec4(
    layeredNoise(at, 70, 3, 5), layeredNoise(at, 5, 4, 23), tileNoise(at, 31, 47, 3).mul(0.6).add(tileNoise(at, 83, 53, 5).mul(0.4)), 1,
  ));
  const grained = (place: Node<'vec2'>) => {
    const stone = texture(worn, place.div(GRAIN));
    return stone.r.sub(0.5).mul(0.5).add(texture(worn, place.div(GRAIN * 4.3)).g.sub(0.5).mul(0.26)).add(1);
  };

  const built = new MeshStandardNodeMaterial({ metalness: 0 });
  const surface = attribute<'vec3'>('aSurface', 'vec3');
  const streaks = smoothstep(0.36, 0.64, texture(worn, uv().div(vec2(STREAKS.across, STREAKS.down))).b);
  const colour = vertexColor().rgb.mul(mix(float(1), grained(uv()), surface.x)).mul(mix(vec3(1), vec3(0.34, 0.33, 0.33), streaks.mul(surface.z)));
  Object.assign(built, { colorNode: vec4(colour, 1), roughnessNode: surface.y, lightsNode: lights([sun]) });
  describe(built, { kind: 'scenery', colour });

  return {
    built,
    paved: (lamp) => {
      const slabs = slabsAt(positionWorld.xz);
      const stone = mix(vec3(0.222, 0.229, 0.2), vec3(0.27, 0.278, 0.243), slabs.tone).mul(grained(positionWorld.xz)).mul(slabs.joint.mul(-0.42).add(1));
      const paving = new MeshStandardNodeMaterial({ metalness: 0, roughness: 0.94 });
      Object.assign(paving, { colorNode: vec4(stone, 1), lightsNode: lights([lamp]) });
      return describe(paving, { kind: 'scenery', colour: stone });
    },
  };
}

/** How long and deep a slab is, and how wide the gap between two, in metres. */
const SLAB = { long: 1.5, deep: 0.92, gap: 0.013 };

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
