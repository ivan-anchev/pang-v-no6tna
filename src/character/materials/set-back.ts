import type { Node } from 'three/webgpu';
import { cameraPosition, modelWorldMatrixInverse, normalize, positionWorld, varying, vec4 } from 'three/tsl';

/**
 * Moves a vertex `metres` straight away from whoever looks at it: it is seen in the same place, but anything less far back hides
 * it. What lies under a garment never comes through it then, however the two are bent, and still shows wherever that is open.
 */
export function setBack(place: Node<'vec3'>, metres: Node<'float'>): Node<'vec3'> {
  const eye = modelWorldMatrixInverse.mul(vec4(cameraPosition, 1)).xyz;
  return place.add(normalize(place.sub(eye)).mul(metres));
}

/** Where a point that `setBack` moved by `metres` really is, in the world. Whether a lamp reaches it depends on that, not on where it is seen from. */
export function beforeSetBack(metres: Node<'float'>): Node<'vec3'> {
  return positionWorld.add(normalize(cameraPosition.sub(positionWorld)).mul(varying(metres)));
}
