import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { NOTHING } from '../match/contestant';
import { Meeting } from './meeting';
import { MISSED_AFTER, PING, PONG } from './wire';

/** Every line that has been asked for, the last one last. */
let lines: PretendSocket[] = [];

/** A line to a server that answers for as long as `answers`, and says nothing of it when it no longer does. */
class PretendSocket extends EventTarget {
  static readonly OPEN = 1;
  readyState = 1;
  answers = true;

  constructor() {
    super();
    lines.push(this);
  }

  send(message: unknown): void {
    if (message === PING && this.answers) this.dispatchEvent(new MessageEvent('message', { data: PONG }));
  }

  close(): void {
    this.readyState = 3;
  }
}

beforeEach(() => {
  lines = [];
  vi.useFakeTimers();
  vi.stubGlobal('WebSocket', PretendSocket);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it('waits on one line for as long as the server answers, and calls again once that has gone silent', () => {
  const nobody = () => {
    throw new Error('Nobody is there');
  };
  const meeting = new Meeting('http://localhost', 'this-one', { corner: 0, early: 0.1, me: () => NOTHING, make: nobody }, { found: nobody, ended: nobody, stirred: () => {} });
  vi.advanceTimersByTime(10 * MISSED_AFTER * 1000);
  expect(lines).toHaveLength(1);

  lines[0]!.answers = false;
  vi.advanceTimersByTime((MISSED_AFTER + 1) * 1000);
  expect(lines.map(({ readyState }) => readyState)).toEqual([3, 1]);

  vi.advanceTimersByTime(10 * MISSED_AFTER * 1000);
  expect(lines).toHaveLength(2);
  meeting.leave();
  expect(lines[1]!.readyState).toBe(3);
});
