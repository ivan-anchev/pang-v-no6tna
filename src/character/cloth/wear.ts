import { Mesh, type BufferGeometry } from 'three';
import type { MeshStandardNodeMaterial, Node } from 'three/webgpu';
import { Fn, attribute, normalLocal, property, vertexIndex } from 'three/tsl';
import { movedFrom } from '../materials/moved-from';
import { beforeSetBack, setBack } from '../materials/set-back';
import type { ClothSurface } from './surface';

/**
 * Which way the cloth under a vertex of the clothes faces, once its `positionNode` has said where it is. Turned-in edges and what
 * is sewn on face ways of their own, but have to go this way with the cloth to stay on it.
 */
export const outOfCloth = property('vec3', 'outOfCloth');

/** A mesh that shows some of the clothes' triangles as they move, `out` metres off the cloth. `under` says how far to set back what another garment covers. */
export function showCloth(surface: ClothSurface, geometry: BufferGeometry, material: MeshStandardNodeMaterial, { out = 0, under }: { out?: number; under?: Node<'float'> | undefined } = {}): Mesh {
  const seen = (place: Node<'vec3'>) => (under ? setBack(place, under) : place);
  const now = Fn(() => {
    normalLocal.assign(surface.facing.element(vertexIndex).xyz);
    outOfCloth.assign(surface.facing.element(attribute<'uint'>('aLiesOn', 'uint')).xyz);
    return seen(surface.at.element(vertexIndex).xyz.add(normalLocal.mul(out)));
  })();
  material.positionNode = movedFrom(seen(surface.before.element(vertexIndex).xyz), now);
  if (under) material.receivedShadowPositionNode = beforeSetBack(under);
  const mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  mesh.castShadow = out === 0;
  return mesh;
}
