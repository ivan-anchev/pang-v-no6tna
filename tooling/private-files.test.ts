import { mkdtemp, readFile, readdir, rm, writeFile, mkdir } from 'node:fs/promises';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, beforeEach, expect, onTestFinished, test } from 'vitest';
import { fetchPrivateFile, type PrivateFile } from './private-files.ts';

const ONLINE: Record<string, string> = { '/assets/one.parts': 'jacket and ', '/assets/two.parts': 'trousers', '/assets/head.pack': 'a head' };
/** `printf 'jacket and trousers' | shasum -a 256`, and the same of 'a head'. */
const CLOTHES: PrivateFile = { file: 'kept/clothes.parts', online: ['assets/one.parts', 'assets/two.parts'], sha256: '61e6e0c2269f7bbc786de80e05a8932e0ee82794baec2ec423661b9e538658c3' };
const HEAD: PrivateFile = { file: 'local-assets/him/head.pack', online: ['assets/head.pack'], sha256: '4ebc204abb3a3274614772192b70112c20afa5400f2459981e53203508b81db0' };

let game: Server;
let address: string;
let folder: string;

beforeAll(async () => {
  game = createServer(({ url }, response) => {
    const content = ONLINE[url!];
    response.writeHead(content ? 200 : 404).end(content);
  });
  await new Promise<void>((listening) => game.listen(0, '127.0.0.1', listening));
  address = `http://127.0.0.1:${(game.address() as AddressInfo).port}`;
});
afterAll(() => void game.close());
beforeEach(async () => {
  const made = await mkdtemp(join(tmpdir(), 'private-files-'));
  folder = made;
  onTestFinished(() => rm(made, { recursive: true }));
});

const everythingIn = async (place: string) => (await readdir(place, { recursive: true, withFileTypes: true })).filter((entry) => entry.isFile()).map(({ name }) => name);

test('puts the pieces of a file together where it belongs', async () => {
  await fetchPrivateFile(CLOTHES, address, folder);
  expect(await readFile(join(folder, CLOTHES.file), 'utf8')).toBe('jacket and trousers');
});

test('leaves nothing behind of a file that is missing online, and says which address has nothing', async () => {
  await expect(fetchPrivateFile({ ...CLOTHES, online: ['assets/one.parts', 'assets/three.parts'] }, address, folder)).rejects.toThrow('/assets/three.parts');
  expect(await everythingIn(folder)).toEqual([]);
});

test('leaves nothing behind of a file that differs from the list, its pieces in the wrong order included', async () => {
  await expect(fetchPrivateFile({ ...HEAD, sha256: CLOTHES.sha256 }, address, folder)).rejects.toThrow('differs');
  await expect(fetchPrivateFile({ ...CLOTHES, online: CLOTHES.online.toReversed() }, address, folder)).rejects.toThrow('differs');
  expect(await everythingIn(folder)).toEqual([]);
});

test('keeps a file that is there already: the same one is good, and another one is an error', async () => {
  const place = join(folder, HEAD.file);
  await mkdir(join(place, '..'), { recursive: true });
  await writeFile(place, 'a head');
  await fetchPrivateFile(HEAD, 'http://nowhere.invalid', folder);
  await writeFile(place, 'a newer head');
  await expect(fetchPrivateFile(HEAD, address, folder)).rejects.toThrow('already');
  expect(await readFile(place, 'utf8')).toBe('a newer head');
});
