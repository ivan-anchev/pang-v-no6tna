import { BufferAttribute, BufferGeometry, InterleavedBuffer, InterleavedBufferAttribute } from 'three';
import type { PartGeometry, SkinnedPart } from './skinned-part';

export function toBufferGeometry(part: PartGeometry): BufferGeometry {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(part.positions, 3));
  geometry.setAttribute('normal', new BufferAttribute(part.normals, 3));
  geometry.setIndex(new BufferAttribute(part.indices, 1));
  addExtras(geometry, part.extras);
  return geometry;
}

/** Keeps all the extras in one buffer: a graphics card takes only eight at a time. */
function addExtras(geometry: BufferGeometry, extras: PartGeometry['extras']): void {
  const entries = Object.entries(extras);
  if (entries.length === 0) return;
  const stride = entries.reduce((sum, [, { size }]) => sum + size, 0);
  const count = geometry.getAttribute('position').count;
  const shared = new InterleavedBuffer(new Float32Array(count * stride), stride);
  let offset = 0;
  for (const [name, { array, size }] of entries) {
    for (let v = 0; v < count; v++) for (let c = 0; c < size; c++) shared.array[v * stride + offset + c] = array[v * size + c]!;
    geometry.setAttribute(name, new InterleavedBufferAttribute(shared, size, offset));
    offset += size;
  }
}

/** A surface whose vertices are placed on the graphics card: only its triangles and extras, those of several pieces end to end. */
export function toClothGeometry(pieces: readonly PartGeometry['extras'][], indices: Uint32Array): BufferGeometry {
  const extras = Object.fromEntries(Object.entries(pieces[0]!).map(([name, { size }]) => (
    [name, { size, array: Float32Array.from(pieces.flatMap((piece) => [...piece[name]!.array])) }]
  )));
  const [{ array, size }] = Object.values(extras) as [PartGeometry['extras'][string]];
  const geometry = new BufferGeometry();
  geometry.setIndex(new BufferAttribute(indices, 1));
  // Three.js wants both, though they are worked out anew every frame.
  for (const name of ['position', 'normal']) geometry.setAttribute(name, new BufferAttribute(new Float32Array((array.length / size) * 3), 3));
  addExtras(geometry, extras);
  return geometry;
}

/** Drawn with all of its triangles until `drawDetail` says otherwise. */
export function toSkinnedGeometry(part: SkinnedPart): BufferGeometry {
  const { indices, coarseIndices } = part;
  const geometry = toBufferGeometry(coarseIndices ? { ...part, indices: Uint32Array.from([...indices, ...coarseIndices]) } : part);
  if (coarseIndices) geometry.setDrawRange(0, indices.length);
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

/** Draws a skinned part with all of its triangles, or only the few that show from far away. */
export function drawDetail(geometry: BufferGeometry, { indices, coarseIndices }: SkinnedPart, close: boolean): void {
  if (close || !coarseIndices) geometry.setDrawRange(0, indices.length);
  else geometry.setDrawRange(indices.length, coarseIndices.length);
}
