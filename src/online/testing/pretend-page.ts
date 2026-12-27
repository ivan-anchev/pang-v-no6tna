import { Vector3 } from 'three';
import { BreatherScene } from '../../game/breather';
import { EARLY } from '../../game/players/players';
import type { Shot } from '../../game/shot';
import { TitleFilm } from '../../game/title/title-film';
import { bothMen } from '../../fighters/men';
import { FLOOR } from '../../fighters/matches';
import type { Corner } from '../../fight/presence';
import { Match } from '../../match/match';
import { randomFrom } from '../../match/random';
import { OnlineBout } from '../bout';
import { RoundTrip } from '../round-trip';
import { KINDS } from '../wire';
import { masher } from './masher';
import type { PretendTime } from './pretend-line';

/** How a page draws. `every` is how many milliseconds lie between two pictures. */
export interface Draws {
  every: number;
  /** How likely the page is to hang after a picture, and for how long at most, in milliseconds. */
  hangs: { chance: number; upTo: number };
}

const SIDE_ON: Shot = { from: new Vector3(0, 1.5, 5), at: new Vector3(0, 1, 0), lens: 30, aperture: 0 };
/** Longest stretch one picture shows, in seconds: `LONGEST_FRAME` of the page. */
const LONGEST = 0.1;

/** All of a page that has to do with a match, but the picture: its own two men, what they are shown doing before it and in between, and whoever plays. */
export class PretendPage {
  bout: OnlineBout | null = null;
  /** How long it has waited for the other page in all, in seconds. */
  waited = 0;
  private readonly men = bothMen();
  private readonly film = new TitleFilm(this.men, () => {});
  private readonly breather = new BreatherScene(this.men);
  private readonly chance: () => number;
  private readonly roundTrip: RoundTrip;
  private readonly early: Uint8Array[] = [];
  private lastAt = 0;
  private shown: Match | null = null;

  constructor(private readonly time: PretendTime, private readonly corner: Corner, private readonly draws: Draws, private readonly seed: number, private readonly send: (message: Uint8Array<ArrayBuffer>) => void) {
    this.chance = randomFrom(seed);
    this.roundTrip = new RoundTrip(send, () => time.now);
  }

  /** Has the men stand about for some time first, as nobody comes to a match straight from being made. */
  open(): void {
    this.film.rest();
    for (let left = this.chance() * 3; left > 0; left -= 1 / 60) this.film.advance(1 / 60);
    this.lastAt = this.time.now;
    this.roundTrip.start();
    this.time.at(this.time.now + this.chance() * this.draws.every, () => this.draw());
  }

  hear(message: Uint8Array): void {
    if (message[0] === KINDS.probe) this.send(Uint8Array.of(KINDS.echo));
    else if (message[0] === KINDS.echo) {
      if (this.roundTrip.isBack()) this.begin();
    } else if (this.bout) this.bout.hear(message);
    else this.early.push(message);
  }

  /** How many ticks its own orders are held back. */
  get delay(): number {
    return this.roundTrip.delay;
  }

  askAgain(): void {
    this.bout?.askAgain();
  }

  private begin(): void {
    const player = masher(this.seed + 1, this.corner, () => this.bout!.match);
    this.bout = new OnlineBout({
      corner: this.corner, delay: this.delay, early: EARLY, send: this.send, make: (drivers, again) => new Match(this.men, drivers, FLOOR, again ? 'round' : 'entrances'),
      me: () => {
        if (player.hurries()) this.bout!.hurry();
        return player.next();
      },
    });
    for (const message of this.early) this.bout.hear(message);
  }

  private draw(): void {
    const seconds = Math.min((this.time.now - this.lastAt) / 1000, LONGEST);
    this.lastAt = this.time.now;
    if (this.bout) this.play(this.bout, seconds);
    else this.film.advance(seconds);
    const hangs = this.chance() < this.draws.hangs.chance ? this.chance() * this.draws.hangs.upTo : 0;
    this.time.at(this.time.now + this.draws.every * (0.97 + 0.06 * this.chance()) + hangs, () => this.draw());
  }

  private play(bout: OnlineBout, seconds: number): void {
    if (bout.goOn(seconds).passed === 0) this.waited += seconds;
    if (bout.match !== this.shown) this.breather.startOver();
    this.shown = bout.match;
    this.breather.follow(bout.match.breather, () => SIDE_ON);
    // Looks at the men as the picture does, which mustn't change anything.
    for (const man of this.men) void [man.pose, man.presence, man.whereIs('lips'), man.bounds];
  }
}
