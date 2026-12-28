import type { Corner } from '../fight/presence';
import { NOTHING, type Orders } from '../match/contestant';
import type { OnlineBout, Table } from '../online/bout';
import { Meeting, type Why } from '../online/meeting';
import { TICK } from '../online/tick';
import type { Person } from './players/controls';
import { EARLY } from './players/players';

/** Whoever does nothing at all for so many seconds isn't there, and nobody has to wait for him. It also keeps two forgotten pages from fighting all day. */
const AWAY_AFTER = 120;

/** What this and the game know of each other. */
interface TheGame {
  found: (bout: OnlineBout) => void;
  ended: (why: Why) => void;
  /** Whether this player is busy with a menu, and his man stands there meanwhile. */
  isBusy: () => boolean;
  /** Time may go by, even on a page that nobody looks at. */
  stirred: () => void;
}

/** This player's side of playing somebody elsewhere, from looking for him to the end of it. */
export class OnlinePlay {
  /** What they play, once there is somebody. */
  bout: OnlineBout | null = null;
  private readonly since = performance.now();
  private readonly meeting: Meeting;
  private idleFor = 0;

  constructor(readonly corner: Corner, private readonly player: Person, make: Table['make'], private readonly game: TheGame) {
    this.meeting = new Meeting(location.origin, __BUILD__, { corner, early: EARLY, make, me: () => this.orders() }, {
      found: (bout) => {
        this.bout = bout;
        game.found(bout);
      },
      ended: game.ended,
      stirred: game.stirred,
    });
  }

  /** How long nobody has been found yet, in seconds. */
  get waitedFor(): number {
    return (performance.now() - this.since) / 1000;
  }

  /** Whether nobody has been at the keys for too long. */
  get isAway(): boolean {
    return this.idleFor > AWAY_AFTER;
  }

  /** He has touched something, if only in a menu. */
  isSeenTo(): void {
    this.idleFor = 0;
  }

  leave(): void {
    this.meeting.leave();
  }

  private orders(): Orders {
    const orders = this.player.next();
    const { held, presses } = orders;
    this.idleFor = held.walk || held.crouch || presses.length > 0 ? 0 : this.idleFor + TICK;
    return this.game.isBusy() ? NOTHING : orders;
  }
}
