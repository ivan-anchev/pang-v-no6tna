import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { downloads } from '../download';
import { Readiness } from './readiness';

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

function start() {
  const said: { share: number; waitsFor: string }[] = [];
  const ready = new Readiness((share, waitsFor) => said.push({ share, waitsFor }));
  return { ready, said, last: () => said.at(-1)! };
}

it('keeps moving while something takes long, but never says it is over before it is', async () => {
  const { ready, last } = start();
  let finish = () => {};
  const slow = ready.once('stage', new Promise<string>((done) => (finish = () => done('here'))));
  let before = last();
  for (let second = 0; second < 8; second++) {
    vi.advanceTimersByTime(1000);
    expect(last().share).toBeGreaterThan(before.share);
    expect(last().waitsFor).toBe(before.waitsFor);
    before = last();
  }
  finish();
  expect(await slow).toBe('here');
  expect(last().share).toBeGreaterThan(before.share);
  expect(last().waitsFor).not.toBe(before.waitsFor);
});

it('gets to all of it with the last step, never goes back, and is quiet then', async () => {
  const { ready, said, last } = start();
  for (const step of ['stage', 'sound', 'light', 'second man', 'first man', 'both'] as const) {
    expect(last().share).toBeLessThan(1);
    const work = ready.once(step, new Promise((done) => setTimeout(done, 700)));
    await vi.advanceTimersByTimeAsync(700);
    await work;
  }
  const shares = said.map(({ share }) => share);
  expect(shares).toEqual([...shares].sort((a, b) => a - b));
  expect(last().share).toBeCloseTo(1);
  vi.advanceTimersByTime(1000);
  expect(said).toHaveLength(shares.length);
});

it('goes by what has come in for as long as something is still on its way, however long that takes', async () => {
  const { ready, last } = start();
  void ready.once('stage', new Promise(() => {}));
  downloads.wanted += 1000;
  const shares = Array.from({ length: 10 }, () => {
    vi.advanceTimersByTime(5000);
    downloads.here += 100;
    vi.advanceTimersByTime(100);
    return last().share;
  });
  const steps = shares.map((share, i) => share - (shares[i - 1] ?? 0));
  for (const step of steps) expect(step).toBeCloseTo(steps[0]!, 2);
});
