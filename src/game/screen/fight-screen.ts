import type { PerspectiveCamera } from 'three';
import type { Contender } from '../../fighters';
import { CORNERS, across, type Corner, type Pair } from '../../fight/presence';
import { showing, type Charge } from '../../match/charge';
import type { MatchView } from '../../match/match';
import { Listener } from '../../match/happenings';
import { LaidOut } from '../../match/laid-out';
import { CALLS, FULL_HEALTH, READY, WINS_NEEDED } from '../../match/rules';
import { freeSide } from '../free-side';
import type { Setup } from '../setup';
import { element, say } from './element';
import { Markers } from './markers';
import { NameCard } from './name-card';
import { SpelledOut } from './spelled-out';

/** How long what a blow took off stays to be seen after the last one, and how fast it goes then, in health a second. */
const TAKEN = { stays: 0.55, goes: 60 };
/** How long the number of hits in a row stays after the last one, and the word for a counter hit after that, in seconds. */
const STAYS = 1.1;
/** From how much health down his bar warns. */
const LOW = 25;

interface Side {
  bar: HTMLElement;
  health: HTMLElement;
  taken: HTMLElement;
  ember: HTMLElement;
  rounds: readonly HTMLElement[];
  hits: HTMLElement;
  count: HTMLElement;
  counter: HTMLElement;
}

/** What is on the screen while they fight: how each of them is doing, the clock, and what the referee calls out. It only reads the match. */
export class FightScreen {
  readonly node: HTMLElement;
  private readonly sides: Pair<Side>;
  private readonly clock = element('div', 'clock');
  private readonly call = element('p', 'call');
  /** What each bar still shows of what he has lost, and how long since he last lost some. */
  private readonly shown: [number, number] = [FULL_HEALTH, FULL_HEALTH];
  private readonly was: [number, number] = [FULL_HEALTH, FULL_HEALTH];
  private readonly since: [number, number] = [0, 0];
  private readonly hitsSince: [number, number] = [Infinity, Infinity];
  private readonly countersSince: [number, number] = [Infinity, Infinity];

  private readonly listener = new Listener();
  private readonly laidOut = new LaidOut();
  private readonly markers: Markers;
  private readonly nameCard: NameCard;
  private readonly spelledOut = new SpelledOut();

  constructor(private readonly men: Pair<Contender>, setup: Setup, camera: PerspectiveCamera) {
    [this.markers, this.nameCard] = [new Markers(men, setup, camera), new NameCard(men, setup)];
    const [one, other] = [this.side(0), this.side(1)];
    this.sides = [one, other];
    this.call.setAttribute('role', 'status');
    this.node = element('div', 'fight', element('div', 'scrim'), element('div', 'top', one.bar, this.clock, other.bar), one.counter, other.counter, one.hits, other.hits, this.markers.node, this.nameCard.node, this.spelledOut.node, this.call);
  }

  /** `seconds` on the clock on the wall since it was last shown. */
  show(match: MatchView, seconds: number): void {
    this.node.classList.toggle('before', match.phase.name === 'entering');
    this.markers.show(match);
    this.nameCard.show(match);
    this.spelledOut.show(match.breather);
    say(this.clock, String(Math.ceil(match.clock)));
    this.markCounters(match);
    for (const corner of CORNERS) {
      this.showCounter(corner, seconds);
      this.showHealth(corner, match.health[corner], seconds);
      this.showCharge(corner, match.charged[corner]);
      this.sides[corner].rounds.forEach((mark, i) => mark.classList.toggle('won', i < match.wins[corner]));
      this.showHits(corner, match, seconds);
    }
    const call = this.calls(match);
    if (call !== this.call.dataset['call']) {
      this.call.dataset['call'] = call;
      this.call.replaceChildren(...(call ? [element('span', this.styleOf(call, match), call)] : []));
    }
  }

