import { BufferAttribute, FrontSide, type BufferGeometry, type Material } from 'three';
import { NodeMaterial, type Node, type NodeBuilder } from 'three/webgpu';
import { attribute, materialColor, normalLocal, texture, uv, vec3, vertexColor } from 'three/tsl';
import { collectEdges } from '../../geometry/topology';

/** Makes `material` stand, move and be cut out like what something was made with. Only how it is coloured and lit is left to it. */
export function shapedLike<Drawn extends NodeMaterial>(made: Material, material: Drawn): Drawn {
  material.side = made.side ?? FrontSide;
  if ('color' in made) Object.assign(material, { color: made.color });
  if (!(made instanceof NodeMaterial)) return material;
  const { positionNode, vertexNode, maskNode, receivedShadowPositionNode, lightsNode, normalNode: _tilted } = made;
  return Object.assign(material, { positionNode, vertexNode, maskNode, receivedShadowPositionNode, lightsNode });
}

/** The colour of something that has no more to say about it than its material. */
export function plainColour(made: Material): Node<'vec3'> {
  if (made instanceof NodeMaterial && made.colorNode) return vec3((made.colorNode as Node<'vec4'>).rgb);
  const dye = 'map' in made && made.map ? texture(made.map as Parameters<typeof texture>[0], uv()).rgb : materialColor.rgb;
  return made.vertexColors ? dye.mul(vertexColor().rgb) : dye;
}

/** Times the way a face turns is smoothed over its neighbours: until the nose, cheeks and brow are left, and no more. */
const SMOOTHINGS = 14;
const BROAD = 'aBroad';

/** Shades `material` by the broad forms of `geometry` instead of every bump on it. */
export function shadeBroadly<Drawn extends NodeMaterial>(material: Drawn, geometry: BufferGeometry): Drawn {
  if (!geometry.hasAttribute(BROAD)) geometry.setAttribute(BROAD, new BufferAttribute(broadNormals(geometry), 3));
  const place = material.setupPosition.bind(material);
  // Set before the bones turn it, so that it turns with them.
  material.setupPosition = (builder: NodeBuilder) => {
    normalLocal.assign(attribute<'vec3'>(BROAD, 'vec3'));
    return place(builder);
  };
  return material;
}

function broadNormals(geometry: BufferGeometry): Float32Array {
  const [position, normal] = [geometry.getAttribute('position'), geometry.getAttribute('normal')];
  const spot = spotsOf(position.array, position.count);
  const links = [...collectEdges(Uint32Array.from(geometry.index!.array, (v) => spot[v]!)).values()];
  let ways: Float32Array<ArrayBufferLike> = new Float32Array(position.count * 3);
  for (let v = 0; v < position.count; v++) ways.set([normal.getX(v), normal.getY(v), normal.getZ(v)], spot[v]! * 3);
  for (let round = 0; round < SMOOTHINGS; round++) {
    const next = Float32Array.from(ways);
    for (const { a, b } of links) for (let axis = 0; axis < 3; axis++) {
      next[a * 3 + axis]! += ways[b * 3 + axis]!;
      next[b * 3 + axis]! += ways[a * 3 + axis]!;
    }
    for (let v = 0; v < next.length; v += 3) {
      const length = Math.hypot(next[v]!, next[v + 1]!, next[v + 2]!) || 1;
      for (let axis = 0; axis < 3; axis++) next[v + axis]! /= length;
    }
    ways = next;
  }
  return Float32Array.from({ length: position.count * 3 }, (_, i) => ways[spot[Math.floor(i / 3)]! * 3 + (i % 3)]!);
}

/** For each vertex, the first one in the same place: where a picture on the surface has a seam, there are two. */
function spotsOf(positions: ArrayLike<number>, count: number): Uint32Array {
  const first = new Map<string, number>();
  return Uint32Array.from({ length: count }, (_, v) => {
    const key = [0, 1, 2].map((axis) => Math.round(positions[v * 3 + axis]! * 1e5)).join();
    if (!first.has(key)) first.set(key, v);
    return first.get(key)!;
  });
}
