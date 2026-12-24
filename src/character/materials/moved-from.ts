import type { Node, NodeBuilder } from 'three/webgpu';
import { Fn, positionPrevious } from 'three/tsl';

/** Says where a vertex is now and where it was in the last frame, so its pixels can be found again from one frame to the next. */
export function movedFrom(before: Node<'vec3'>, now: Node<'vec3'>): Node<'vec3'> {
  return Fn((builder: NodeBuilder) => {
    if (needsPrevious(builder)) positionPrevious.assign(before);
    return now;
  })();
}

/** Only some passes look back; the types leave the question out. */
function needsPrevious(builder: NodeBuilder): boolean {
  return (builder as NodeBuilder & { needsPreviousData: () => boolean }).needsPreviousData();
}
