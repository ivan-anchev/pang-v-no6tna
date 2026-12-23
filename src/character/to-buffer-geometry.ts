import { BufferAttribute, BufferGeometry } from 'three';
import type { PartGeometry, SkinnedPart } from './skinned-part';

export function toBufferGeometry(part: PartGeometry): BufferGeometry {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(part.positions, 3));
  geometry.setAttribute('normal', new BufferAttribute(part.normals, 3));
  geometry.setIndex(new BufferAttribute(part.indices, 1));
  for (const [name, { array, size }] of Object.entries(part.extras)) geometry.setAttribute(name, new BufferAttribute(array, size));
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
