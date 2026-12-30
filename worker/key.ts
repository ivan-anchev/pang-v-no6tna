import { CARRIES_KEY } from '../src/online/wire';

/** Browsers keep no cookie for longer than 400 days. Every visit with the link starts them anew. */
const KEPT_FOR = 400 * 24 * 60 * 60;

export const keyInCookie = (request: Request): string | null => new RegExp(`(?:^|;\\s*)${CARRIES_KEY}=([^;]*)`).exec(request.headers.get('Cookie') ?? '')?.[1] ?? null;

/** Takes as long for a key that is nearly right as for one that isn't, so that nobody can feel his way to it. */
export function isKey(given: string | null, key: string): boolean {
  const [one, other] = [given ?? '', key].map((text) => new TextEncoder().encode(text)) as [Uint8Array, Uint8Array];
  return one.length === other.length && crypto.subtle.timingSafeEqual(one, other);
}

/** Has the browser show the key by itself with whatever else it asks for: the page's files, and the line to another player. */
export function withCookie(page: Response, key: string, { hostname }: URL): Response {
  const answer = new Response(page.body, page);
  // Safari keeps no secure cookie for a server on one's own computer.
  answer.headers.append('Set-Cookie', `${CARRIES_KEY}=${key}; Path=/; Max-Age=${KEPT_FOR}; HttpOnly; SameSite=Lax${hostname === 'localhost' ? '' : '; Secure'}`);
  answer.headers.set('Cache-Control', 'private, no-cache');
  return answer;
}
