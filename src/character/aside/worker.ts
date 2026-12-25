import { JOBS } from './jobs';
import type { Outcome, Task } from './messages';

/** Does one task after another and hands over what it made, without copying its arrays. */
addEventListener('message', async ({ data: { id, name, given } }: MessageEvent<Task>) => {
  try {
    const made: unknown = await (JOBS[name] as (...given: unknown[]) => unknown)(...given);
    reply({ id, made }, [...buffersIn(made)]);
  } catch (error) {
    reply({ id, failure: String(error) });
  }
});

const reply = (outcome: Outcome, handedOver: ArrayBuffer[] = []) => postMessage(outcome, { transfer: handedOver });

function buffersIn(value: unknown, found = new Set<ArrayBuffer>()): Set<ArrayBuffer> {
  if (ArrayBuffer.isView(value)) found.add(value.buffer as ArrayBuffer);
  else if (typeof value === 'object' && value !== null) for (const each of Object.values(value)) buffersIn(each, found);
  return found;
}
