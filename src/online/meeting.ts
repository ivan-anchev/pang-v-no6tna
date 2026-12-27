import { OnlineBout, type Table } from './bout';
import { Introduction } from './introduction';
import { Line, whyNot, type Dead } from './line';
import { MISSED_AFTER, PINGS_EVERY } from './wire';

/** Why there is nobody to play any more. */
export type Why =
  /** The other man has left, or nothing has been heard of him for too long. */
  | 'gone'
  /** This page is the one that nobody hears any more. */
  | 'cut'
  /** The two pages don't play the same match any longer. */
  | 'apart'
  /** There is a newer build than this one. */
  | 'old'
  /** The server has done all it may for today. */
  | 'full'
  | 'unreachable';

/** How long nothing has to be heard of the other page for it to be gone, in seconds. */
const GONE_AFTER = 8;
/** How often the server is asked meanwhile whether it is there, and how long it may leave that unanswered, in seconds: then it isn't the other who is gone. */
const SERVER = { pinged: 2, silentFor: 5 };
/** How often that is looked at, and how long it waits before it calls again after a line went dead, in seconds. */
const [LOOKS_EVERY, CALLS_AGAIN_AFTER] = [0.5, 1];

interface Tells {
  /** Somebody is there, and the match has begun. */
  found: (bout: OnlineBout) => void;
  ended: (why: Why) => void;
  /** Something has come from him, or might have to be done without. A page that nobody looks at goes on by this. */
  stirred: () => void;
}

/** Everything from asking for somebody to play to the end of it. It ends once: after `ended`, or once it is left, nothing more comes of it. */
export class Meeting {
  private line: Line;
  private introduction: Introduction | null = null;
  private heardAt = 0;
  private callsAgain: ReturnType<typeof setTimeout> | undefined;
  private readonly looking = setInterval(() => this.look(), LOOKS_EVERY * 1000);
  private isOver = false;

  /** `at` is the address of the page, and `sits` how it sits down once there is somebody. */
  constructor(private readonly at: string, private readonly build: string, private readonly sits: Omit<Table, 'send' | 'delay'>, private readonly tells: Tells) {
    this.line = this.call();
  }

  leave(): void {
    this.isOver = true;
    clearInterval(this.looking);
    clearTimeout(this.callsAgain);
    this.line.hangUp();
  }

  private call(): Line {
    clearTimeout(this.callsAgain);
    const line = new Line(this.at, { plays: this.sits.corner, build: this.build }, { matched: () => this.meet(), heard: (message) => this.hear(message), died: (how) => void this.lose(how) });
    line.pingEvery(PINGS_EVERY);
    return line;
  }

  private meet(): void {
    const send = (message: Uint8Array<ArrayBuffer>) => this.line.say(message);
    this.introduction = new Introduction(send, () => performance.now(), (delay) => new OnlineBout({ ...this.sits, send, delay }));
    this.heardAt = performance.now();
    this.line.pingEvery(SERVER.pinged);
    this.introduction.start();
  }

  private hear(message: Uint8Array): void {
    if (!this.introduction) return;
    this.heardAt = performance.now();
    const hadBegun = this.introduction.bout !== null;
    try {
      this.introduction.hear(message);
    } catch (error) {
      // It comes from somebody else's computer, and there is no telling what he runs.
      console.error(error);
      return this.end('apart');
    }
    const { bout } = this.introduction;
    if (!bout) return;
    if (!hadBegun) this.tells.found(bout);
    if (bout.hasComeApart) this.end('apart');
    else this.tells.stirred();
  }

  /** Whether the other man is still there, or the server while nobody is. */
  private look(): void {
    if (!this.introduction) return this.lookForTheServer();
    this.tells.stirred();
    if (performance.now() - this.heardAt < GONE_AFTER * 1000) return;
    if (this.line.unansweredFor > SERVER.silentFor) this.loseTheServer();
    else this.loseHim();
  }

  /** By the time it hears nothing of the server any more, that has stopped counting this page among those who wait. */
  private lookForTheServer(): void {
    if (this.line.unansweredFor < MISSED_AFTER) return;
    this.line.hangUp();
    this.line = this.call();
  }

  private async lose(how: Dead): Promise<void> {
    if (how === 'old') return this.end('old');
    if (how === 'gone') return this.loseHim();
    if (this.line.isOpen) return this.loseTheServer();
    const why = await whyNot(this.at);
    if (!this.isOver) this.end(why);
  }

  /** Somebody who leaves before the match has begun was never there. */
  private loseHim(): void {
    if (this.introduction?.bout) this.end('gone');
    else this.waitAgain();
  }

  private loseTheServer(): void {
    if (this.introduction?.bout) this.end('cut');
    else this.waitAgain();
  }

  private waitAgain(): void {
    this.introduction = null;
    this.line.hangUp();
    this.callsAgain = setTimeout(() => (this.line = this.call()), CALLS_AGAIN_AFTER * 1000);
  }

  private end(why: Why): void {
    this.leave();
    this.tells.ended(why);
  }
}
