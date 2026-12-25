import { DirectionalLight, Vector3 } from 'three';
import { SUN } from './layout';

/** The layer of whatever throws shadows in the far sun. No camera shows it. */
export const CASTERS = 1;

/** The middle of what it throws shadows on, and half its width, in metres. */
const MIDDLE = new Vector3(-4, 0, -58);
const REACH = 78;

/** The same sun as the men's, for everything too far off for their shadow picture. Nothing there moves, so its own is drawn once and kept. */
export function createFarSun(): DirectionalLight {
  const sun = new DirectionalLight();
  sun.position.copy(SUN).multiplyScalar(160).add(MIDDLE);
  sun.target.position.copy(MIDDLE);
  sun.castShadow = true;
  const { shadow } = sun;
  shadow.mapSize.set(4096, 4096);
  [shadow.camera.left, shadow.camera.right, shadow.camera.top, shadow.camera.bottom] = [-REACH, REACH, REACH, -REACH];
  [shadow.camera.near, shadow.camera.far] = [20, 320];
  shadow.camera.layers.set(CASTERS);
  shadow.bias = -0.0002;
  shadow.normalBias = 0.05;
  shadow.autoUpdate = false;
  shadow.needsUpdate = true;
  // Neither is on the stage, as it would light the men as well.
  sun.updateMatrixWorld();
  sun.target.updateMatrixWorld();
  return sun;
}
