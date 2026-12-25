/** How many processor cores baking and the unit tests may each keep busy: `PANG_V_WORKERS`, or 4, which leaves a laptop cool and quiet. */
export const WORKERS = parseWorkers(process.env.PANG_V_WORKERS ?? '4');

function parseWorkers(setting: string): number {
  const workers = Number(setting);
  if (!Number.isInteger(workers) || workers < 1) throw new Error(`PANG_V_WORKERS should be a whole number from 1 up, not "${setting}"`);
  return workers;
}
