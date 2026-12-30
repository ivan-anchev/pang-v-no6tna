import { existsSync, readdirSync } from 'node:fs';

/** Every folder in there that says what parts he is made of defines one fighter. */
export const FIGHTERS = readdirSync(new URL('../src/fighters', import.meta.url), { withFileTypes: true }).filter((entry) => entry.isDirectory() && existsSync(`${entry.parentPath}/${entry.name}/parts.ts`)).map(({ name }) => name);
