import { readdirSync } from 'node:fs';

/** Every folder in there defines one fighter. */
export const FIGHTERS = readdirSync(new URL('../src/fighters', import.meta.url), { withFileTypes: true }).filter((entry) => entry.isDirectory()).map(({ name }) => name);
