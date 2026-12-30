import { connect, createServer, type Server } from 'node:net';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { bothMen } from '../src/fighters/men';
import { FLOOR } from '../src/fighters/matches';
import type { Corner } from '../src/fight/presence';
import { NOTHING } from '../src/match/contestant';
import { Match } from '../src/match/match';
import type { OnlineBout } from '../src/online/bout';
import { Meeting, type Why } from '../src/online/meeting';
import { bringKey, startServer, type LocalServer } from './testing/local-server';

const [PORT, SHAKY] = [8791, 8792];
const BUILD = 'this-one';
const AT = `http://localhost:${PORT}`;

let server: LocalServer;
/** The way there for whoever's connection is to go, which it does without a word to anybody. */
let shaky: Server;
let isDead = false;
beforeAll(async () => {
  bringKey();
  server = await startServer(PORT, BUILD);
  shaky = createServer((page) => {
    const on = connect(PORT, 'localhost');
    for (const [from, to] of [[page, on], [on, page]] as const) {
      from.on('data', (data) => void (isDead || to.write(data)));
      from.on('error', () => {});
    }
  }).listen(SHAKY);
}, 60_000);
afterAll(async () => {
  shaky.close();
  await server.stop();
});

/** Somebody who sits there, with a page that goes on sixty times a second. */
class Sitting {
  bout: OnlineBout | null = null;
  over: Why | null = null;
  private readonly men = bothMen();
  private readonly meeting: Meeting;
  private readonly drawing = setInterval(() => this.over === null && this.bout?.goOn(1 / 60), 1000 / 60);

  constructor(corner: Corner, at = AT, build = BUILD) {
    this.meeting = new Meeting(at, build, { corner, early: 0.1, me: () => NOTHING, make: (drivers) => new Match(this.men, drivers, FLOOR, 'entrances') }, {
      found: (bout) => (this.bout = bout), ended: (why) => (this.over = why), stirred: () => {},
    });
  }

  leave(): void {
    clearInterval(this.drawing);
    this.meeting.leave();
  }
}

async function twoWhoPlay(...at: [string, string]): Promise<[Sitting, Sitting]> {
  const both: [Sitting, Sitting] = [new Sitting(0, at[0]), new Sitting(1, at[1])];
  await expect.poll(() => both.every(({ bout }) => bout && bout.match.phase.time > 0.3), { timeout: 5000 }).toBe(true);
  return both;
}

test('two find each other and play, and as one leaves the other is told at once and can find somebody else', async () => {
  const [stays, leaves] = await twoWhoPlay(AT, AT);
  leaves.leave();
  await expect.poll(() => stays.over, { timeout: 2000 }).toBe('gone');
  stays.leave();
  for (const each of await twoWhoPlay(AT, AT)) each.leave();
});

test('as a connection goes without a word, it takes eight seconds: one is told that the other is gone, and that one that his own connection is', { timeout: 20_000 }, async () => {
  const [stays, isCut] = await twoWhoPlay(AT, `http://localhost:${SHAKY}`);
  isDead = true;
  const from = performance.now();
  await expect.poll(() => [stays.over, isCut.over], { timeout: 10_000 }).toEqual(['gone', 'cut']);
  expect((performance.now() - from) / 1000).toBeGreaterThan(7);
  for (const each of [stays, isCut]) each.leave();
});

test('a page of an older build is told so', async () => {
  const old = new Sitting(0, AT, 'an-older-one');
  await expect.poll(() => old.over).toBe('old');
  old.leave();
});

test('without a server there is nobody to be found', async () => {
  const alone = new Sitting(0, 'http://localhost:8793');
  await expect.poll(() => alone.over, { timeout: 5000 }).toBe('unreachable');
  alone.leave();
});
