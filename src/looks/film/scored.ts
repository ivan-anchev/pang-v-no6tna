import type { Node } from 'three/webgpu';
import { dFdx, dFdy, dot, normalize, positionView } from 'three/tsl';

/** Tilts `normal` by how `height`, in centimetres, changes from one pixel to the next. */
export function scored(normal: Node<'vec3'>, height: Node<'float'>): Node<'vec3'> {
  const [acrossX, acrossY] = [dFdx(positionView), dFdy(positionView)];
  const [alongX, alongY] = [acrossY.cross(normal), normal.cross(acrossX)];
  const area = dot(acrossX, alongX);
  const metres = height.mul(0.01);
  return normalize(area.abs().mul(normal).sub(alongX.mul(dFdx(metres)).add(alongY.mul(dFdy(metres))).mul(area.sign())));
}
