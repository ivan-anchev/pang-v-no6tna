import { BUILD_FILE, CLOSES, ONLINE, askedIn } from '../src/online/wire';
import type { Square } from './square';

export { Square } from './square';

export interface Env {
  /** The built page. Whatever is in it is served without asking this. */
  ASSETS: Fetcher;
  SQUARE: DurableObjectNamespace<Square>;
}

/** Everybody waits at the same place, or nobody would find anybody. */
const THE_SQUARE = 'square';

export default {
  async fetch(request, env) {
    const { pathname, searchParams, host } = new URL(request.url);
    if (pathname !== ONLINE) return new Response('Not found', { status: 404 });
    const origin = request.headers.get('Origin');
    if (origin && new URL(origin).host !== host) return new Response('Not from here', { status: 403 });
    if (request.headers.get('Upgrade') === 'websocket') {
      const asks = askedIn(searchParams);
      if (!asks) return new Response('Who plays whom?', { status: 400 });
      if (asks.build !== (await servedBuild(env, request.url))) return hangUp(CLOSES.old);
    }
    return askTheSquare(env, request);
  },
} satisfies ExportedHandler<Env>;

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
