import type { BodyPart } from './body/body-part';
import { BIND_JOINTS } from './rig/skeleton';

/** What a man has to be scaled by to stand `height` metres tall, upright and barefoot: his legs, trunk and arms all by as much. His head stays as big as it is, so `skull` says how far up it goes. */
export function statureFor(height: number, skull: BodyPart): number {
  const upToHisHead = BIND_JOINTS.head[1];
  const head = skull.to[1] + skull.toRadius - upToHisHead;
  return (height - head) / upToHisHead;
}
