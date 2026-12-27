import { BufferAttribute, BufferGeometry } from 'three';
import type { Vec3 } from '../../geometry/sdf';
import type { ActingPart } from './acting';

/** One of the meshes of his head, in head space. */
export interface PackedMesh {
  indices: Uint32Array;
  /** By the names they have in his materials. */
  attributes: Record<string, { array: Float32Array; size: number }>;
  /** How far each of `LIKENESS_MOVES` takes every point and what it does to the way it faces. Only his skin has them. */
  moves: { positions: Float32Array; normals: Float32Array }[];
}

/** Where an eye sits in his head and how big it is, in centimetres. */
export interface EyePlace {
  at: Vec3;
  radius: number;
}

/** What `pnpm pack-head` makes: the shape of his head. */
export interface PackedHead {
  meshes: Record<ActingPart, PackedMesh>;
  eyes: Record<'L' | 'R', EyePlace>;
}

export function geometryOf({ indices, attributes, moves }: PackedMesh): BufferGeometry {
  const geometry = new BufferGeometry();
  geometry.setIndex(new BufferAttribute(indices, 1));
  for (const [name, { array, size }] of Object.entries(attributes)) geometry.setAttribute(name, new BufferAttribute(array, size));
  if (moves.length > 0) {
    geometry.morphAttributes.position = moves.map(({ positions }) => new BufferAttribute(positions, 3));
    geometry.morphAttributes.normal = moves.map(({ normals }) => new BufferAttribute(normals, 3));
  }
  return geometry;
}
