import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parentPort, workerData } from 'node:worker_threads';
import { runnerImport } from 'vite';
import { ROOT } from '../part-builders.ts';

const { fighter, file, first, of } = workerData as { fighter: string; file: string; first: number; of: number };
const { module } = await runnerImport<typeof import('./look')>(join(ROOT, 'tooling/see-through/look.ts'), { root: ROOT, configFile: false, logLevel: 'error' });
parentPort!.postMessage(await module.look(fighter, new Uint8Array(readFileSync(file)), first, of));
