import { Mesh, type BufferGeometry } from 'three';
import type { MeshStandardNodeMaterial } from 'three/webgpu';
import { Fn, normalLocal, vertexIndex } from 'three/tsl';
import { movedFrom } from '../materials/moved-from';
import type { ClothSurface } from './surface';

/** A mesh that shows some of the clothes' triangles as they move, `out` metres off the cloth. */
export function showCloth(surface: ClothSurface, geometry: BufferGeometry, material: MeshStandardNodeMaterial, out = 0): Mesh {
  const now = Fn(() => {
    normalLocal.assign(surface.facing.element(vertexIndex).xyz);
    return surface.at.element(vertexIndex).xyz.add(normalLocal.mul(out));
  })();
  material.positionNode = movedFrom(surface.before.element(vertexIndex).xyz, now);
  const mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  mesh.castShadow = out === 0;
  return mesh;
}
