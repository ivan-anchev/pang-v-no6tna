import { parentPort } from 'node:worker_threads';
import { PART_BUILDERS } from 'virtual:part-builders';
import { writePack } from '../src/character/pack-file';

/** Makes one part at a time, by name, and sends it back packed. The first message says which parts there are. */
const port = parentPort!;
port.on('message', (name: string) => port.postMessage(writePack(PART_BUILDERS[name]!())));
port.postMessage(Object.keys(PART_BUILDERS));
