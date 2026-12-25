import { Mesh, type BufferGeometry } from 'three';
import type { MeshStandardNodeMaterial, Node } from 'three/webgpu';
import { Fn, normalLocal, varying, vertexIndex } from 'three/tsl';
import type { Hang } from '../materials/creases';
import { movedFrom } from '../materials/moved-from';
import { beforeSetBack, setBack } from '../materials/set-back';
import type { ClothSurface } from './surface';

/** What a fabric needs to know about how the clothes hang at each point. */
export function hangOf({ facing, squeezed }: ClothSurface): Hang {
  return { foldDepth: varying(facing.element(vertexIndex).w), squeezed: varying(squeezed.element(vertexIndex)) };
}

/** A mesh that shows some of the clothes' triangles as they move, `out` metres off the cloth. `under` says how far to set back what another garment covers. */
export function showCloth(surface: ClothSurface, geometry: BufferGeometry, material: MeshStandardNodeMaterial, { out = 0, under }: { out?: number; under?: Node<'float'> | undefined } = {}): Mesh {
  const seen = (place: Node<'vec3'>) => (under ? setBack(place, under) : place);
  const now = Fn(() => {
    normalLocal.assign(surface.facing.element(vertexIndex).xyz);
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
