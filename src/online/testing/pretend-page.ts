import { Vector3 } from 'three';
import { Touch } from '../../character/touch';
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
import { Introduction } from '../introduction';
import { masher } from './masher';
import type { PretendTime } from './pretend-line';

/** How a page draws. `every` is how many milliseconds lie between two pictures. */
export interface Draws {
  every: number;
  /** How likely the page is to hang after a picture, and for how long at most, in milliseconds. */
  hangs: { chance: number; upTo: number };
}

/** In how many of its pictures it looks at the men. */
const LOOKS = 0.05;
const SIDE_ON: Shot = { from: new Vector3(0, 1.5, 5), at: new Vector3(0, 1, 0), lens: 30, aperture: 0 };
/** Longest stretch one picture shows, in seconds: `LONGEST_FRAME` of the page. */
const LONGEST = 0.1;

/** All of a page that has to do with a match, but the picture: its own two men, what they are shown doing before it and in between, and whoever plays. */
export class PretendPage {
  /** How many ticks its own orders are held back. */
  delay = 0;
  /** How long it has waited for the other page in all, in seconds. */
  waited = 0;
  private readonly men = bothMen();
  private readonly film = new TitleFilm(this.men, () => {});
  private readonly breather = new BreatherScene(this.men);
  private readonly touch = new Touch(this.men);
  private readonly chance: () => number;
  private readonly introduction: Introduction;
  private lastAt = 0;
  private shown: Match | null = null;

  constructor(private readonly time: PretendTime, private readonly corner: Corner, private readonly draws: Draws, private readonly seed: number, private readonly send: (message: Uint8Array<ArrayBuffer>) => void) {
    this.chance = randomFrom(seed);
    this.introduction = new Introduction(send, () => time.now, (delay) => this.begin(delay));
  }

  /** Has the men stand about for some time first, as nobody comes to a match straight from being made. */
  open(): void {
    this.film.rest();
    for (let left = this.chance() * 3; left > 0; left -= 1 / 60) this.film.advance(1 / 60);
    this.lastAt = this.time.now;
    this.introduction.start();
    this.time.at(this.time.now + this.chance() * this.draws.every, () => this.draw());
  }

  hear(message: Uint8Array): void {
    this.introduction.hear(message);
  }

  get bout(): OnlineBout | null {
    return this.introduction.bout;
  }

  askAgain(): void {
    this.bout?.askAgain();
  }

  private begin(delay: number): OnlineBout {
    this.delay = delay;
    const player = masher(this.seed + 1, this.corner, () => this.bout!.match);
    return new OnlineBout({
      corner: this.corner, delay, early: EARLY, send: this.send, make: (drivers, again) => new Match(this.men, drivers, FLOOR, again ? 'round' : 'entrances'),
      me: () => {
        if (player.hurries()) this.bout!.hurry();
        return player.next();
      },
    });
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
    this.touch.release();
    if (bout.goOn(seconds).passed === 0) this.waited += seconds;
    if (bout.match !== this.shown) this.breather.startOver();
    this.shown = bout.match;
    this.breather.follow(bout.match.breather, () => SIDE_ON);
    // Looks at the men as the picture does, which mustn't change anything. Now and then is enough, as it takes long.
    if (this.chance() >= LOOKS) return;
    this.touch.follow(seconds);
    for (const man of this.men) void [man.pose, man.presence, man.whereIs('lips'), man.bounds];
  }
}
