/*
 * What goes over the wire between two pages and the server that introduces them. The server is in `worker/`, and reads this too.
 */

/** Where the server is asked for somebody to fight, on the page's own address. The rest is what `asking` puts after it. */
export const ONLINE = '/online';

/** What the key is called at the end of the link, `/?k=…`, and in the cookie that carries it from then on. The server gives nothing to whoever hasn't got it. */
export const CARRIES_KEY = 'k';

/** Which build is served now, as a file: a page that is another one has to be loaded again first. */
export const BUILD_FILE = '/build.txt';

/** What a page says of itself: which man it has picked, as his corner, and which build it is. */
export interface Asks {
  plays: 0 | 1;
  build: string;
}
export const asking = ({ plays, build }: Asks): string => `${ONLINE}?${new URLSearchParams({ plays: String(plays), build })}`;

export function askedIn(query: URLSearchParams): Asks | null {
  const [plays, build] = [query.get('plays'), query.get('build')];
  return (plays === '0' || plays === '1') && build !== null ? { plays: plays === '0' ? 0 : 1, build } : null;
}

/** All the server ever says, once it has found somebody. Anything else that comes is from him. */
export const MATCHED = 'matched';
/** Asks the server whether it is still there, and its answer. It gives that without waking up. */
export const PING = 'ping';
export const PONG = 'pong';

/** How many seconds pages that wait leave between two pings. A tab nobody looks at is only let do anything once a minute. */
export const PINGS_EVERY = 25;
/** Whoever hasn't been heard of for so many seconds doesn't wait any more, though nobody has seen him leave. */
export const MISSED_AFTER = 150;

/** Why the server hangs up. */
export const CLOSES = {
  /** The other one has left. */
  gone: 4001,
  /** The page isn't the build that is served now. */
  old: 4002,
  /** It sends what no page of ours does, or too much of it. */
  unruly: 4003,
} as const;

/** The most a page may send at once, in bytes, and how many messages in a second for long, with so many more at one go after a while without. */
export const MOST = { bytes: 512, perSecond: 90, atOnce: 180 };

/** What the first byte of a message from page to page says it is. */
export const KINDS = { probe: 0, echo: 1, ticks: 2, sum: 3 } as const;
