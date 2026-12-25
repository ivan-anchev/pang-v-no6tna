import { Vector3 } from 'three';
import type { Node, NodeBuilder } from 'three/webgpu';
import { Fn, positionPrevious, uniform } from 'three/tsl';

/** Says where a vertex is now and where it was in the last frame, so its pixels can be found again from one frame to the next. */
export function movedFrom(before: Node<'vec3'>, now: Node<'vec3'>): Node<'vec3'> {
  return Fn((builder: NodeBuilder) => {
    if (needsPrevious(builder)) positionPrevious.assign(before);
    return now;
  })();
}

/** An offset the graphics card applies, with what it was in the last frame. */
export class Moving {
  readonly now = uniform(new Vector3());
  readonly before = uniform(new Vector3());

  /** Call once a frame. */
  move(offset: Vector3): void {
    this.before.value.copy(this.now.value);
    this.now.value.copy(offset);
  }
}

/** Only some passes look back; the types leave the question out. */
export function needsPrevious(builder: NodeBuilder): boolean {
  return (builder as NodeBuilder & { needsPreviousData: () => boolean }).needsPreviousData();
}
