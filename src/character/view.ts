import { Frustum, Matrix4, type Camera } from 'three';

const frustum = new Frustum();
const projected = new Matrix4();

/** All that a camera has in its picture, until it is asked of another. */
export function viewOf(camera: Camera): Frustum {
  projected.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  return frustum.setFromProjectionMatrix(projected, camera.coordinateSystem, camera.reversedDepth);
}
