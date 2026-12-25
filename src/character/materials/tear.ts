import { AdditiveBlending } from 'three';
import { MeshPhysicalNodeMaterial } from 'three/webgpu';

/** Clear water along the edge of a lid: all there is to see of it is what it mirrors. */
export function createTearMaterial(): MeshPhysicalNodeMaterial {
  const material = new MeshPhysicalNodeMaterial({ color: 0x000000, roughness: 0.16, ior: 1.34, envMapIntensity: 0.6 });
  material.transparent = true;
  material.depthWrite = false;
  material.blending = AdditiveBlending;
  return material;
}
