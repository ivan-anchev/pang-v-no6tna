/**
 * Looks for skin through clothes in everything the fighters do, from all round them: `pnpm see-through`, or `pnpm see-through no6tna` for one of them.
 * Run it after every bake. It lists the worst moment of each move that shows more than anybody would let pass, and fails if there is one.
 */
import { Worker } from 'node:worker_threads';
import { findParts } from './bake-parts.ts';
import { FIGHTERS } from './fighters.ts';
import type { Fault } from './see-through/faults.ts';
import type { Seen } from './see-through/look.ts';
import { WORKERS } from './workers.ts';

/** How large a patch may look before it is a fault, in square centimetres. */
const PASSES: Record<Fault, number> = { through: 15, opening: 20, over: 40 };

/** What has been looked at and may stay, in every move whose name starts like that, up to so many square centimetres. */
const MAY_STAY: Record<string, readonly { fault: Fault; move: string; upTo: number }[]> = {
  no6tna: [
    // The arm he lies on, between its sleeve and the floor, from behind.
    { fault: 'opening', move: 'knockout-body', upTo: 50 }, { fault: 'opening', move: 'knockout-low', upTo: 25 },
    // Up into the sleeve of an arm he holds in front of him, from behind.
    { fault: 'opening', move: 'body-heavy', upTo: 40 }, { fault: 'opening', move: 'body-light', upTo: 40 }, { fault: 'opening', move: 'knockout-high', upTo: 25 },
    // The sleeve pushed up under the arm he lands on, against the floor, for a tenth of a second.
    { fault: 'through', move: 'knockout-low', upTo: 20 },
    // Up under his shirt, which rides up as his legs go over him.
    { fault: 'opening', move: 'knockout-aloft', upTo: 25 },
  ],
  'xiao-pang': [
    // His trousers in his jacket, which are of one cloth, as he drops on his seat, and as he rolls over onto his side.
    { fault: 'through', move: 'knockout-high', upTo: 35 }, { fault: 'through', move: 'knockout-body', upTo: 20 },
    // His trousers, through the collar of his jacket, as he lies on his back.
    { fault: 'opening', move: 'aloft', upTo: 25 }, { fault: 'opening', move: 'run over', upTo: 25 }, { fault: 'opening', move: 'knockout-aloft', upTo: 25 },
  ],
};
const passes = (fighter: string, { fault, name, area }: Seen): boolean => (
  area <= Math.max(PASSES[fault], ...(MAY_STAY[fighter] ?? []).filter((each) => each.fault === fault && name.startsWith(each.move)).map(({ upTo }) => upTo))
);

const asked = process.argv.slice(2);
let faults = 0;
for (const fighter of asked.length ? asked : FIGHTERS) {
  const { file, name } = await findParts(fighter);
  const looks = await Promise.all(Array.from({ length: WORKERS }, (_, first) => lookIn({ fighter, file, first, of: WORKERS })));
  const wrong = looks.flatMap(({ seen }) => seen).filter((each) => !passes(fighter, each));
  console.log(`${name}: ${looks.reduce((sum, { moments }) => sum + moments, 0)} moments, ${wrong.length} with a fault`);
  for (const line of worstOfEach(wrong)) console.log(line);
  faults += wrong.length;
}
process.exitCode = faults ? 1 : 0;

function lookIn(workerData: { fighter: string; file: string; first: number; of: number }): Promise<{ moments: number; seen: Seen[] }> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('see-through/worker.ts', import.meta.url), { workerData });
    worker.on('message', resolve);
    worker.on('error', reject);
  });
}

function worstOfEach(wrong: readonly Seen[]): string[] {
  const worst = new Map<string, { seen: Seen; moments: number }>();
  for (const seen of wrong) {
    const move = `${seen.fault} | ${seen.facing} | ${seen.name.replace(/ at [\d.]+ s$/, '')}`;
    const before = worst.get(move);
    worst.set(move, { seen: before && before.seen.area > seen.area ? before.seen : seen, moments: (before?.moments ?? 0) + 1 });
  }
  return [...worst].sort(([, a], [, b]) => b.seen.area - a.seen.area).map(([move, { seen: { name, area, furthest, from }, moments }]) => (
    `${area.toFixed(0).padStart(5)} cm² | ${move} | ${moments} moments, worst ${name.match(/ at (.*)$/)?.[1] ?? 'once'} from ${from.yaw}°, ${(furthest * 100).toFixed(0)} cm past the edge`
  ));
}
