import type { Node } from 'three/webgpu';
import { Fn, deltaTime, positionPrevious, time } from 'three/tsl';

/** Moves the corners of something to where `placeAt` has them at a time in seconds, and tells the picture where they came from, which else would smear them. */
export function stirring(placeAt: (seconds: Node<'float'>) => Node<'vec3'>): Node<'vec3'> {
  return Fn(() => {
    positionPrevious.assign(placeAt(time.sub(deltaTime)));
    return placeAt(time);
  })();
}
