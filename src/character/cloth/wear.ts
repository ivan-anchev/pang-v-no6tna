import { Mesh } from 'three';
import type { MeshPhysicalNodeMaterial } from 'three/webgpu';
import { Fn, normalLocal, vertexIndex } from 'three/tsl';
import { movedFrom } from '../materials/moved-from';
import type { LiveCloth } from './live-cloth';

/** A mesh that shows the clothes as they move. */
export function showCloth({ geometry, surface }: LiveCloth, material: MeshPhysicalNodeMaterial): Mesh {
  const now = Fn(() => {
    normalLocal.assign(surface.facing.element(vertexIndex).xyz);
    return surface.at.element(vertexIndex).xyz;
  })();
  material.positionNode = movedFrom(surface.before.element(vertexIndex).xyz, now);
  const mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}
