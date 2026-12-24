import { PART_NAMES, type PartName, type Parts } from './parts';

/** Longest first, so the slow drapes never wait behind quick parts. */
const SLOWEST: readonly PartName[] = [
  'handL', 'handR', 'jacketReaching', 'jacketSwinging', 'jacketLow', 'jacketLowPunches', 'jacketFromAbove', 'trousersLunging', 'trousersLow', 'trousersLeaping', 'jacketDrawing', 'jacketLowCoil', 'jacketOpenArms', 'jacket', 'trousers', 'collar', 'frame',
];

/** Builds every part across a pool of workers, reporting the finished share as it goes. */
export async function buildParts(onProgress: (share: number) => void): Promise<Parts> {
  const queue = [...SLOWEST, ...PART_NAMES.filter((name) => !SLOWEST.includes(name))];
  const built: [PartName, unknown][] = [];
  const runQueue = async () => {
    const worker = new Worker(new URL('./part-worker.ts', import.meta.url), { type: 'module' });
    for (let name = queue.shift(); name; name = queue.shift()) {
      built.push([name, await buildInWorker(worker, name)]);
      onProgress(built.length / PART_NAMES.length);
    }
    worker.terminate();
  };
  const poolSize = Math.min(Math.max(navigator.hardwareConcurrency - 4, 2), 12);
  await Promise.all(Array.from({ length: poolSize }, runQueue));
  return Object.fromEntries(built) as Parts;
}

function buildInWorker(worker: Worker, name: PartName): Promise<unknown> {
  return new Promise((resolve, reject) => {
    worker.onmessage = ({ data }) => resolve(data);
    worker.onerror = ({ message }) => reject(new Error(`Building ${name} failed: ${message}`));
    worker.postMessage(name);
  });
}
