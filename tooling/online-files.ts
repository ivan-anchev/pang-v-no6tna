import type { Plugin, Rolldown } from 'vite';
import { BUILD_FILE } from '../src/online/wire.ts';

/** Names a build after when it was made. Two pages only play each other if theirs is the same. */
export const newBuild = (): string => Date.now().toString(36);

/** Every file of a build is named after what is in it. One from a fighter's private folder says whose it is as well: `lay-out-online.ts` looks for that. */
export function nameOfAsset({ originalFileNames: [from = ''] }: Rolldown.PreRenderedAsset): string {
  const [, fighter] = /^local-assets\/([^/]+)\//.exec(from) ?? [];
  return `assets/${fighter ? `${fighter}-` : ''}[name]-[hash][extname]`;
}

/** Nothing online may be larger than 25 MiB, so a larger file goes in pieces of so many bytes at most. */
const PIECE = 20 * 2 ** 20;

/** Cuts a fighter's clothes into what goes online of them, in the order it belongs together. */
export const cutClothes = (whole: Buffer): Buffer[] => Array.from({ length: Math.ceil(whole.length / PIECE) }, (_, i) => whole.subarray(i * PIECE, (i + 1) * PIECE));

/** Whoever has the link can come, but it isn't to be found by looking for it. What has a name of its own for every version is kept for good, by browsers and by nobody on the way to them, and everything else is asked for again. What is packed already says so by its type, or the server would pack it once more and not say how large it is. */
const HEADERS = `/*
  X-Robots-Tag: noindex, nofollow
  Referrer-Policy: no-referrer
  X-Content-Type-Options: nosniff
/assets/*
  Cache-Control: private, max-age=31536000, immutable
/assets/*.parts
  Content-Type: application/octet-stream
/assets/*.pack
  Content-Type: application/octet-stream
`;

/** What the server needs besides the page: which build it is, and what to tell browsers and search engines. */
export function onlineFiles(build: string): Plugin {
  const files: Record<string, string> = { [BUILD_FILE.slice(1)]: build, 'robots.txt': 'User-agent: *\nDisallow: /\n', _headers: HEADERS };
  return {
    name: 'online-files',
    apply: 'build',
    generateBundle() {
      for (const [fileName, source] of Object.entries(files)) this.emitFile({ type: 'asset', fileName, source });
    },
  };
}
