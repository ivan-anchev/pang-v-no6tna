import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { WORKERS } from './workers.ts';

/*
 * Plays hundreds of matches between pairs of pretend pages, shared out between as many processes as may be busy at once.
 * Usage: node tooling/play-online.ts [how many]
 */

const matches = Number(process.argv[2] ?? 312);
/** Two pages play two matches in a row, so each process gets an even number. */
const each = 2 * Math.ceil(matches / WORKERS / 2);

const codes = await Promise.all(Array.from({ length: WORKERS }, async (_, i) => {
  const test = spawn('npx', ['vitest', 'run', 'src/online/bout.test.ts'], { stdio: 'inherit', env: { ...process.env, VITE_MATCHES: String(each), VITE_MATCHES_FROM: String(i * each) } });
  const [code] = await once(test, 'close');
  return code as number;
}));
console.log(`${each * WORKERS} matches, ${codes.some(Boolean) ? 'and not all of them alike' : 'every one of them alike on both sides'}`);
process.exit(codes.some(Boolean) ? 1 : 0);
