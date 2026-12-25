import type { Fighter } from './create-fighter';

/** Has two men look each other in the face from the next time they are shown, and one who is alone straight ahead. */
export function meetEyes(men: readonly Fighter[]): void {
  men.forEach((man, i) => man.lookAt(men[1 - i]?.eyes ?? null));
}
