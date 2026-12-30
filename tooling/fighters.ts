import { existsSync, readdirSync } from 'node:fs';

/** Every folder in there that says what parts he is made of defines one fighter. */
export const FIGHTERS = readdirSync(new URL('../src/fighters', import.meta.url), { withFileTypes: true }).filter((entry) => entry.isDirectory() && existsSync(`${entry.parentPath}/${entry.name}/parts.ts`)).map(({ name }) => name);

/** What a build takes of each one's private head. `likeness-files.ts` names the same, because Vite wants them written out there. */
export const HEAD_FILES = ['head.pack', 'hair.pack', 'acting.pack', 'albedo.jpg', 'relief.avif'];
