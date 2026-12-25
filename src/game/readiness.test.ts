import { expect, it } from 'vitest';
import { Readiness } from './readiness';

it('counts only what is over, and all of it once everything is', async () => {
  const said: [number, string][] = [];
  const ready = new Readiness((share, waitsFor) => said.push([share, waitsFor]));
  expect(said).toEqual([[0, expect.any(String)]]);
  let finish = () => {};
  const slow = ready.once('sound', new Promise<string>((done) => (finish = () => done('here'))));
  await ready.once('first man', Promise.resolve());
  expect(said).toHaveLength(2);
  finish();
  expect(await slow).toBe('here');
  for (const step of ['second man', 'stage', 'light'] as const) await ready.once(step, Promise.resolve());
  const shares = said.map(([share]) => share);
  expect(shares).toEqual([...shares].sort((a, b) => a - b));
  expect(shares.at(-1)).toBeCloseTo(1);
});
