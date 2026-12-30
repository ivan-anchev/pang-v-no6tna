import { afterAll, beforeAll, expect, test } from 'vitest';
import { ONLINE, asking } from '../src/online/wire.ts';
import { KEY, startServer, type LocalServer } from './testing/local-server.ts';

const [PORT, PORT_WITHOUT_KEY] = [8794, 8795];
const BUILD = 'this-one';
const FILES = { 'index.html': 'the page', 'robots.txt': 'nobody', 'assets/head-12345678.pack': 'a head', _headers: '/assets/*\n  Cache-Control: private, max-age=31536000, immutable\n' };
const PATHS = ['/', '/index.html', '/assets/head-12345678.pack', '/build.txt', '/robots.txt', ONLINE, '/nothing-there'];

let servers: LocalServer[];
beforeAll(async () => {
  servers = [await startServer(PORT, BUILD, { files: FILES }), await startServer(PORT_WITHOUT_KEY, BUILD, { files: FILES, key: null })];
}, 120_000);
afterAll(() => Promise.all(servers.map((server) => server.stop())));

const ask = (path: string, cookie = '', port = PORT) => fetch(`http://localhost:${port}${path}`, { headers: { Cookie: cookie }, redirect: 'manual' });
/** Whether a page gets on the line to other players. */
const isOnLine = (query: string) => new Promise<boolean>((resolve) => {
  const line = new WebSocket(`ws://localhost:${PORT}${asking({ plays: 0, build: BUILD })}${query}`);
  line.addEventListener('open', () => (line.close(), resolve(true)));
  line.addEventListener('error', () => resolve(false));
});

test.each([['no key', '', ''], ['a wrong key in the link', '?k=let-me-on', ''], ['a wrong key in the cookie', '', 'k=let-me-on'], ['an empty one', '?k=', 'k=']])('%s gets the same plain 404 for everything', async (_, query, cookie) => {
  for (const path of PATHS) {
    const answer = await ask(path + query, cookie);
    expect([path, answer.status, await answer.text(), answer.headers.get('Set-Cookie')]).toEqual([path, 404, 'Not found', null]);
  }
  expect(await isOnLine(query.replace('?', '&'))).toBe(false);
});

test('the link opens the page, and the cookie it leaves gets everything else', async () => {
  const page = await ask(`/?k=${KEY}`);
  expect([page.status, await page.text()]).toEqual([200, 'the page']);
  expect(page.headers.get('Cache-Control')).toBe('private, no-cache');
  const [cookie, ...rules] = page.headers.get('Set-Cookie')!.split('; ');
  expect(rules).toEqual(expect.arrayContaining(['Path=/', 'HttpOnly', 'SameSite=Lax', 'Max-Age=34560000']));
  const head = await ask('/assets/head-12345678.pack', cookie);
  expect([head.status, await head.text(), head.headers.get('Cache-Control')]).toEqual([200, 'a head', 'private, max-age=31536000, immutable']);
  expect(await (await ask('/build.txt', `other=1; ${cookie}`)).text()).toBe(BUILD);
  expect((await ask(ONLINE, cookie)).status).toBe(204);
  expect(await isOnLine(`&k=${KEY}`)).toBe(true);
});

test('anywhere but on one’s own computer the cookie only goes over a safe line', async () => {
  const cookieAt = async (host: string) => (await fetch(`http://${host}:${PORT}/?k=${KEY}`)).headers.get('Set-Cookie');
  expect(await cookieAt('127.0.0.1')).toMatch(/; Secure$/);
  expect(await cookieAt('localhost')).not.toContain('Secure');
});

test('whoever comes back without the end of the link has it in the address bar again', async () => {
  const answer = await ask('/', `k=${KEY}`);
  expect([answer.status, answer.headers.get('Location')]).toEqual([302, `http://localhost:${PORT}/?k=${KEY}`]);
});

test('as long as no key is set, nobody gets anything', async () => {
  for (const given of ['', 'undefined', KEY]) for (const path of PATHS) expect((await ask(`${path}?k=${given}`, `k=${given}`, PORT_WITHOUT_KEY)).status).toBe(404);
});
