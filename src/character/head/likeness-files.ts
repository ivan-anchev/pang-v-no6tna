/**
 * Where the private files of every head this copy of the project has are, by `<fighter>/<file>`. They were made from private photos, so they
 * stay out of the repository. `docs/heads.md` says what belongs there. A build names them after what is in them, like all its files, so that no browser
 * ever fetches one twice or takes an old one for a new one.
 */
const FILES = import.meta.glob<string>('/local-assets/*/{head.pack,hair.pack,acting.pack,albedo.jpg,relief.avif}', { eager: true, query: '?url', import: 'default' });

/** The address of a file of his head, or undefined if it isn't there. */
export const likenessFile = (fighter: string, file: string): string | undefined => FILES[`/local-assets/${fighter}/${file}`];
