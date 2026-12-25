import type { Jobs } from './jobs';
import type { Outcome, Task } from './messages';

/** Enough for one man's jobs to be done side by side, with room left for the page and the graphics card's own threads. */
const HANDS = 3;

interface Waiting {
  goOn: (made: unknown) => void;
  fail: (reason: Error) => void;
}

/** A worker, and what is still waited for from it. */
interface Hand {
  worker: Worker;
  waiting: Map<number, Waiting>;
}

let hands: readonly Hand[] | undefined;
let lastId = 0;

/** Does a job on another thread, so that the page goes on drawing meanwhile. What it is given is copied. */
export function aside<Name extends keyof Jobs>(name: Name, ...given: Parameters<Jobs[Name]>): Promise<Awaited<ReturnType<Jobs[Name]>>> {
  hands ??= Array.from({ length: HANDS }, takeOn);
  const { worker, waiting } = hands.reduce((freest, hand) => (hand.waiting.size < freest.waiting.size ? hand : freest));
  const task: Task<Name> = { id: ++lastId, name, given };
  return new Promise((goOn, fail) => {
    waiting.set(task.id, { goOn: goOn as Waiting['goOn'], fail });
    worker.postMessage(task);
  });
}

function takeOn(): Hand {
  const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
  const waiting: Hand['waiting'] = new Map();
  worker.addEventListener('message', ({ data }: MessageEvent<Outcome>) => {
    const { goOn, fail } = waiting.get(data.id)!;
    waiting.delete(data.id);
    if ('failure' in data) fail(new Error(data.failure));
    else goOn(data.made);
  });
  worker.addEventListener('error', ({ message }) => {
    for (const { fail } of waiting.values()) fail(new Error(`A job could not be done aside: ${message}`));
    waiting.clear();
  });
  return { worker, waiting };
}
