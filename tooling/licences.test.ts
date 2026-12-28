import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import project from '../package.json' with { type: 'json' };

const PROJECT = join(import.meta.dirname, '..');

test.each(Object.keys(project.dependencies))('the words of the licence of %s are served with the page', async (dependency) => {
  const [served, licence] = await Promise.all(['public/licences.txt', `node_modules/${dependency}/LICENSE`].map((path) => readFile(join(PROJECT, path), 'utf8')));
  expect(served).toContain(licence!.trim());
});
