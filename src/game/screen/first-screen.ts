import { ROSTER } from '../../fighters';
import { CORNERS, type Corner } from '../../fight/presence';
import { STRENGTHS, type Strength } from '../../match/skills';
import type { MenuMove } from '../menu-keys';
import type { Against, Setup } from '../setup';
import { Menu, action, pickOne } from './choices';
import { element } from './element';
import { movesOf } from './moves';

const LABELS: Record<Strength, string> = { easy: 'Easy', medium: 'Medium', hard: 'Hard' };

/** What each way to play is called, the first the likeliest. */
const WAYS: readonly { against: Against; label: string }[] = [
  { against: 'online', label: 'Play online' }, { against: 'computer', label: 'Against the computer' }, { against: 'here', label: 'Two at one keyboard' },
];
/** What is asked of whoever has picked one. */
const ASKS: Record<Against, string> = { online: 'Pick your man', computer: 'Pick your man', here: 'Player one is' };

/** Where a match is picked: first against whom, and then who plays whom. It shows the keys as well. */
export class FirstScreen {
  readonly node: HTMLElement;
  private menu: Menu;
  private readonly keys = element('div', 'keys');

  /** `lookAt` hears who is just being thought about, if anybody is. */
  constructor(private readonly setup: Setup, private readonly start: () => void, private readonly lookAt: (corner: Corner | null) => void) {
    this.menu = this.ways();
    this.node = element('section', 'first', element('h1', '', element('span', '', 'Pang'), element('small', '', 'v'), element('span', '', 'No6tna')), this.menu.node, this.keys);
  }

  move(how: MenuMove): void {
    this.menu.move(how);
  }

  /** From the start, whatever was looked at before. */
  goToStart(): void {
    this.turnTo(this.ways());
    this.keys.replaceChildren();
    this.lookAt(null);
  }

  private ways(): Menu {
    const lines = WAYS.map(({ against, label }, i) => action(label, () => this.askWho(against), `action ${i === 0 ? 'main' : ''}`));
    return new Menu(lines, WAYS.findIndex(({ against }) => against === this.setup.against));
  }

  /** Whoever is picked starts the match. */
  private askWho(against: Against): void {
    this.setup.against = against;
    const men = CORNERS.map((corner) => action(ROSTER[corner].title, () => {
      this.setup.plays = corner;
      this.start();
    }, 'action man'));
    const strength = pickOne('Computer', STRENGTHS.map((value) => ({ value, label: LABELS[value] })), this.setup.strength, (picked) => (this.setup.strength = picked));
    const back = () => this.goToStart();
    const menu = new Menu([...men, ...(against === 'computer' ? [strength] : []), action('Back', back)], this.setup.plays, { back, wentTo: () => this.showWho(menu.at) });
    menu.node.classList.add('next');
    menu.node.prepend(element('p', 'label asks', ASKS[against]));
    this.turnTo(menu);
    this.showWho(menu.at);
  }

  private turnTo(menu: Menu): void {
    this.menu.node.replaceWith(menu.node);
    this.menu = menu;
  }

  /** The men are the first lines there are. */
  private showWho(line: number): void {
    const who = CORNERS.find((corner) => corner === line) ?? null;
    if (who !== null) this.keys.replaceChildren(...movesOf({ against: this.setup.against, plays: who }));
    this.lookAt(who);
  }
}