  private showHealth(corner: Corner, left: number, seconds: number): void {
    if (left < this.was[corner]) this.since[corner] = 0;
    // A new round fills them up again.
    if (left > this.was[corner]) this.shown[corner] = left;
    this.was[corner] = left;
    this.since[corner] += seconds;
    if (this.since[corner] > TAKEN.stays) this.shown[corner] = Math.max(left, this.shown[corner] - TAKEN.goes * seconds);
    const { health, taken, bar } = this.sides[corner];
    health.style.transform = `scaleX(${left / FULL_HEALTH})`;
    taken.style.transform = `scaleX(${this.shown[corner] / FULL_HEALTH})`;
    bar.classList.toggle('low', left <= LOW);
  }

  /** An ember burns beside the name of a man who has smoked for his next blow, and dies down before he loses it. */
  private showCharge(corner: Corner, charge: Charge | null): void {
    this.sides[corner].ember.style.opacity = String(showing(charge));
  }

  /** Says so on the side of whoever has just caught the other man on his way into a blow of his own. */
  private markCounters(match: MatchView): void {
    for (const news of this.listener.hear(match)) {
      if (news.what !== 'landed' || !news.big) continue;
      this.countersSince[news.by] = 0;
      this.sides[news.by].counter.replaceChildren(element('span', '', 'Counter'));
    }
  }

  private showCounter(corner: Corner, seconds: number): void {
    this.sides[corner].counter.classList.toggle('shown', this.countersSince[corner] < STAYS);
    this.countersSince[corner] += seconds;
  }

  /** Counts the blows a man lands in a row, on his own side. */
  private showHits(corner: Corner, { inARow, phase }: MatchView, seconds: number): void {
    const { hits, count } = this.sides[corner];
    // Who has been knocked out reels for good, and that says nothing more.
    const row = phase.name === 'fighting' ? inARow[across(corner)] : 0;
    this.hitsSince[corner] = row > 1 ? 0 : this.hitsSince[corner] + seconds;
    if (row > 1 && count.textContent !== String(row)) {
      count.replaceChildren(element('span', '', String(row)));
    }
    hits.classList.toggle('shown', this.hitsSince[corner] < STAYS);
  }

  /** Who has knocked out whom is written over the man on the floor, beside the one who stands, and the rest above both their heads. */
  private styleOf(call: string, match: MatchView): string {
    const { phase } = match;
    if (phase.name !== 'over') return call.length > 6 ? 'long' : '';
    const side = phase.winner === null ? null : freeSide(match, phase.winner);
    return side === null ? 'above' : `${call === 'K.O.' ? 'knockout' : 'verdict'} ${side}`;
  }

  /** What the referee calls out now. */
  private calls(match: MatchView): string {
    const { phase, round } = match;
    switch (phase.name) {
      case 'entering': return '';
      case 'ready': return phase.time < READY.saysFight ? `Round ${round}` : 'Fight';
      case 'fighting': return phase.time < 0.35 ? 'Fight' : '';
      case 'over': {
        const since = phase.how === 'knockout' ? phase.time - this.laidOut.in(match) : phase.time;
        if (since < CALLS[phase.how].end) return '';
        if (since < CALLS[phase.how].winner) return phase.how === 'knockout' ? 'K.O.' : 'Time';
        return phase.winner === null ? 'Draw' : `${this.men[phase.winner].title} wins`;
      }
      case 'finished': return '';
    }
  }

  private side(corner: Corner): Side {
    const where = corner === 0 ? 'left' : 'right';
    const [health, taken] = [element('i', 'health'), element('i', 'taken')];
    const rounds = Array.from({ length: WINS_NEEDED }, () => element('i', 'round'));
    const ember = element('i', 'ember');
    const count = element('b', 'count');
    const bar = element('div', `side ${where}`,
      element('div', 'bar', taken, health), element('div', 'under', element('span', 'who', element('span', 'name', this.men[corner].title), ember), element('span', 'rounds', ...rounds)));
    return { bar, health, taken, ember, rounds, count, counter: element('p', `counter ${where}`), hits: element('div', `hits ${where}`, count, element('span', '', 'hits')) };
  }
}
