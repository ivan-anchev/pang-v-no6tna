import { CLOSES, MATCHED, ONLINE, PING, PONG, asking, type Asks } from './wire';

/** Why a line has gone dead. */
export type Dead =
  /** The other page has left. */
  | 'gone'
  /** This page is an older build than what is served now. */
  | 'old'
  /** Nobody meant it to. */
  | 'cut';

interface Tells {
  matched: () => void;
  heard: (message: Uint8Array) => void;
  died: (how: Dead) => void;
}

/** This page's line to the server, and through that to the other page. */
export class Line {
  /** Whether the server has taken the call. */
  isOpen = false;
  private readonly socket: WebSocket;
  private readonly listening = new AbortController();
  private pinging: ReturnType<typeof setInterval> | undefined;
  private answeredAt = 0;

  /** `at` is the address of the page. */
  constructor(at: string, asks: Asks, tells: Tells) {
    const address = new URL(asking(asks), at);
    address.protocol = address.protocol.replace('http', 'ws');
    this.socket = new WebSocket(address);
    this.socket.binaryType = 'arraybuffer';
    const { signal } = this.listening;
    this.socket.addEventListener('open', () => (this.isOpen = true), { signal });
    this.socket.addEventListener('close', ({ code }) => tells.died(code === CLOSES.gone ? 'gone' : code === CLOSES.old ? 'old' : 'cut'), { signal });
    this.socket.addEventListener('message', ({ data }: MessageEvent<string | ArrayBuffer>) => {
      if (data === MATCHED) tells.matched();
      else if (data === PONG) this.answeredAt = performance.now();
      else if (typeof data !== 'string') tells.heard(new Uint8Array(data));
    }, { signal });
  }

  /** Has the server show that it is still there, every so many seconds. */
  pingEvery(seconds: number): void {
    clearInterval(this.pinging);
    this.answeredAt = performance.now();
    this.pinging = setInterval(() => this.say(PING), seconds * 1000);
  }

  /** How long the server hasn't answered, in seconds. */
  get unansweredFor(): number {
    return (performance.now() - this.answeredAt) / 1000;
  }

  /** What is said into a dead line is lost. That it is dead comes separately. */
  say(message: string | Uint8Array<ArrayBuffer>): void {
    if (this.socket.readyState === WebSocket.OPEN) this.socket.send(message);
  }

  hangUp(): void {
    this.listening.abort();
    clearInterval(this.pinging);
    this.socket.close();
  }
}

/** What Cloudflare calls it when a free account has used up its share of the day. */
const [TOO_MANY_REQUESTS, USED_UP] = [429, '1027'];

/** Why the server doesn't take a call. The line itself never says. */
export async function whyNot(at: string): Promise<'full' | 'unreachable'> {
  try {
    const answer = await fetch(new URL(ONLINE, at));
    return answer.status === TOO_MANY_REQUESTS || (!answer.ok && (await answer.text()).includes(USED_UP)) ? 'full' : 'unreachable';
  } catch {
    return 'unreachable';
  }
}
