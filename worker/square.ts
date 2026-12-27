import { DurableObject } from 'cloudflare:workers';
import { CLOSES, MATCHED, MISSED_AFTER, MOST, PING, PONG, askedIn, type Asks } from '../src/online/wire';
import type { Env } from './index';

/** What is known of a page for as long as it is on the line. It is kept with the line itself, so it outlasts a sleep in between. */
interface Seat extends Asks {
  id: string;
  /** When it came, in milliseconds. */
  since: number;
  /** The `id` of the page it plays, or null while it waits for one. */
  playsWith: string | null;
}

/**
 * Where pages wait for somebody who has picked the other man. The first of them gets whoever comes next, and from then on whatever one says is
 * passed on to the other. Nothing is written down, and it sleeps while nobody says anything.
 */
export class Square extends DurableObject<Env> {
  private readonly talk = new WeakMap<WebSocket, Allowance>();

  constructor(state: DurableObjectState, env: Env) {
    super(state, env);
    state.setWebSocketAutoResponse(new WebSocketRequestResponsePair(PING, PONG));
  }

  /** A page comes to wait. Asked for anything else it only shows that it is there. */
  override fetch(request: Request): Response {
    const asks = askedIn(new URL(request.url).searchParams);
    if (!asks || request.headers.get('Upgrade') !== 'websocket') return new Response(null, { status: 204 });
    const [page, here] = Object.values(new WebSocketPair()) as [WebSocket, WebSocket];
    const seat: Seat = { ...asks, id: crypto.randomUUID(), since: Date.now(), playsWith: null };
    const other = this.whoWaitsFor(asks);
    this.ctx.acceptWebSocket(here, [seat.id]);
    here.serializeAttachment(seat);
    if (other) introduce(here, other);
    return new Response(null, { status: 101, webSocket: page });
  }

  override webSocketMessage(line: WebSocket, message: string | ArrayBuffer): void {
    const other = this.otherOf(line);
    if (typeof message === 'string' || message.byteLength > MOST.bytes || !this.allowanceOf(line).takeOne()) line.close(CLOSES.unruly);
    // Whoever plays nobody any more has yet to hear so.
    else other?.send(message);
  }

  override webSocketClose(line: WebSocket): void {
    line.close();
    this.otherOf(line)?.close(CLOSES.gone);
  }

  override webSocketError(line: WebSocket): void {
    this.otherOf(line)?.close(CLOSES.gone);
  }

  /** The one who has waited longest for a man like that. */
  private whoWaitsFor({ plays, build }: Asks): WebSocket | undefined {
    return this.ctx.getWebSockets()
      .filter((line) => {
        const seat = seatOf(line);
        return seat.playsWith === null && seat.plays !== plays && seat.build === build && this.isThere(line);
      })
      .toSorted((one, other) => seatOf(one).since - seatOf(other).since)[0];
  }

  /** Whether it has been heard of lately. Of some that leave nobody ever hears that they did. */
  private isThere(line: WebSocket): boolean {
    const heardAt = this.ctx.getWebSocketAutoResponseTimestamp(line)?.getTime() ?? seatOf(line).since;
    return line.readyState === WebSocket.OPEN && Date.now() - heardAt < MISSED_AFTER * 1000;
  }

  private otherOf(line: WebSocket): WebSocket | undefined {
    const { playsWith } = seatOf(line);
    return playsWith === null ? undefined : this.ctx.getWebSockets(playsWith).find(({ readyState }) => readyState === WebSocket.OPEN);
  }

  private allowanceOf(line: WebSocket): Allowance {
    const allowance = this.talk.get(line) ?? new Allowance();
    this.talk.set(line, allowance);
    return allowance;
  }
}

const seatOf = (line: WebSocket): Seat => line.deserializeAttachment() as Seat;

function introduce(...lines: [WebSocket, WebSocket]): void {
  const [one, other] = lines.map(seatOf) as [Seat, Seat];
  lines[0].serializeAttachment({ ...one, playsWith: other.id });
  lines[1].serializeAttachment({ ...other, playsWith: one.id });
  for (const line of lines) line.send(MATCHED);
}

/** How many messages a page may still send: it fills up again with time. */
class Allowance {
  private left = MOST.atOnce;
  private at = Date.now();

  /** Returns whether there was one left. */
  takeOne(): boolean {
    const now = Date.now();
    this.left = Math.min(MOST.atOnce, this.left + ((now - this.at) / 1000) * MOST.perSecond);
    this.at = now;
    return --this.left >= 0;
  }
}
