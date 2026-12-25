import { BufferAttribute, BufferGeometry, InterleavedBuffer, InterleavedBufferAttribute } from 'three';
import { interleave, type Interleaved } from './interleaved';
import type { PartGeometry, SkinnedPart } from './skinned-part';

export function toBufferGeometry(part: PartGeometry): BufferGeometry {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(part.positions, 3));
  geometry.setAttribute('normal', new BufferAttribute(part.normals, 3));
  geometry.setIndex(new BufferAttribute(part.indices, 1));
  if (Object.keys(part.extras).length > 0) addExtras(geometry, interleave([part.extras]));
  return geometry;
}

function addExtras(geometry: BufferGeometry, { array, stride, inputs }: Interleaved): void {
  const shared = new InterleavedBuffer(array, stride);
  for (const [name, { offset, size }] of Object.entries(inputs)) geometry.setAttribute(name, new InterleavedBufferAttribute(shared, size, offset));
}

/** A surface of `count` vertices that are placed on the graphics card: only its triangles and its extras. */
export function toClothGeometry(count: number, indices: Uint32Array, extras: Interleaved): BufferGeometry {
  const geometry = new BufferGeometry();
  geometry.setIndex(new BufferAttribute(indices, 1));
  // Three.js wants both, though they are worked out anew every frame.
  for (const name of ['position', 'normal']) geometry.setAttribute(name, new BufferAttribute(new Float32Array(count * 3), 3));
  addExtras(geometry, extras);
  return geometry;
}

export function toSkinnedGeometry(part: SkinnedPart): BufferGeometry {
  const geometry = toBufferGeometry(part);
  geometry.setAttribute('skinIndex', new BufferAttribute(part.skinIndices, 4));
  geometry.setAttribute('skinWeight', new BufferAttribute(part.skinWeights, 4));
  if (part.morphs.length > 0) {
    geometry.morphTargetsRelative = true;
    geometry.morphAttributes['position'] = part.morphs.map(({ positions }) => new BufferAttribute(positions, 3));
    geometry.morphAttributes['normal'] = part.morphs.map(({ normals }) => new BufferAttribute(normals, 3));
    geometry.morphAttributes['color'] = part.morphs.map(({ colours }) => new BufferAttribute(colours, 4));
  }
  return geometry;
}
