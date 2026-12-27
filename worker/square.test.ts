import { afterAll, beforeAll, expect, test, vi } from 'vitest';
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { CLOSES, MATCHED, MOST, ONLINE, PING, PONG, asking } from '../src/online/wire.ts';

const PORT = 8790;
const AT = `localhost:${PORT}`;
const BUILD = 'this-one';

let [server, served]: [ChildProcess, string] = [undefined!, ''];

/** The real thing, as `wrangler dev` runs it, with a page of a single file. */
beforeAll(async () => {
  served = await mkdtemp(join(tmpdir(), 'square-'));
  await writeFile(join(served, 'build.txt'), BUILD);
  server = spawn('npx', ['wrangler', 'dev', '--port', String(PORT), '--assets', served, '--persist-to', join(served, '.state'), '--show-interactive-dev-session=false'], { detached: true, env: { ...process.env, CI: '1', WRANGLER_SEND_METRICS: 'false' } });
  let said = '';
  for (const out of [server.stdout!, server.stderr!]) out.on('data', (text) => (said += text));
  await vi.waitFor(async () => {
    const isUp = await fetch(`http://${AT}${ONLINE}`).then(({ status }) => status === 204, () => false);
    if (!isUp) throw new Error(`The server isn't up. It says: ${said}`);
  }, { timeout: 50_000, interval: 250 });
}, 60_000);

afterAll(async () => {
  process.kill(-server.pid!);
  await rm(served, { recursive: true, force: true });
});

/** A page on the line, and all it has heard. */
class Caller {
  readonly heard: (string | number[])[] = [];
  closed: number | null = null;
  private readonly line: WebSocket;

  constructor(plays: 0 | 1, build = BUILD) {
    this.line = new WebSocket(`ws://${AT}${asking({ plays, build })}`);
    this.line.binaryType = 'arraybuffer';
    this.line.addEventListener('message', ({ data }) => this.heard.push(typeof data === 'string' ? data : [...new Uint8Array(data as ArrayBuffer)]));
    this.line.addEventListener('close', ({ code }) => (this.closed = code));
  }

  static async waiting(plays: 0 | 1): Promise<Caller> {
    const caller = new Caller(plays);
    // An answer to its ping shows that it is in the queue by now.
    caller.line.addEventListener('open', () => caller.line.send(PING));
    await expect.poll(() => caller.heard).toContain(PONG);
    return caller;
  }

  say(...bytes: number[]): void {
    this.line.send(Uint8Array.from(bytes));
  }

  sayText(text: string): void {
    this.line.send(text);
  }

  leave(): void {
    this.line.close();
  }

  get isMatched(): boolean {
    return this.heard.includes(MATCHED);
  }
}

async function matched(): Promise<[Caller, Caller]> {
  const one = await Caller.waiting(0);
  const other = new Caller(1);
  await expect.poll(() => one.isMatched && other.isMatched).toBe(true);
  return [one, other];
}

test('two who picked the same man both wait, and the first gets whoever picks the other', async () => {
  const [first, second] = [await Caller.waiting(0), await Caller.waiting(0)];
  expect([first.isMatched, second.isMatched]).toEqual([false, false]);
  const third = await Caller.waiting(1);
  await expect.poll(() => [first.isMatched, third.isMatched]).toEqual([true, true]);
  third.say(2, 7);
  await expect.poll(() => first.heard).toContainEqual([2, 7]);
  expect(second.isMatched).toBe(false);
  expect(second.heard).toEqual([PONG]);
  const fourth = await Caller.waiting(1);
  await expect.poll(() => [second.isMatched, fourth.isMatched]).toEqual([true, true]);
  for (const caller of [first, second, third, fourth]) caller.leave();
});

test('whoever leaves the queue is not matched any more', async () => {
  const [left, stays] = [await Caller.waiting(0), await Caller.waiting(0)];
  left.leave();
  await expect.poll(() => left.closed).not.toBeNull();
  const comes = await Caller.waiting(1);
  await expect.poll(() => stays.isMatched && comes.isMatched).toBe(true);
  expect(left.isMatched).toBe(false);
  for (const caller of [stays, comes]) caller.leave();
});

test('what one says gets to the other as it is and in its order, both ways', async () => {
  const [one, other] = await matched();
  for (let i = 0; i < 100; i++) (i % 2 ? one : other).say(2, i, 255 - i);
  const said = (of: number) => Array.from({ length: 50 }, (_, i) => [2, 2 * i + of, 255 - 2 * i - of]);
  await expect.poll(() => [one, other].map(({ heard }) => heard.filter((each) => typeof each !== 'string'))).toEqual([said(0), said(1)]);
  for (const caller of [one, other]) caller.leave();
});

test('as one leaves in a match the other hears so at once, and can queue again', async () => {
  const [one, other] = await matched();
  other.leave();
  await expect.poll(() => one.closed, { timeout: 2000 }).toBe(CLOSES.gone);
  const [again, somebody] = await matched();
  for (const caller of [again, somebody]) caller.leave();
});

test('a page of an older build is told so, and matched with nobody', async () => {
  const waits = await Caller.waiting(0);
  const old = new Caller(1, 'an-older-one');
  await expect.poll(() => old.closed).toBe(CLOSES.old);
  expect(waits.isMatched).toBe(false);
  waits.leave();
});

test.each<[string, (caller: Caller) => void]>([
  ['sends more messages than any page of ours', (caller) => { for (let i = 0; i <= MOST.atOnce + MOST.perSecond; i++) caller.say(2, 0, 0); }],
  ['sends a message that is far too long', (caller) => caller.say(...new Array<number>(MOST.bytes + 1).fill(2))],
  ['sends words', (caller) => caller.sayText('hello')],
])('whoever %s is hung up on, and the other is told he is gone', async (_, misbehave) => {
  const [one, other] = await matched();
  misbehave(other);
  await expect.poll(() => [other.closed, one.closed]).toEqual([CLOSES.unruly, CLOSES.gone]);
});

test('nobody is let in from another site, or without saying whom he plays', async () => {
  const status = async (path: string, headers: Record<string, string>) => (await fetch(`http://${AT}${path}`, { headers })).status;
  expect(await status(ONLINE, { Origin: 'https://example.com' })).toBe(403);
  expect(await status('/anything', {})).toBe(404);
});
