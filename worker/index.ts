import { BUILD_FILE, CARRIES_KEY, CLOSES, ONLINE, askedIn } from '../src/online/wire';
import { isKey, keyInCookie, withCookie } from './key';
import type { Square } from './square';

export { Square } from './square';

export interface Env {
  /** The built page. */
  ASSETS: Fetcher;
  /** What is at the end of the link, a secret. As long as there is none, nobody gets anything. */
  KEY?: string;
  SQUARE: DurableObjectNamespace<Square>;
}

/** Everybody waits at the same place, or nobody would find anybody. */
const THE_SQUARE = 'square';

export default {
  async fetch(request, env) {
    const { KEY } = env;
    const url = new URL(request.url);
    const hasLink = KEY && isKey(url.searchParams.get(CARRIES_KEY), KEY);
    // Whoever has no key isn't told that there is anything to have one for.
    if (!KEY || !(hasLink || isKey(keyInCookie(request), KEY))) return new Response('Not found', { status: 404 });
    if (url.pathname === ONLINE) return takeCall(env, request, url);
    if (hasLink) return withCookie(await env.ASSETS.fetch(request), KEY, url);
    return url.pathname === '/' ? toWholeLink(url, KEY) : env.ASSETS.fetch(request);
  },
} satisfies ExportedHandler<Env>;

/** People pass on what is in the address bar, so the key is always in it. */
function toWholeLink(url: URL, key: string): Response {
  url.searchParams.set(CARRIES_KEY, key);
  return Response.redirect(url.href, 302);
}

async function takeCall(env: Env, request: Request, { host, searchParams }: URL): Promise<Response> {
  const origin = request.headers.get('Origin');
  if (origin && new URL(origin).host !== host) return new Response('Not from here', { status: 403 });
  if (request.headers.get('Upgrade') === 'websocket') {
    const asks = askedIn(searchParams);
    if (!asks) return new Response('Who plays whom?', { status: 400 });
    if (asks.build !== (await servedBuild(env, request.url))) return hangUp(CLOSES.old);
  }
  return askTheSquare(env, request);
}

async function servedBuild({ ASSETS }: Env, url: string): Promise<string> {
  return (await ASSETS.fetch(new URL(BUILD_FILE, url))).text();
}

/** Takes the call only to say why not: a page can't read anything of a call that is refused. */
function hangUp(why: number): Response {
  const [page, here] = Object.values(new WebSocketPair()) as [WebSocket, WebSocket];
  here.accept();
  here.close(why);
  return new Response(null, { status: 101, webSocket: page });
}

/** What Cloudflare says once the day's share of a free account is used up. */
const USED_UP = /exceeded|free tier/i;

async function askTheSquare({ SQUARE }: Env, request: Request): Promise<Response> {
  try {
    return await SQUARE.getByName(THE_SQUARE).fetch(request);
  } catch (error) {
    if (error instanceof Error && USED_UP.test(error.message)) return new Response('Too many fights today', { status: 429 });
    throw error;
  }
}
