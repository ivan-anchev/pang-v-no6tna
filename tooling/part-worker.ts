import { parentPort, workerData } from 'node:worker_threads';
import { PART_BUILDERS, PART_FINISHERS } from 'virtual:part-builders';
import { writePack } from '../src/character/pack-file';

/** The parts that were made before this stage, or null when it is the first. */
const made = workerData as Record<string, unknown> | null;
const makers: Record<string, () => unknown> = made ? Object.fromEntries(Object.entries(PART_FINISHERS).map(([name, finish]) => [name, () => finish(made)])) : PART_BUILDERS;

/** Makes one part at a time, by name, and sends it back packed. The first message says which parts there are. */
const port = parentPort!;
port.on('message', (name: string) => port.postMessage(writePack(makers[name]!())));
port.postMessage(Object.keys(makers));
